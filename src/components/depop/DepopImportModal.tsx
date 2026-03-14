import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useAuthStore } from '../../store/useAuthStore';
import { useItemStore } from '../../store/useItemStore';
import { ShoppingBag, Check, Loader2, RefreshCw, Package, Download } from 'lucide-react';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { app } from '../../lib/firebase/client';
import { importDepopItems, DepopListing } from '../../services/depop/import';
import { toast } from 'sonner';

const db = getFirestore(app);

interface DepopImportModalProps {
  open: boolean;
  onClose: () => void;
}

export const DepopImportModal = ({ open, onClose }: DepopImportModalProps) => {
  const { items } = useItemStore();
  const { user } = useAuthStore();

  // State management
  const [listings, setListings] = useState<DepopListing[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });
  const [statusMessage, setStatusMessage] = useState('');

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);

  // Track mounted state
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Reset state when modal closes
  useEffect(() => {
    if (!open) {
      setImporting(false);
      setImportProgress({ current: 0, total: 0 });
    }
  }, [open]);

  // Track which Depop items are already imported
  const existingDepopIds = useMemo(() => {
    return new Set(items.map(item => (item as any).depopListingId).filter(Boolean));
  }, [items]);

  // Load listings from Firestore
  const loadListings = useCallback(async () => {
    if (!user) return;

    setIsLoading(true);
    setListings([]);
    setStatusMessage('');

    try {
      console.log('[DepopImportModal] Loading Depop listings from Firestore...');

      // Try authenticated location first: users/{userId}/marketplaceData/sync
      const syncRef = doc(db, 'users', user.id, 'marketplaceData', 'sync');
      const syncSnapshot = await getDoc(syncRef);

      let syncData = null;

      if (syncSnapshot.exists()) {
        syncData = syncSnapshot.data();
        console.log('[DepopImportModal] Found authenticated sync data');
      } else {
        // Try fallback public location: marketplaceData/{username}
        const publicSnapshot = await getDocs(collection(db, 'marketplaceData'));

        for (const doc of publicSnapshot.docs) {
          const data = doc.data();
          if (data.listings && Array.isArray(data.listings) && data.listings.length > 0) {
            syncData = data;
            console.log('[DepopImportModal] Found public sync data for:', doc.id);
            break;
          }
        }
      }

      if (!syncData?.listings || !Array.isArray(syncData.listings)) {
        setStatusMessage('No Depop listings found. Please sync from the extension first.');
        return;
      }

      const depopListings = syncData.listings as DepopListing[];
      console.log(`[DepopImportModal] Loaded ${depopListings.length} listings`);

      setListings(depopListings);
      setStatusMessage(`Found ${depopListings.length} listings from Depop`);

    } catch (error) {
      console.error('[DepopImportModal] Load error:', error);
      setStatusMessage('Failed to load Depop listings');
      toast.error('Failed to load Depop listings');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  // Load listings when modal opens
  useEffect(() => {
    if (open && user) {
      loadListings();
    }
  }, [open, user, loadListings]);

  // Calculate counts
  const availableListings = useMemo(() => {
    return listings.filter(listing => !existingDepopIds.has(listing.id));
  }, [listings, existingDepopIds]);

  const selectedListings = useMemo(() => {
    return availableListings.filter(listing => selectedIds.has(listing.id));
  }, [availableListings, selectedIds]);

  // Selection handlers
  const toggleSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(availableListings.map(l => l.id)));
  };

  const deselectAll = () => {
    setSelectedIds(new Set());
  };

  // Import handlers
  const handleImportSelected = async () => {
    if (!user || selectedListings.length === 0) return;

    setImporting(true);
    setImportProgress({ current: 0, total: selectedListings.length });

    try {
      console.log(`[DepopImportModal] Importing ${selectedListings.length} listings...`);

      const result = await importDepopItems(selectedListings, user.id);

      setImportProgress({ current: result.imported, total: selectedListings.length });

      if (result.imported > 0) {
        toast.success(`✅ Imported ${result.imported} items from Depop!`);
        setSelectedIds(new Set()); // Clear selection
        await loadListings(); // Reload to update UI
      }

      if (result.errors.length > 0) {
        console.error('[DepopImportModal] Import errors:', result.errors);
        toast.error(`${result.errors.length} items failed to import`);
      }

    } catch (error) {
      console.error('[DepopImportModal] Import failed:', error);
      toast.error('Import failed: ' + (error as Error).message);
    } finally {
      setImporting(false);
    }
  };

  const handleImportAll = async () => {
    if (!user || availableListings.length === 0) return;

    setImporting(true);
    setImportProgress({ current: 0, total: availableListings.length });

    try {
      console.log(`[DepopImportModal] Importing all ${availableListings.length} listings...`);

      const result = await importDepopItems(availableListings, user.id);

      setImportProgress({ current: result.imported, total: availableListings.length });

      if (result.imported > 0) {
        toast.success(`✅ Imported ${result.imported} items from Depop!`);
        setSelectedIds(new Set()); // Clear selection
        await loadListings(); // Reload to update UI
      }

      if (result.errors.length > 0) {
        console.error('[DepopImportModal] Import errors:', result.errors);
        toast.error(`${result.errors.length} items failed to import`);
      }

    } catch (error) {
      console.error('[DepopImportModal] Import failed:', error);
      toast.error('Import failed: ' + (error as Error).message);
    } finally {
      setImporting(false);
    }
  };

  // Extract image URL from Depop listing
  const getListingImage = (listing: DepopListing): string | null => {
    const preview = listing.preview;
    const firstPicture = listing.pictures?.[0];

    return (typeof preview === 'object' ? (preview as any)['640'] || (preview as any)['960'] : preview)
      || (firstPicture ? (firstPicture as any)['640'] || (firstPicture as any)['960'] || (firstPicture as any)['480'] : undefined)
      || (listing.images?.[0])
      || null;
  };

  // Extract price from Depop listing
  const getListingPrice = (listing: DepopListing): number => {
    if (listing.pricing) {
      const priceObj = listing.pricing.discounted_price || listing.pricing.original_price;
      if (priceObj?.amount) {
        return priceObj.amount / 100; // Convert cents to dollars
      }
    }
    return 0;
  };

  return (
    <Modal
      open={open}
      onOpenChange={onClose}
      title="Import Depop Listings"
      size="xl"
    >
      <div className="flex flex-col h-[80vh]">
        {/* Header with counts and actions */}
        <div className="flex-shrink-0 pb-4 border-b border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-6">
              <div className="text-sm">
                <span className="text-gray-400">Total:</span>{' '}
                <span className="text-white font-semibold">{listings.length}</span>
              </div>
              <div className="text-sm">
                <span className="text-gray-400">Available:</span>{' '}
                <span className="text-green-400 font-semibold">{availableListings.length}</span>
              </div>
              <div className="text-sm">
                <span className="text-gray-400">Selected:</span>{' '}
                <span className="text-blue-400 font-semibold">{selectedIds.size}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={selectAll}
                disabled={isLoading || availableListings.length === 0}
              >
                Select All
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={deselectAll}
                disabled={isLoading || selectedIds.size === 0}
              >
                Deselect All
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={loadListings}
                disabled={isLoading}
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>

          {/* Import buttons */}
          <div className="flex items-center gap-3">
            <Button
              onClick={handleImportAll}
              disabled={isLoading || importing || availableListings.length === 0}
              loading={importing}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Download className="mr-2 h-4 w-4" />
              Import All ({availableListings.length})
            </Button>
            <Button
              onClick={handleImportSelected}
              disabled={isLoading || importing || selectedIds.size === 0}
              loading={importing}
              variant="ghost"
            >
              <Package className="mr-2 h-4 w-4" />
              Import Selected ({selectedIds.size})
            </Button>

            {importing && (
              <div className="text-sm text-gray-400 ml-4">
                Importing {importProgress.current} of {importProgress.total}...
              </div>
            )}
          </div>

          {statusMessage && (
            <div className="mt-3 text-sm text-gray-400">
              {statusMessage}
            </div>
          )}
        </div>

        {/* Listings grid */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto py-4"
        >
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 text-blue-400 animate-spin" />
            </div>
          ) : listings.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400">
              <ShoppingBag className="h-16 w-16 mb-4 opacity-50" />
              <p className="text-lg">No Depop listings found</p>
              <p className="text-sm mt-2">Sync your listings from the Chrome extension first</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {listings.map((listing) => {
                const isImported = existingDepopIds.has(listing.id);
                const isSelected = selectedIds.has(listing.id);
                const imageUrl = getListingImage(listing);
                const price = getListingPrice(listing);
                const title = listing.title || listing.description || `Item ${listing.id}`;

                return (
                  <div
                    key={listing.id}
                    className={`
                      relative bg-gray-800/50 rounded-lg overflow-hidden
                      border-2 transition-all cursor-pointer
                      ${isImported ? 'border-gray-700 opacity-50' : isSelected ? 'border-blue-500' : 'border-gray-700 hover:border-gray-600'}
                    `}
                    onClick={() => !isImported && toggleSelection(listing.id)}
                  >
                    {/* Selection indicator */}
                    <div className="absolute top-2 left-2 z-10">
                      {isImported ? (
                        <div className="bg-gray-900/90 text-gray-400 px-2 py-1 rounded text-xs flex items-center gap-1">
                          <Check className="h-3 w-3" />
                          Imported
                        </div>
                      ) : (
                        <div
                          className={`w-6 h-6 rounded border-2 flex items-center justify-center
                            ${isSelected ? 'bg-blue-500 border-blue-500' : 'bg-gray-900/50 border-gray-600'}
                          `}
                        >
                          {isSelected && <Check className="h-4 w-4 text-white" />}
                        </div>
                      )}
                    </div>

                    {/* Image */}
                    {imageUrl && (
                      <img
                        src={imageUrl}
                        alt={title}
                        className="w-full h-48 object-cover"
                        loading="lazy"
                      />
                    )}

                    {/* Info */}
                    <div className="p-3">
                      <div className="text-white font-medium text-sm line-clamp-2 mb-1">
                        {title}
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="text-green-400 font-semibold">
                          ${price.toFixed(2)}
                        </div>
                        {listing.status === 'SOLD' && (
                          <div className="text-xs text-red-400">Sold</div>
                        )}
                      </div>
                      {listing.sizes?.[0] && (
                        <div className="text-xs text-gray-400 mt-1">
                          Size: {listing.sizes[0]}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
