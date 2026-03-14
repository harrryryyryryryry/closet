import React, { useState, useCallback } from 'react';
import { Upload, X, CheckCircle, AlertTriangle, XCircle, Download, Package } from 'lucide-react';
import { Button } from './ui/Button';
import { toast } from 'sonner';
import { useItemStore } from '../store/useItemStore';
import { getFirestore, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { app } from '../lib/firebase/client';
import type { Item } from '../types/item';

interface StockCheckModalProps {
  open: boolean;
  onClose: () => void;
}

interface MarketplaceItem {
  sku: string;
  title: string;
  quantity: number;
  price: number;
  status: string;
  listingId?: string;
}

interface ReconciliationResult {
  // Items sold on marketplace but still Active locally
  soldOnMarketplace: Array<{ local: Item; marketplace: MarketplaceItem }>;

  // Items in marketplace but missing from physical inventory
  missingPhysically: Array<{ marketplace: MarketplaceItem; local?: Item }>;

  // Items in inventory but not on marketplace
  notListed: Item[];

  // Items with quantity mismatches
  quantityMismatch: Array<{ local: Item; marketplace: MarketplaceItem }>;

  // Everything matches
  matched: Array<{ local: Item; marketplace: MarketplaceItem }>;
}

export const StockCheckModal: React.FC<StockCheckModalProps> = ({ open, onClose }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [reconciliation, setReconciliation] = useState<ReconciliationResult | null>(null);
  const { items } = useItemStore();

  const parseCSV = (content: string): MarketplaceItem[] => {
    const lines = content.split('\n').filter(line => line.trim());
    if (lines.length === 0) return [];

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const marketplaceItems: MarketplaceItem[] = [];

    // Find column indices (support various CSV formats)
    const skuIndex = headers.findIndex(h => h.includes('sku') || h.includes('custom label'));
    const titleIndex = headers.findIndex(h => h.includes('title') || h.includes('name') || h.includes('item'));
    const quantityIndex = headers.findIndex(h => h.includes('quantity') || h.includes('qty') || h.includes('available'));
    const priceIndex = headers.findIndex(h => h.includes('price') || h.includes('cost'));
    const statusIndex = headers.findIndex(h => h.includes('status') || h.includes('state'));
    const listingIdIndex = headers.findIndex(h => h.includes('item id') || h.includes('listing id') || h.includes('item number'));

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));

      if (values.length < headers.length) continue;

      const item: MarketplaceItem = {
        sku: skuIndex >= 0 ? values[skuIndex] : '',
        title: titleIndex >= 0 ? values[titleIndex] : '',
        quantity: quantityIndex >= 0 ? parseInt(values[quantityIndex]) || 0 : 1,
        price: priceIndex >= 0 ? parseFloat(values[priceIndex].replace(/[^0-9.]/g, '')) || 0 : 0,
        status: statusIndex >= 0 ? values[statusIndex].toLowerCase() : 'active',
        listingId: listingIdIndex >= 0 ? values[listingIdIndex] : undefined,
      };

      if (item.sku || item.title) {
        marketplaceItems.push(item);
      }
    }

    return marketplaceItems;
  };

  const reconcileInventory = (marketplaceItems: MarketplaceItem[]): ReconciliationResult => {
    const result: ReconciliationResult = {
      soldOnMarketplace: [],
      missingPhysically: [],
      notListed: [],
      quantityMismatch: [],
      matched: [],
    };

    const marketplaceMap = new Map<string, MarketplaceItem>();
    marketplaceItems.forEach(mi => {
      const searchKey = mi.sku || mi.title.toLowerCase();
      marketplaceMap.set(searchKey, mi);
    });

    // Group local items by marketplace listing (for multi-quantity support)
    const localItemGroups = new Map<string, Item[]>();
    const processedLocalItems = new Set<string>();

    // First pass: match and group local items by marketplace listing
    for (const localItem of items) {
      const searchKey = localItem.ebaySku || localItem.barcode || localItem.name.toLowerCase();
      let marketplaceItem = marketplaceMap.get(searchKey);

      // Try fuzzy match if no exact match
      if (!marketplaceItem) {
        for (const [, mi] of marketplaceMap.entries()) {
          if (mi.title.toLowerCase().includes(localItem.name.toLowerCase()) ||
              localItem.name.toLowerCase().includes(mi.title.toLowerCase())) {
            marketplaceItem = mi;
            break;
          }
        }
      }

      if (marketplaceItem) {
        const groupKey = marketplaceItem.sku || marketplaceItem.title.toLowerCase();
        if (!localItemGroups.has(groupKey)) {
          localItemGroups.set(groupKey, []);
        }
        localItemGroups.get(groupKey)!.push(localItem);
        processedLocalItems.add(localItem.id);
      } else {
        // Item in local inventory but not on marketplace
        if (localItem.status === 'Active') {
          result.notListed.push(localItem);
        }
      }
    }

    // Second pass: reconcile grouped items with marketplace quantities
    for (const [groupKey, localItems] of localItemGroups.entries()) {
      const marketplaceItem = marketplaceMap.get(groupKey);
      if (!marketplaceItem) continue;

      const activeLocalItems = localItems.filter(i => i.status === 'Active');
      const localQuantity = activeLocalItems.length;
      const marketplaceQuantity = marketplaceItem.quantity;

      // Check if sold on marketplace (marketplace qty = 0) but still active locally
      if (marketplaceQuantity === 0 && localQuantity > 0) {
        // Add all active items to soldOnMarketplace
        activeLocalItems.forEach(item => {
          result.soldOnMarketplace.push({ local: item, marketplace: marketplaceItem });
        });
      }
      // Check if missing from physical inventory (not scanned recently)
      else if (marketplaceQuantity > 0) {
        const scannedItems = localItems.filter(i => i.lastScannedDate);
        const unscannedItems = localItems.filter(i => !i.lastScannedDate);

        // If we have unscanned items, mark them as potentially missing
        if (unscannedItems.length > 0) {
          unscannedItems.forEach(item => {
            result.missingPhysically.push({ marketplace: marketplaceItem, local: item });
          });
        }

        // Check quantity mismatch
        if (localQuantity !== marketplaceQuantity) {
          // Report mismatch on first item of the group
          result.quantityMismatch.push({
            local: {
              ...localItems[0],
              name: `${localItems[0].name} (${localQuantity} local vs ${marketplaceQuantity} marketplace)`,
            },
            marketplace: marketplaceItem,
          });
        } else if (scannedItems.length === localQuantity) {
          // Everything matches and all scanned
          result.matched.push({ local: localItems[0], marketplace: marketplaceItem });
        }
      }
    }

    // Check marketplace items not in local inventory
    for (const [groupKey, marketplaceItem] of marketplaceMap.entries()) {
      if (!localItemGroups.has(groupKey) && marketplaceItem.quantity > 0) {
        result.missingPhysically.push({ marketplace: marketplaceItem });
      }
    }

    return result;
  };

  const handleFileUpload = useCallback((file: File) => {
    setIsProcessing(true);
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const marketplaceItems = parseCSV(content);

        if (marketplaceItems.length === 0) {
          toast.error('No items found in CSV file');
          setIsProcessing(false);
          return;
        }

        const result = reconcileInventory(marketplaceItems);
        setReconciliation(result);
        toast.success(`Reconciliation complete! Processed ${marketplaceItems.length} marketplace items`);
      } catch (error) {
        console.error('Error processing CSV:', error);
        toast.error('Failed to process CSV file');
      } finally {
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      toast.error('Failed to read file');
      setIsProcessing(false);
    };

    reader.readAsText(file);
  }, [items]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.csv')) {
      handleFileUpload(file);
    } else {
      toast.error('Please upload a CSV file');
    }
  }, [handleFileUpload]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  }, [handleFileUpload]);

  const handleMarkAsSold = async (itemsToUpdate: Array<{ local: Item }>) => {
    const db = getFirestore(app);
    let successCount = 0;

    for (const { local } of itemsToUpdate) {
      try {
        await updateDoc(doc(db, 'Item', local.id), {
          status: 'SOLD',
          updatedAt: serverTimestamp(),
        });
        successCount++;
      } catch (error) {
        console.error(`Failed to update ${local.name}:`, error);
      }
    }

    toast.success(`Marked ${successCount} items as SOLD`);
    setTimeout(() => window.location.reload(), 2000);
  };

  const exportReconciliationReport = () => {
    if (!reconciliation) return;

    const headers = ['Category', 'Item Name', 'SKU', 'Local Status', 'Marketplace Status', 'Issue'];
    const rows: string[][] = [];

    reconciliation.soldOnMarketplace.forEach(({ local, marketplace }) => {
      rows.push([
        'Sold on Marketplace',
        local.name,
        local.ebaySku || local.barcode || '-',
        local.status,
        `Qty: ${marketplace.quantity}`,
        'Update local status to SOLD',
      ]);
    });

    reconciliation.missingPhysically.forEach(({ marketplace, local }) => {
      rows.push([
        'Missing Physically',
        local?.name || marketplace.title,
        marketplace.sku || '-',
        local?.status || 'Not in system',
        `Listed (Qty: ${marketplace.quantity})`,
        'Item listed but not scanned/found',
      ]);
    });

    reconciliation.notListed.forEach(item => {
      rows.push([
        'Not Listed',
        item.name,
        item.ebaySku || item.barcode || '-',
        item.status,
        'Not on marketplace',
        'Consider listing this item',
      ]);
    });

    reconciliation.quantityMismatch.forEach(({ local, marketplace }) => {
      rows.push([
        'Quantity Mismatch',
        local.name,
        local.ebaySku || local.barcode || '-',
        local.status,
        `Marketplace Qty: ${marketplace.quantity}`,
        'Quantity discrepancy',
      ]);
    });

    const csv = [
      headers.join(','),
      ...rows.map(row => row.map(field => `"${field}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-reconciliation-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast.success('Report exported');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div className="bg-gray-900 rounded-2xl border border-gray-700 w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-blue-400" />
            <h2 className="text-lg font-semibold text-white">Check Stock</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1 rounded hover:bg-gray-800 transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {!reconciliation ? (
            /* Upload Section */
            <div className="space-y-4">
              <div className="text-sm text-gray-400 mb-4">
                Upload a CSV file from your marketplace (eBay, Depop, etc.) to reconcile with your scanned inventory.
                We'll identify what's sold, missing, or needs updating.
              </div>

              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-12 text-center transition-colors ${
                  isDragging
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-gray-700 bg-gray-800/50'
                }`}
              >
                <Upload className={`h-12 w-12 mx-auto mb-4 ${isDragging ? 'text-blue-400' : 'text-gray-600'}`} />
                <p className="text-white font-medium mb-2">
                  {isDragging ? 'Drop your CSV file here' : 'Drag & drop your CSV file here'}
                </p>
                <p className="text-sm text-gray-400 mb-4">or</p>
                <label className="inline-block">
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileInput}
                    className="hidden"
                    disabled={isProcessing}
                  />
                  <span className="inline-flex items-center justify-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg cursor-pointer transition-colors disabled:opacity-50">
                    {isProcessing ? 'Processing...' : 'Browse Files'}
                  </span>
                </label>
              </div>

              <div className="bg-gray-800/50 rounded-lg p-4 text-xs text-gray-400">
                <p className="font-semibold text-gray-300 mb-2">CSV Format Requirements:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Must include columns: SKU/Custom Label, Title/Name, Quantity, Status</li>
                  <li>Optional columns: Price, Item ID/Listing ID</li>
                  <li>Supports eBay, Depop, and most marketplace exports</li>
                </ul>
              </div>
            </div>
          ) : (
            /* Results Section */
            <div className="space-y-4">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-red-900/20 border border-red-700/50 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <XCircle className="h-4 w-4 text-red-400" />
                    <span className="text-xs font-semibold text-red-300">Sold on Marketplace</span>
                  </div>
                  <p className="text-2xl font-bold text-white">{reconciliation.soldOnMarketplace.length}</p>
                </div>

                <div className="bg-yellow-900/20 border border-yellow-700/50 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertTriangle className="h-4 w-4 text-yellow-400" />
                    <span className="text-xs font-semibold text-yellow-300">Missing Physically</span>
                  </div>
                  <p className="text-2xl font-bold text-white">{reconciliation.missingPhysically.length}</p>
                </div>

                <div className="bg-blue-900/20 border border-blue-700/50 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Package className="h-4 w-4 text-blue-400" />
                    <span className="text-xs font-semibold text-blue-300">Not Listed</span>
                  </div>
                  <p className="text-2xl font-bold text-white">{reconciliation.notListed.length}</p>
                </div>

                <div className="bg-green-900/20 border border-green-700/50 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle className="h-4 w-4 text-green-400" />
                    <span className="text-xs font-semibold text-green-300">Matched</span>
                  </div>
                  <p className="text-2xl font-bold text-white">{reconciliation.matched.length}</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2">
                {reconciliation.soldOnMarketplace.length > 0 && (
                  <Button
                    onClick={() => handleMarkAsSold(reconciliation.soldOnMarketplace)}
                    className="bg-red-600 hover:bg-red-700 text-sm"
                  >
                    Mark {reconciliation.soldOnMarketplace.length} as SOLD
                  </Button>
                )}
                <Button
                  onClick={exportReconciliationReport}
                  variant="ghost"
                  className="text-sm"
                >
                  <Download className="w-3 h-3 mr-1.5" />
                  Export Report
                </Button>
                <Button
                  onClick={() => setReconciliation(null)}
                  variant="ghost"
                  className="text-sm"
                >
                  Upload New File
                </Button>
              </div>

              {/* Detailed Results */}
              <div className="space-y-3">
                {/* Sold on Marketplace */}
                {reconciliation.soldOnMarketplace.length > 0 && (
                  <details open className="bg-red-900/10 border border-red-700/30 rounded-lg">
                    <summary className="p-3 cursor-pointer font-semibold text-red-300 text-sm">
                      Items Sold on Marketplace ({reconciliation.soldOnMarketplace.length})
                    </summary>
                    <div className="p-3 pt-0 space-y-2">
                      {reconciliation.soldOnMarketplace.map(({ local }, i) => (
                        <div key={i} className="bg-gray-800/50 rounded p-2 text-xs">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-white">{local.name}</p>
                              <p className="text-gray-400">SKU: {local.ebaySku || local.barcode || '-'}</p>
                            </div>
                            <span className="px-2 py-0.5 bg-red-900/30 text-red-300 rounded text-[10px]">
                              Qty 0 on marketplace
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}

                {/* Missing Physically */}
                {reconciliation.missingPhysically.length > 0 && (
                  <details className="bg-yellow-900/10 border border-yellow-700/30 rounded-lg">
                    <summary className="p-3 cursor-pointer font-semibold text-yellow-300 text-sm">
                      Missing from Physical Inventory ({reconciliation.missingPhysically.length})
                    </summary>
                    <div className="p-3 pt-0 space-y-2">
                      {reconciliation.missingPhysically.map(({ marketplace, local }, i) => (
                        <div key={i} className="bg-gray-800/50 rounded p-2 text-xs">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-white">{local?.name || marketplace.title}</p>
                              <p className="text-gray-400">SKU: {marketplace.sku || '-'}</p>
                              <p className="text-gray-500 text-[10px]">
                                {local?.lastScannedDate ? `Last scanned: ${new Date(local.lastScannedDate).toLocaleDateString()}` : 'Never scanned'}
                              </p>
                            </div>
                            <span className="px-2 py-0.5 bg-yellow-900/30 text-yellow-300 rounded text-[10px]">
                              Listed (Qty {marketplace.quantity})
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}

                {/* Not Listed */}
                {reconciliation.notListed.length > 0 && (
                  <details className="bg-blue-900/10 border border-blue-700/30 rounded-lg">
                    <summary className="p-3 cursor-pointer font-semibold text-blue-300 text-sm">
                      In Inventory but Not Listed ({reconciliation.notListed.length})
                    </summary>
                    <div className="p-3 pt-0 space-y-2">
                      {reconciliation.notListed.slice(0, 20).map((item, i) => (
                        <div key={i} className="bg-gray-800/50 rounded p-2 text-xs">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-white">{item.name}</p>
                              <p className="text-gray-400">SKU: {item.ebaySku || item.barcode || '-'}</p>
                            </div>
                            <span className="px-2 py-0.5 bg-blue-900/30 text-blue-300 rounded text-[10px]">
                              Not on marketplace
                            </span>
                          </div>
                        </div>
                      ))}
                      {reconciliation.notListed.length > 20 && (
                        <p className="text-gray-500 text-center text-[10px]">
                          ...and {reconciliation.notListed.length - 20} more
                        </p>
                      )}
                    </div>
                  </details>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
