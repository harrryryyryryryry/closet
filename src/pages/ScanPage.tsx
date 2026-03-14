import { useState, useMemo, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from '../lib/firebase/client';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { BatchPrintModal } from '../components/BatchPrintModal';
import { QRCodePrintModal } from '../components/QRCodePrintModal';
import { BulkScanModal } from '../components/BulkScanModal';
import { StockCheckModal } from '../components/StockCheckModal';
import { CSVImportModal } from '../components/CSVImportModal';
import { ListingSuggestionsModal, getListingSuggestionCount } from '../components/ListingSuggestionsModal';
import { useItemStore } from '../store/useItemStore';
import { useInventoryScanStore } from '../store/useInventoryScanStore';
import {
  Camera, Printer, QrCode, Download, CheckCircle2,
  Package, Upload, AlertTriangle, Clock, X, CheckSquare, Square, ScanLine, RefreshCw, TrendingUp,
  Maximize2, Minimize2, ArrowDownLeft, DollarSign, PackageCheck,
} from 'lucide-react';
import type { Item } from '../types/item';
import { toast } from 'sonner';
import { doc, updateDoc, setDoc, deleteField, onSnapshot, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase/client';
import { useAuthStore } from '../store/useAuthStore';

type ScanMode = 'tracker' | 'sales';

export const ScanPage = () => {
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isQRPrintModalOpen, setIsQRPrintModalOpen] = useState(false);
  const [isBulkScanModalOpen, setIsBulkScanModalOpen] = useState(false);
  const [showStockCheckModal, setShowStockCheckModal] = useState(false);
  const [showCSVImportModal, setShowCSVImportModal] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [selectedUnscanned, setSelectedUnscanned] = useState<Set<string>>(new Set());
  const { user } = useAuthStore();
  const [scanSession, setScanSession] = useState<Record<string, { item: Item; count: number }>>({});
  const [markingAsSold, setMarkingAsSold] = useState<Set<string>>(new Set());
  const [isConfirmingStock, setIsConfirmingStock] = useState(false);
  const [progressQRItems, setProgressQRItems] = useState<typeof items>([]);
  const [searchQuery] = useState('');
  const [statusFilter] = useState<string>('all');
  const [lastScannedFilter] = useState<string>('all');
  const [scanMode, setScanMode] = useState<ScanMode>('tracker');
  const [lastScannedItem, setLastScannedItem] = useState<Item | null>(null);
  const [cameraExpanded, setCameraExpanded] = useState(false);
  const [showUpdateWarning, setShowUpdateWarning] = useState(false);
  const [previewQuantities, setPreviewQuantities] = useState<Record<string, number>>({});
  const [delistWarningItem, setDelistWarningItem] = useState<Item | null>(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearSelection, setClearSelection] = useState<Set<string>>(new Set());

  const { items, loadItems } = useItemStore();

  useEffect(() => {
    loadItems();
  }, []);

  const {
    getItemsNeedingScan,
    exportToCSV,
  } = useInventoryScanStore();

  // Stats — qty-weighted: scanCount vs ebayQuantity, SOLD excluded
  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const qty = (item: typeof items[0]) => (item.ebayQuantity && item.ebayQuantity > 0 ? item.ebayQuantity : 1);
  // If scanCount is set use it; if item was previously confirmed via lastScannedDate treat as fully done
  const scanned = (item: typeof items[0]) => {
    if (item.scanCount) return item.scanCount;
    if (item.lastScannedDate) return qty(item);
    return 0;
  };
  const stockItems = items.filter(item => item.status !== 'SOLD');
  const totalUnits = stockItems.reduce((s, i) => s + qty(i), 0);
  const scannedUnits = stockItems.reduce((s, i) => s + Math.min(scanned(i), qty(i)), 0);
  const progressPercent = totalUnits > 0 ? (scannedUnits / totalUnits) * 100 : 0;
  const overdueItems = getItemsNeedingScan(stockItems, 7);
  const needsScanItems = stockItems.filter(i => scanned(i) < qty(i));
  const unitsRemaining = needsScanItems.reduce((s, i) => s + (qty(i) - Math.min(scanned(i), qty(i))), 0);

  // Filtered items for spreadsheet
  const filteredItems = useMemo(() => {
    let filtered = items;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(item =>
        item.name.toLowerCase().includes(q) ||
        item.barcode?.toLowerCase().includes(q) ||
        item.ebaySku?.toLowerCase().includes(q) ||
        item.jerseyNumber?.includes(q)
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(item => item.status === statusFilter);
    }
    if (lastScannedFilter !== 'all') {
      filtered = filtered.filter(item => {
        const q = item.ebayQuantity && item.ebayQuantity > 0 ? item.ebayQuantity : 1;
        const s = item.scanCount || 0;
        // "In Stock" = fully scanned all units
        if (lastScannedFilter === 'scanned')
          return s >= q && item.status !== 'SOLD';
        // "Needs Scanning" = not all units scanned yet
        if (lastScannedFilter === 'never') return s < q && item.status !== 'SOLD';
        if (lastScannedFilter === 'today') {
          return item.lastScannedDate && new Date(item.lastScannedDate) >= oneDayAgo;
        }
        if (!item.lastScannedDate) return false;
        const days = (now.getTime() - new Date(item.lastScannedDate).getTime()) / 86400000;
        if (lastScannedFilter === '7d') return days <= 7;
        if (lastScannedFilter === '30d') return days <= 30;
        return true;
      });
    }
    // Sort by jersey number asc, then by name
    return filtered.sort((a, b) => {
      const nA = a.jerseyNumber ? parseInt(a.jerseyNumber, 10) : Infinity;
      const nB = b.jerseyNumber ? parseInt(b.jerseyNumber, 10) : Infinity;
      if (nA !== nB) return nA - nB;
      return a.name.localeCompare(b.name);
    });
  }, [items, searchQuery, statusFilter, lastScannedFilter]);

  const [isUpdatingStock, setIsUpdatingStock] = useState(false);
  const [showSuggestionsModal, setShowSuggestionsModal] = useState(false);

  // Real-time Firestore sync — merge incoming remote data, always keep higher local count
  useEffect(() => {
    if (!user?.id) return;
    const sessionRef = doc(db, 'scanSessions', user.id);
    const unsub = onSnapshot(sessionRef, { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.hasPendingWrites) return; // skip — our own write, local state is already ahead
      const remote = snap.data()?.entries ?? {};
      setScanSession(prev => {
        const merged: typeof prev = { ...remote };
        for (const [id, local] of Object.entries(prev)) {
          if (merged[id]) {
            // keep the higher count
            merged[id] = { ...merged[id], count: Math.max(merged[id].count, local.count) };
          } else {
            // write may still be in-flight — keep optimistic local entry
            merged[id] = local;
          }
        }
        return merged;
      });
    });
    return unsub;
  }, [user?.id]);

  const handleItemScanned = (item: Item) => {
    setLastScannedItem(item);

    if (scanMode === 'sales') {
      // In sales mode, auto-trigger mark as sold
      handleMarkAsSold(item);
      return;
    }

    // Tracker mode — use functional update so count is always based on latest state
    if (user?.id) {
      const sessionRef = doc(db, 'scanSessions', user.id);
      const entry = {
        id: item.id, name: item.name, size: item.size ?? '',
        imageUrl: item.imageUrl ?? '', manualPriceCents: item.manualPriceCents ?? null,
        sellingPrice: item.sellingPrice ?? null, ebayQuantity: item.ebayQuantity ?? 1,
      };
      setScanSession(prev => {
        const newCount = (prev[item.id]?.count ?? 0) + 1;
        setDoc(sessionRef, { entries: { [item.id]: { item: entry, count: newCount } } }, { merge: true })
          .catch(e => console.error('Scan sync failed:', e));
        return { ...prev, [item.id]: { item, count: newCount } };
      });
    } else {
      setScanSession(prev => {
        const newCount = (prev[item.id]?.count ?? 0) + 1;
        return { ...prev, [item.id]: { item, count: newCount } };
      });
    }
  };

  const handleMarkAsSold = async (item: Item) => {
    if (!user?.id) return;
    setMarkingAsSold(prev => new Set(prev).add(item.id));
    try {
      await updateDoc(doc(db, 'Item', item.id), { status: 'SOLD', updatedAt: Timestamp.now() });
      const sessionRef = doc(db, 'scanSessions', user.id);
      await updateDoc(sessionRef, { [`entries.${item.id}`]: deleteField() });
      // Remove from local scan session too
      setScanSession(prev => { const s = { ...prev }; delete s[item.id]; return s; });
      await loadItems();
      toast.success(`${item.name} marked as sold`);
      // In sales mode: if item had other platform listings, block with delist warning
      if (scanMode === 'sales') {
        const hasOtherPlatforms = !!(item.ebayListingId || item.ebayItemId || item.ebayUrl || item.depopUrl || item.poshmarkUrl);
        if (hasOtherPlatforms) {
          setDelistWarningItem(item);
        }
      }
    } catch {
      toast.error('Failed to mark as sold');
    } finally {
      setMarkingAsSold(prev => { const s = new Set(prev); s.delete(item.id); return s; });
    }
  };

  const handleUpdateStock = async () => {
    const entries = Object.values(scanSession);
    if (entries.length === 0) return;
    setShowUpdateWarning(false);
    setIsUpdatingStock(true);

    const fns = getFunctions(app);
    const reviseQuantity = httpsCallable(fns, 'ebayReviseItemQuantity');
    const endItem = httpsCallable(fns, 'ebayEndItem');

    let firestoreOk = 0;
    let ebayOk = 0;
    let ebayFail = 0;

    try {
      // 1. Update Firestore inventory — all active items in previewQuantities
      const activeItems = items.filter(i => i.status !== 'SOLD');
      await Promise.all(activeItems.map(item => {
        const newQty = previewQuantities[item.id] ?? item.ebayQuantity ?? 1;
        return updateDoc(doc(db, 'Item', item.id), {
          quantity: newQty,
          ebayQuantity: newQty,
          scanCount: newQty,
          lastScannedDate: new Date().toISOString(),
          updatedAt: Timestamp.now(),
        }).then(() => { firestoreOk++; });
      }));

      // 2. Sync to eBay
      const ebayEntries = activeItems.filter(item => item.ebayListingId || item.ebayItemId);

      await Promise.allSettled(ebayEntries.map(async (item) => {
        const listingId = item.ebayListingId || item.ebayItemId;
        const newQty = previewQuantities[item.id] ?? item.ebayQuantity ?? 1;
        try {
          if (newQty === 0) {
            await endItem({ itemId: listingId, endingReason: 'NotAvailable' });
          } else {
            await reviseQuantity({ itemId: listingId, quantity: newQty });
          }
          ebayOk++;
        } catch (e) {
          console.error(`eBay update failed for ${item.id}:`, e);
          ebayFail++;
        }
      }));

      await loadItems();

      const ebayMsg = ebayEntries.length === 0
        ? ''
        : ebayFail > 0
          ? ` — eBay: ${ebayOk} updated, ${ebayFail} failed`
          : ` + ${ebayOk} eBay listing${ebayOk !== 1 ? 's' : ''} synced`;

      toast.success(`Stock updated for ${firestoreOk} item${firestoreOk !== 1 ? 's' : ''}${ebayMsg}`);
    } catch {
      toast.error('Failed to update stock');
    } finally {
      setIsUpdatingStock(false);
    }
  };

  const handleExportCSV = () => {
    try {
      const csv = exportToCSV(filteredItems);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `inventory_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
      toast.success('Exported to CSV');
    } catch {
      toast.error('Failed to export CSV');
    }
  };

  const handleConfirmStock = async (itemIds: string[]) => {
    if (itemIds.length === 0) return;
    setIsConfirmingStock(true);
    try {
      const now = new Date().toISOString();
      await Promise.all(
        itemIds.map(id => {
          const item = items.find(i => i.id === id);
          const fullQty = item?.ebayQuantity && item.ebayQuantity > 0 ? item.ebayQuantity : 1;
          return updateDoc(doc(db, 'Item', id), {
            lastScannedDate: now,
            scanCount: fullQty,
            updatedAt: Timestamp.now(),
          });
        })
      );
      await loadItems();
      toast.success(`Confirmed ${itemIds.length} item${itemIds.length !== 1 ? 's' : ''} as in stock`);
      setSelectedUnscanned(new Set());
      setShowProgressModal(false);
    } catch {
      toast.error('Failed to confirm stock');
    } finally {
      setIsConfirmingStock(false);
    }
  };


  const glassCard = 'bg-white/[0.02] backdrop-blur-[40px] rounded-3xl border border-white/10 shadow-[0_8px_32px_0_rgba(0,0,0,0.4)]';

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-black via-gray-950 to-black text-gray-100 p-3 md:p-6 overscroll-none">
      <div className="max-w-7xl mx-auto space-y-4">

        {/* ── Header ── */}
        <div className="flex items-center justify-between pt-2">
          <div>
            <h1 className="text-2xl md:text-3xl font-light text-white tracking-wide">Inventory Scanner</h1>
            <p className="text-gray-500 text-xs md:text-sm mt-1">{stockItems.length} items · {totalUnits} total units</p>
          </div>
          <div className="flex gap-2">
            {(() => {
              const suggCount = getListingSuggestionCount(items);
              return (
                <button
                  type="button"
                  onClick={() => setShowSuggestionsModal(true)}
                  className="relative flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-2 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/20 rounded-xl text-xs md:text-sm text-purple-300 transition-all"
                >
                  <TrendingUp className="h-4 w-4" />
                  <span className="hidden sm:inline">Listing Suggestions</span>
                  {suggCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 h-5 w-5 flex items-center justify-center rounded-full bg-purple-500 text-white text-[10px] font-bold">
                      {suggCount}
                    </span>
                  )}
                </button>
              );
            })()}
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 md:px-4 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 rounded-xl text-xs md:text-sm text-gray-300 transition-all"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCSVImportModal(true)}
              className="hidden sm:flex items-center gap-1.5 px-3 md:px-4 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 rounded-xl text-xs md:text-sm text-gray-300 transition-all"
            >
              <Upload className="h-4 w-4" />
              Import CSV
            </button>
          </div>
        </div>

        {/* ── Stats Row ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {/* Progress tile */}
          <button
            type="button"
            onClick={() => setShowProgressModal(true)}
            className={`col-span-2 ${glassCard} p-4 md:p-6 text-left hover:bg-white/[0.04] transition-all cursor-pointer`}
          >
            <p className="text-xs font-medium text-gray-500 uppercase tracking-widest mb-3">Scan Progress</p>
            <div className="flex items-baseline justify-between mb-3">
              <div>
                <span className="text-3xl md:text-4xl font-light text-white">{scannedUnits}</span>
                <span className="text-gray-500 ml-1 text-sm">/ {totalUnits}</span>
              </div>
              <span className="text-xl md:text-2xl font-light text-blue-400">{progressPercent.toFixed(0)}%</span>
            </div>
            <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-700"
                style={{ width: `${Math.min(progressPercent, 100)}%` }} // eslint-disable-line react/forbid-component-props
              />
            </div>
          </button>

          {/* Never Scanned */}
          <div className={`${glassCard} p-4 md:p-6 flex flex-col justify-between`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-widest">Unscanned</p>
              <div className="p-1.5 rounded-xl bg-yellow-500/10">
                <AlertTriangle className="h-3.5 w-3.5 text-yellow-400" />
              </div>
            </div>
            <div>
              <p className="text-3xl font-light text-white mt-2">{needsScanItems.length}</p>
              <p className="text-xs text-gray-600 mt-1">{unitsRemaining} units</p>
            </div>
          </div>

          {/* Overdue */}
          <div className={`${glassCard} p-4 md:p-6 flex flex-col justify-between`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-widest">Overdue</p>
              <div className="p-1.5 rounded-xl bg-red-500/10">
                <Clock className="h-3.5 w-3.5 text-red-400" />
              </div>
            </div>
            <div>
              <p className={`text-3xl font-light mt-2 ${overdueItems.length > 0 ? 'text-red-400' : 'text-white'}`}>
                {overdueItems.length}
              </p>
              <p className="text-xs text-gray-600 mt-1">7+ days</p>
            </div>
          </div>
        </div>

        {/* ── Mode Slider ── */}
        <div className="flex items-center justify-center">
          <div className={`relative flex rounded-2xl p-1 transition-colors duration-300 ${scanMode === 'tracker' ? 'bg-purple-500/10 border border-purple-500/20' : 'bg-green-500/10 border border-green-500/20'}`}>
            <button
              type="button"
              onClick={() => setScanMode('tracker')}
              className={`relative z-10 flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-all duration-300 ${scanMode === 'tracker' ? 'bg-purple-500 text-white shadow-lg shadow-purple-500/30' : 'text-gray-500 hover:text-gray-300'}`}
            >
              <PackageCheck className="h-4 w-4" />
              Tracker
            </button>
            <button
              type="button"
              onClick={() => setScanMode('sales')}
              className={`relative z-10 flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-all duration-300 ${scanMode === 'sales' ? 'bg-green-500 text-white shadow-lg shadow-green-500/30' : 'text-gray-500 hover:text-gray-300'}`}
            >
              <DollarSign className="h-4 w-4" />
              Sales
            </button>
          </div>
        </div>

        {/* ── Scanner + Quick Actions row ── */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {/* Scanner — inline camera with expand button */}
          <div className={`col-span-2 md:col-span-2 rounded-3xl border overflow-hidden transition-colors duration-300 shadow-[0_8px_32px_0_rgba(0,0,0,0.4)] ${scanMode === 'tracker' ? 'bg-purple-950/20 border-purple-500/20' : 'bg-green-950/20 border-green-500/20'}`}>
            {/* Camera header bar */}
            <div className={`flex items-center justify-between px-3 py-2 border-b ${scanMode === 'tracker' ? 'border-purple-500/10' : 'border-green-500/10'}`}>
              <span className={`text-xs font-medium ${scanMode === 'tracker' ? 'text-purple-400' : 'text-green-400'}`}>
                {scanMode === 'tracker' ? '● Tracking' : '● Sales Mode'}
              </span>
              <button
                type="button"
                onClick={() => setCameraExpanded(v => !v)}
                className="p-1 text-gray-500 hover:text-white transition-colors"
              >
                {cameraExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
            <BarcodeScanner isOpen={true} onClose={() => loadItems()} sessionMode inline onItemScanned={handleItemScanned} cameraHeight={cameraExpanded ? 500 : 300} />
          </div>

          {/* Animated scan result card — slides in from left */}
          <AnimatePresence>
            {lastScannedItem && (
              <motion.div
                key={lastScannedItem.id + Date.now()}
                initial={{ x: -80, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className={`col-span-2 md:col-span-1 md:row-start-1 rounded-3xl border p-4 flex flex-col gap-3 shadow-xl ${scanMode === 'tracker' ? 'bg-purple-950/40 border-purple-500/30' : 'bg-green-950/40 border-green-500/30'}`}
              >
                <div className="flex items-start gap-3">
                  {lastScannedItem.imageUrl && (
                    <img src={lastScannedItem.imageUrl} alt="" className="w-14 h-14 object-contain rounded-xl bg-black/40 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold text-sm leading-tight truncate">{lastScannedItem.name}</p>
                    {lastScannedItem.size && <p className="text-gray-400 text-xs mt-0.5">Size: {lastScannedItem.size}</p>}
                    <p className={`text-xs font-medium mt-1 ${scanMode === 'tracker' ? 'text-purple-400' : 'text-green-400'}`}>
                      {scanMode === 'tracker' ? `Scanned ×${(scanSession[lastScannedItem.id]?.count ?? 1)}` : 'Marking as sold…'}
                    </p>
                  </div>
                  <button type="button" onClick={() => setLastScannedItem(null)} aria-label="Dismiss" className="text-gray-600 hover:text-gray-400 flex-shrink-0">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {scanMode === 'tracker' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => { handleMarkAsSold(lastScannedItem); setLastScannedItem(null); }}
                      disabled={markingAsSold.has(lastScannedItem.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-green-500/20 hover:bg-green-500/30 border border-green-500/30 rounded-xl text-xs text-green-400 font-medium transition-all disabled:opacity-50"
                    >
                      <DollarSign className="h-3.5 w-3.5" />
                      Mark Sold
                    </button>
                    <button
                      type="button"
                      onClick={() => setLastScannedItem(null)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/30 rounded-xl text-xs text-purple-400 font-medium transition-all"
                    >
                      <ArrowDownLeft className="h-3.5 w-3.5" />
                      Check In
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Quick Actions — shown when no scan card */}
          <div className={`${glassCard} p-3 md:p-6 flex flex-col gap-2`}>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-widest mb-1 hidden md:block">Quick Actions</p>

            <button type="button" onClick={() => setIsBulkScanModalOpen(true)}
              className="w-full flex flex-col md:flex-row items-center gap-1 md:gap-3 px-2 md:px-4 py-2.5 md:py-3 bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/20 rounded-2xl text-violet-300 font-medium transition-all">
              <Camera className="h-4 w-4 flex-shrink-0" />
              <span className="text-[10px] md:text-sm text-center leading-tight">Batch Scan</span>
            </button>

            <button type="button" onClick={() => setShowStockCheckModal(true)}
              className="w-full flex flex-col md:flex-row items-center gap-1 md:gap-3 px-2 md:px-4 py-2.5 md:py-3 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 rounded-2xl text-blue-300 font-medium transition-all">
              <Package className="h-4 w-4 flex-shrink-0" />
              <span className="text-[10px] md:text-sm text-center leading-tight">Check Stock</span>
            </button>

            <button type="button" onClick={() => setIsQRPrintModalOpen(true)}
              className="w-full flex flex-col md:flex-row items-center gap-1 md:gap-3 px-2 md:px-4 py-2.5 md:py-3 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 rounded-2xl text-indigo-300 font-medium transition-all">
              <QrCode className="h-4 w-4 flex-shrink-0" />
              <span className="text-[10px] md:text-sm text-center leading-tight">Print QR</span>
            </button>

            <button type="button" onClick={() => setIsPrintModalOpen(true)}
              disabled={items.filter(i => i.barcode).length === 0}
              className="w-full flex flex-col md:flex-row items-center gap-1 md:gap-3 px-2 md:px-4 py-2.5 md:py-3 bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 rounded-2xl text-gray-300 font-medium transition-all disabled:opacity-30">
              <Printer className="h-4 w-4 flex-shrink-0" />
              <span className="text-[10px] md:text-sm text-center leading-tight">Barcodes</span>
            </button>

            {overdueItems.length > 0 && (
              <div className="flex flex-col md:flex-row items-center gap-1 md:gap-3 px-2 md:px-4 py-2.5 bg-red-500/10 border border-red-500/20 rounded-2xl">
                <Clock className="h-4 w-4 text-red-400 flex-shrink-0" />
                <span className="text-[10px] md:text-xs text-red-300 text-center leading-tight">{overdueItems.length} overdue</span>
              </div>
            )}
          </div>
        </div>

        {/* ── Scan Session Spreadsheet ── */}
        <div className={`${glassCard} overflow-hidden`}>
          <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ScanLine className="h-4 w-4 text-green-400" />
              <p className="text-white font-light text-lg">
                Scan Session
                {Object.keys(scanSession).length > 0 && (
                  <span className="text-gray-500 text-sm ml-2">{Object.keys(scanSession).length} items</span>
                )}
              </p>
            </div>
            {Object.keys(scanSession).length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const init: Record<string, number> = {};
                    // All active items — scanned ones use scan count, unscanned keep current qty
                    for (const item of items.filter(i => i.status !== 'SOLD')) {
                      init[item.id] = scanSession[item.id]?.count ?? item.ebayQuantity ?? (item as any).quantity ?? 1;
                    }
                    setPreviewQuantities(init);
                    setShowUpdateWarning(true);
                  }}
                  disabled={isUpdatingStock}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 rounded-xl text-xs text-green-400 transition-all disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${isUpdatingStock ? 'animate-spin' : ''}`} />
                  {isUpdatingStock ? 'Updating…' : 'Update Stock'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClearSelection(new Set(Object.keys(scanSession)));
                    setShowClearModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 rounded-xl text-xs text-gray-400 transition-all"
                >
                  <X className="h-3 w-3" /> Clear
                </button>
              </div>
            )}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.04]">
                  {['Item', 'Size', 'Price', 'Scanned', ''].map(col => (
                    <th key={col} className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.03]">
                {Object.keys(scanSession).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-20 text-center">
                      <div className="flex flex-col items-center gap-3 text-gray-600">
                        <ScanLine className="h-8 w-8 opacity-30" />
                        <p className="text-sm">Scan items to add them here</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  Object.values(scanSession)
                    .sort((a, b) => b.count - a.count)
                    .map(({ item, count }) => {
                      const totalQty = (item as any).ebayQuantity && (item as any).ebayQuantity > 0 ? (item as any).ebayQuantity : 1;
                      const price = item.manualPriceCents ? item.manualPriceCents / 100 : item.sellingPrice || 0;
                      return (
                        <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              {item.imageUrl && <img src={item.imageUrl} alt="" className="w-8 h-8 rounded-lg object-cover opacity-80 flex-shrink-0" />}
                              <span className="text-gray-200 font-medium truncate max-w-[300px]">{item.name}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-gray-400">{item.size || '—'}</td>
                          <td className="px-5 py-3 text-green-400">{price > 0 ? `$${price.toFixed(2)}` : '—'}</td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <span className="text-white font-bold text-lg tabular-nums">{count}</span>
                              <span className="text-gray-600 text-xs">/ {totalQty}</span>
                              <div className="w-20 h-1.5 bg-white/10 rounded-full overflow-hidden">
                                <div className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-400 transition-all duration-300" style={{ width: `${Math.min((count / totalQty) * 100, 100)}%` }} /> // eslint-disable-line react/forbid-component-props
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3">
                            <button type="button" onClick={() => handleMarkAsSold(item)} disabled={markingAsSold.has(item.id)}
                              className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-lg text-xs text-red-400 font-medium transition-all disabled:opacity-50 whitespace-nowrap">
                              {markingAsSold.has(item.id) ? '…' : 'Mark Sold'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-white/[0.04]">
            {Object.keys(scanSession).length === 0 ? (
              <div className="py-16 text-center">
                <ScanLine className="h-8 w-8 opacity-30 mx-auto mb-3 text-gray-600" />
                <p className="text-sm text-gray-600">Scan items to add them here</p>
              </div>
            ) : (
              Object.values(scanSession)
                .sort((a, b) => b.count - a.count)
                .map(({ item, count }) => {
                  const totalQty = (item as any).ebayQuantity && (item as any).ebayQuantity > 0 ? (item as any).ebayQuantity : 1;
                  const price = item.manualPriceCents ? item.manualPriceCents / 100 : item.sellingPrice || 0;
                  return (
                    <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                      {item.imageUrl && <img src={item.imageUrl} alt="" className="w-10 h-10 rounded-xl object-cover flex-shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-200 truncate">{item.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {item.size && <span className="text-xs text-gray-500">{item.size}</span>}
                          {price > 0 && <span className="text-xs text-green-400">${price.toFixed(2)}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <div className="text-center">
                          <span className="text-2xl font-bold text-white tabular-nums">{count}</span>
                          <p className="text-[10px] text-gray-600">/ {totalQty}</p>
                        </div>
                        <button type="button" onClick={() => handleMarkAsSold(item)} disabled={markingAsSold.has(item.id)}
                          className="px-3 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-xl text-xs text-red-400 font-semibold transition-all disabled:opacity-50">
                          {markingAsSold.has(item.id) ? '…' : 'Sold'}
                        </button>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>

      </div>

      {/* Modals */}
      <BatchPrintModal
        items={items}
        open={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
      />
      <QRCodePrintModal
        items={progressQRItems.length > 0 ? progressQRItems : items}
        open={isQRPrintModalOpen}
        onClose={() => { setIsQRPrintModalOpen(false); setProgressQRItems([]); }}
      />
      <BulkScanModal
        isOpen={isBulkScanModalOpen}
        onClose={() => setIsBulkScanModalOpen(false)}
      />
      <StockCheckModal
        open={showStockCheckModal}
        onClose={() => setShowStockCheckModal(false)}
      />
      <CSVImportModal
        open={showCSVImportModal}
        onClose={() => setShowCSVImportModal(false)}
        onImportComplete={() => { loadItems(); setShowCSVImportModal(false); }}
      />

      <ListingSuggestionsModal
        items={items}
        open={showSuggestionsModal}
        onClose={() => setShowSuggestionsModal(false)}
      />

      {/* ── Update Stock Preview Modal ── */}
      {showUpdateWarning && (() => {
        const allActive = items.filter(i => i.status !== 'SOLD');
        const ebayCount = allActive.filter(i => i.ebayListingId || i.ebayItemId).length;
        const scannedIds = new Set(Object.keys(scanSession));

        const setQty = (id: string, val: number) =>
          setPreviewQuantities(prev => ({ ...prev, [id]: Math.max(0, Math.min(999, val)) }));

        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-gray-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">

              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 flex-shrink-0">
                <div>
                  <h2 className="text-white font-semibold text-lg">Review Stock Update</h2>
                  <p className="text-gray-400 text-sm mt-0.5">
                    {allActive.length} item{allActive.length !== 1 ? 's' : ''} · {scannedIds.size} scanned
                    {ebayCount > 0 && ` · ${ebayCount} eBay listing${ebayCount !== 1 ? 's' : ''} will sync live`}
                  </p>
                </div>
                <button type="button" onClick={() => setShowUpdateWarning(false)} aria-label="Close" className="text-gray-500 hover:text-white p-1">
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Column headers */}
              <div className="grid grid-cols-[1fr_72px_72px_100px_56px] gap-2 px-6 py-2 border-b border-white/5 text-xs text-gray-500 uppercase tracking-wider flex-shrink-0">
                <span>Item</span>
                <span className="text-center">Current</span>
                <span className="text-center">Scanned</span>
                <span className="text-center">New Qty</span>
                <span className="text-center">Delta</span>
              </div>

              {/* Rows — scanned first, then unscanned */}
              <div className="overflow-y-auto flex-1 divide-y divide-white/5">
                {[...allActive].sort((a, b) => {
                  const aScanned = scannedIds.has(a.id) ? 0 : 1;
                  const bScanned = scannedIds.has(b.id) ? 0 : 1;
                  return aScanned - bScanned || a.name.localeCompare(b.name);
                }).map(item => {
                  const hasEbay = !!(item.ebayListingId || item.ebayItemId);
                  const currentQty = item.ebayQuantity ?? (item as any).quantity ?? 1;
                  const wasScanned = scannedIds.has(item.id);
                  const scannedCount = scanSession[item.id]?.count;
                  const newQty = previewQuantities[item.id] ?? currentQty;
                  const delta = newQty - currentQty;

                  return (
                    <div key={item.id} className={`grid grid-cols-[1fr_72px_72px_100px_56px] gap-2 items-center px-6 py-3 hover:bg-white/[0.02] ${wasScanned ? '' : 'opacity-60'}`}>
                      <div className="flex items-center gap-3 min-w-0">
                        {item.imageUrl && (
                          <img src={item.imageUrl} alt="" className="w-9 h-9 object-contain rounded-lg bg-black/40 flex-shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-white text-sm font-medium truncate">{item.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {item.size && <span className="text-gray-500 text-xs">{item.size}</span>}
                            {hasEbay && <span className="text-[10px] text-yellow-400 bg-yellow-400/10 px-1 rounded">eBay</span>}
                            {!wasScanned && <span className="text-[10px] text-gray-600 bg-gray-800 px-1 rounded">not scanned</span>}
                          </div>
                        </div>
                      </div>

                      <div className="text-center text-gray-400 text-sm">{currentQty}</div>
                      <div className="text-center text-sm font-medium">
                        {wasScanned ? <span className="text-blue-400">{scannedCount}</span> : <span className="text-gray-600">—</span>}
                      </div>

                      <div className="flex items-center justify-center gap-1">
                        <button type="button" onClick={() => setQty(item.id, newQty - 1)}
                          className="w-6 h-6 rounded bg-gray-700 hover:bg-gray-600 text-white flex items-center justify-center text-sm font-bold">−</button>
                        <input
                          type="number" min={0} max={999} value={newQty}
                          aria-label={`New quantity for ${item.name}`}
                          onChange={e => setQty(item.id, parseInt(e.target.value) || 0)}
                          className="w-10 text-center text-sm bg-gray-800 border border-gray-600 rounded text-white py-0.5 focus:outline-none focus:border-green-500"
                        />
                        <button type="button" onClick={() => setQty(item.id, newQty + 1)}
                          className="w-6 h-6 rounded bg-gray-700 hover:bg-gray-600 text-white flex items-center justify-center text-sm font-bold">+</button>
                      </div>

                      <div className="text-center">
                        <span className={`text-sm font-semibold ${delta > 0 ? 'text-green-400' : delta < 0 ? 'text-red-400' : 'text-gray-500'}`}>
                          {delta > 0 ? `+${delta}` : delta === 0 ? '—' : delta}
                        </span>
                        {newQty === 0 && <div className="text-[10px] text-red-400 leading-none mt-0.5">delist</div>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between px-6 py-4 border-t border-white/10 flex-shrink-0">
                <p className="text-xs text-gray-500">Items with qty 0 will be delisted from eBay</p>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setShowUpdateWarning(false)}
                    className="px-5 py-2.5 bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 rounded-xl text-sm text-gray-300 transition-all">
                    Cancel
                  </button>
                  <button type="button" onClick={handleUpdateStock} disabled={isUpdatingStock}
                    className="px-5 py-2.5 bg-green-500/20 hover:bg-green-500/30 border border-green-500/30 rounded-xl text-sm text-green-400 font-semibold transition-all disabled:opacity-50 flex items-center gap-2">
                    {isUpdatingStock && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                    {isUpdatingStock ? 'Updating…' : 'Confirm Update'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Progress Popup Modal ── */}
      {showProgressModal && (() => {
        // Show items that still need scanning (scanCount < ebayQuantity)
        // Partially scanned first, then never scanned, then by name
        const modalItems = [...needsScanItems].sort((a, b) => {
          const aProgress = scanned(a) / qty(a);
          const bProgress = scanned(b) / qty(b);
          if (aProgress !== bProgress) return bProgress - aProgress; // most progress first
          return a.name.localeCompare(b.name);
        });
        const needsCount = needsScanItems.length;

        const allSelected = modalItems.length > 0 && modalItems.every(i => selectedUnscanned.has(i.id));
        const someSelected = selectedUnscanned.size > 0;

        const toggleSelectAll = () => {
          if (allSelected) {
            setSelectedUnscanned(new Set());
          } else {
            setSelectedUnscanned(new Set(modalItems.map(i => i.id)));
          }
        };

        const toggleItem = (id: string) => {
          setSelectedUnscanned(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          });
        };

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xl">
            <div className="w-full max-w-2xl max-h-[85vh] flex flex-col bg-[#0e0e10] border border-white/10 rounded-3xl shadow-[0_32px_64px_rgba(0,0,0,0.6)] overflow-hidden">
              {/* Modal header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.06]">
                <div>
                  <p className="text-white font-light text-lg">Needs Scanning</p>
                  <p className="text-gray-500 text-xs mt-0.5">
                    {needsCount > 0
                      ? `${needsCount} items · ${unitsRemaining} units still to scan`
                      : `All ${totalUnits} units confirmed`}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => { setShowProgressModal(false); setSelectedUnscanned(new Set()); }}
                  className="p-2 rounded-xl hover:bg-white/[0.06] text-gray-400 hover:text-white transition-all"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* select-all row */}
              <div className="flex items-center justify-between px-6 py-3 border-b border-white/[0.04]">
                <p className="text-xs text-gray-500">Items with incomplete scans. Select to confirm all units or print labels.</p>
                {modalItems.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
                  >
                    {allSelected
                      ? <CheckSquare className="h-3.5 w-3.5 text-blue-400" />
                      : <Square className="h-3.5 w-3.5" />}
                    {allSelected ? 'Deselect all' : 'Select all'}
                  </button>
                )}
              </div>

              {/* Scrollable list */}
              <div className="overflow-y-auto flex-1">
                {modalItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <CheckCircle2 className="h-10 w-10 text-green-500 mb-3 opacity-70" />
                    <p className="text-white font-light text-lg">All units scanned</p>
                    <p className="text-gray-500 text-sm mt-1">Every item has been fully confirmed.</p>
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-[#0e0e10]">
                      <tr className="border-b border-white/[0.04]">
                        <th className="px-4 py-3 w-10" aria-label="Select" />
                        {['Name', 'Jersey #', 'Size', 'Scanned', 'Still Needed'].map(col => (
                          <th key={col} className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.03]">
                      {modalItems.map(item => {
                        const isSelected = selectedUnscanned.has(item.id);
                        const q = qty(item);
                        const s = scanned(item);
                        const remaining = q - s;

                        return (
                          <tr
                            key={item.id}
                            className={`hover:bg-white/[0.02] transition-colors cursor-pointer ${isSelected ? 'bg-blue-500/[0.06]' : ''}`}
                            onClick={() => toggleItem(item.id)}
                          >
                            <td className="px-4 py-3 text-center">
                              {isSelected
                                ? <CheckSquare className="h-4 w-4 text-blue-400 mx-auto" />
                                : <Square className="h-4 w-4 text-white/20 mx-auto" />}
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2.5">
                                {item.imageUrl && (
                                  <img src={item.imageUrl} alt="" className="w-7 h-7 rounded-lg object-cover opacity-70 flex-shrink-0" />
                                )}
                                <span className="text-gray-200 truncate max-w-[160px]">{item.name}</span>
                              </div>
                            </td>
                            <td className="px-5 py-3 text-gray-400 font-mono text-xs">
                              {item.jerseyNumber ? `#${item.jerseyNumber}` : <span className="text-white/20">—</span>}
                            </td>
                            <td className="px-5 py-3 text-gray-400 text-xs">
                              {item.size || <span className="text-white/20">—</span>}
                            </td>
                            <td className="px-5 py-3 text-xs font-medium">
                              {s > 0
                                ? <span className="text-yellow-400">{s} / {q}</span>
                                : <span className="text-gray-600">0 / {q}</span>}
                            </td>
                            <td className="px-5 py-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/10 text-red-400">
                                {remaining} left
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Footer — action buttons */}
              <div className="px-6 py-4 border-t border-white/[0.06] flex items-center justify-between gap-3">
                <p className="text-xs text-gray-600">
                  {someSelected ? `${selectedUnscanned.size} selected` : 'Click rows to select'}
                </p>
                <div className="flex gap-2">
                  {someSelected && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const selected = items.filter(i => selectedUnscanned.has(i.id));
                          setProgressQRItems(selected);
                          setShowProgressModal(false);
                          setIsQRPrintModalOpen(true);
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 rounded-xl text-sm text-indigo-300 transition-all"
                      >
                        <QrCode className="h-4 w-4" />
                        Print QR Codes
                      </button>
                      <button
                        type="button"
                        disabled={isConfirmingStock}
                        onClick={() => handleConfirmStock([...selectedUnscanned])}
                        className="flex items-center gap-2 px-4 py-2 bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 rounded-xl text-sm text-green-300 transition-all disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {isConfirmingStock ? 'Confirming…' : 'Confirm Stock'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => { setShowProgressModal(false); setSelectedUnscanned(new Set()); }}
                    className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 rounded-xl text-sm text-gray-300 transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Clear Session Modal ── */}
      {showClearModal && (() => {
        const sessionEntries = Object.values(scanSession);
        const allSelected = clearSelection.size === sessionEntries.length;

        const handleClearConfirm = async () => {
          if (!user?.id || clearSelection.size === 0) return;
          try {
            // Build the new entries object without the selected items
            const newEntries: Record<string, any> = {};
            for (const [id, entry] of Object.entries(scanSession)) {
              if (!clearSelection.has(id)) newEntries[id] = entry;
            }
            // Overwrite the whole session doc — avoids updateDoc failing on missing doc
            await setDoc(doc(db, 'scanSessions', user.id), { entries: newEntries });
            setScanSession(prev => {
              const s = { ...prev };
              for (const id of clearSelection) delete s[id];
              return s;
            });
            setShowClearModal(false);
            setClearSelection(new Set());
            toast.success(`Cleared ${clearSelection.size} item${clearSelection.size !== 1 ? 's' : ''} from session`);
          } catch (e) {
            console.error('Clear failed:', e);
            toast.error('Failed to clear session');
          }
        };

        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="bg-gray-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-md flex flex-col max-h-[80vh]">
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 flex-shrink-0">
                <h3 className="text-white font-semibold">Clear Scan Session</h3>
                <div className="flex items-center gap-2">
                  <button type="button"
                    onClick={() => setClearSelection(allSelected ? new Set() : new Set(sessionEntries.map(e => e.item.id)))}
                    className="text-xs text-purple-400 hover:text-purple-300 px-2 py-1 bg-purple-500/10 rounded-lg">
                    {allSelected ? 'Deselect All' : 'Select All'}
                  </button>
                  <button type="button" onClick={() => setShowClearModal(false)} aria-label="Close" className="text-gray-500 hover:text-white">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto flex-1 divide-y divide-white/5">
                {sessionEntries.map(({ item, count }) => {
                  const checked = clearSelection.has(item.id);
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => setClearSelection(prev => {
                        const s = new Set(prev);
                        if (s.has(item.id)) s.delete(item.id); else s.add(item.id);
                        return s;
                      })}
                      className={`w-full flex items-center gap-3 px-5 py-3 hover:bg-white/[0.03] transition-colors text-left ${checked ? 'bg-white/[0.03]' : ''}`}
                    >
                      <div className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center transition-colors ${checked ? 'bg-purple-500 border-purple-500' : 'border-gray-600'}`}>
                        {checked && <CheckCircle2 className="h-3 w-3 text-white" />}
                      </div>
                      {item.imageUrl && <img src={item.imageUrl} alt="" className="w-8 h-8 object-contain rounded bg-black/40 flex-shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm truncate">{item.name}</p>
                        <p className="text-gray-500 text-xs">Scanned ×{count}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-3 px-5 py-4 border-t border-white/10 flex-shrink-0">
                <button type="button" onClick={() => setShowClearModal(false)}
                  className="flex-1 py-2.5 bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 rounded-xl text-sm text-gray-300">
                  Cancel
                </button>
                <button type="button" onClick={handleClearConfirm} disabled={clearSelection.size === 0}
                  className="flex-1 py-2.5 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 rounded-xl text-sm text-red-400 font-semibold disabled:opacity-40">
                  Remove {clearSelection.size} item{clearSelection.size !== 1 ? 's' : ''}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Sales Mode: Delist Warning (BLOCKING) ── */}
      {delistWarningItem && (() => {
        const item = delistWarningItem;
        const platforms: { name: string; url?: string; color: string }[] = [];
        if (item.ebayListingId || item.ebayItemId || item.ebayUrl)
          platforms.push({ name: 'eBay', url: item.ebayUrl, color: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30' });
        if (item.depopUrl)
          platforms.push({ name: 'Depop', url: item.depopUrl, color: 'text-red-400 bg-red-400/10 border-red-400/30' });
        if (item.poshmarkUrl)
          platforms.push({ name: 'Poshmark', url: item.poshmarkUrl, color: 'text-pink-400 bg-pink-400/10 border-pink-400/30' });

        return (
          <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4">
            <div className="bg-gray-950 border border-red-500/40 rounded-2xl shadow-2xl w-full max-w-md">
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2.5 bg-red-500/10 rounded-xl">
                    <AlertTriangle className="h-6 w-6 text-red-400" />
                  </div>
                  <div>
                    <h3 className="text-white font-bold text-lg">Remove from other platforms</h3>
                    <p className="text-gray-400 text-sm">This item is still listed elsewhere</p>
                  </div>
                </div>

                <div className="bg-black/40 rounded-xl p-3 mb-4">
                  <p className="text-white text-sm font-medium truncate mb-3">{item.name}</p>
                  <div className="space-y-2">
                    {platforms.map(p => (
                      <div key={p.name} className={`flex items-center justify-between px-3 py-2 rounded-lg border ${p.color}`}>
                        <span className="font-semibold text-sm">{p.name}</span>
                        {p.url && (
                          <a href={p.url} target="_blank" rel="noopener noreferrer"
                            className="text-xs underline opacity-70 hover:opacity-100">
                            Open listing ↗
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-gray-500 text-xs mb-5 text-center">
                  You must manually remove or end the listing on each platform before continuing.
                </p>

                <button
                  type="button"
                  onClick={() => setDelistWarningItem(null)}
                  className="w-full py-3 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-xl text-red-400 font-bold text-sm transition-all"
                >
                  I've removed it from all platforms
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
