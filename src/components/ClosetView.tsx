import React, { useState, useCallback, useEffect, useRef } from 'react';
import { backfillSizes } from '../services/backfillSizes';
import { Plus, Wrench, Bot, X as XIcon, Search, DollarSign, Package, Tag, Copy, Printer, ShoppingCart, Trash2, RotateCcw, TrendingUp, StopCircle, Layers, ChevronDown } from 'lucide-react';
import type { Item } from '../types/item';
import { Button } from './ui/Button';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirestore, doc, updateDoc, serverTimestamp, collection, addDoc, onSnapshot, setDoc, arrayUnion } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { app } from '../lib/firebase/client';
import { toast } from 'sonner';
import { sendAIMessage, type AIChatMessage } from '../services/aiService';
import { useAuthStore } from '../store/useAuthStore';
import { useItemStore } from '../store/useItemStore';
import { AIActionConfirmationModal, type AIActionData } from './AIActionConfirmationModal';
import { BulkPriceModal } from './BulkPriceModal';
import { BulkStatusModal } from './BulkStatusModal';
import { BulkCloneModal } from './BulkCloneModal';
import { BulkPromotionsModal } from './BulkPromotionsModal';
import { BulkPromotedListingsModal } from './BulkPromotedListingsModal';
import { QRCodePrintModal } from './QRCodePrintModal';
import { ListToDepopModal } from './ListToDepopModal';
import { StockCheckModal } from './StockCheckModal';
import { ebayService } from '../services/ebayService';

// Extend Window interface for Firebase MCP
declare global {
  interface Window {
    mcp__firebase__firestore_update_document?: (params: {
      path: string;
      data: Record<string, any>;
    }) => Promise<void>;
  }
}

interface ClosetViewProps {
  items: Item[];
  onItemClick: (item: Item) => void;
  onImageUpload?: (itemId: string, imageUrl: string) => void;
  onUpdate?: (item: Item) => void;
  onAddItem?: () => void;
  onRequestPrint?: (item: Item) => void;
}

export const ClosetView: React.FC<ClosetViewProps> = ({ items, onItemClick, onAddItem }) => {
  const { loadItems, deleteItem, updateItem } = useItemStore();
  const [isFixing, setIsFixing] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [sellQuery, setSellQuery] = useState('');
  const [sellSuggestions, setSellSuggestions] = useState<Item[]>([]);
  const [markingAsSold, setMarkingAsSold] = useState<string | null>(null);
  const sellInputRef = useRef<HTMLInputElement>(null);
  const [showAIPanel, setShowAIPanel] = useState(false);
  const [chatMessages, setChatMessages] = useState<AIChatMessage[]>([]);
  const [aiInput, setAiInput] = useState('');
  const [isAILoading, setIsAILoading] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<AIActionData | null>(null);
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [showQuantityModal, setShowQuantityModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showCloneModal, setShowCloneModal] = useState(false);
  const [showPromotionsModal, setShowPromotionsModal] = useState(false);
  const [showPromotedListingsModal, setShowPromotedListingsModal] = useState(false);
  const [showQRPrintModal, setShowQRPrintModal] = useState(false);
  const [showDepopModal, setShowDepopModal] = useState(false);
  const [showStockCheckModal, setShowStockCheckModal] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [newQuantity, setNewQuantity] = useState('1');
  const [editingQuantityId, setEditingQuantityId] = useState<string | null>(null);
  const [editingQuantityValue, setEditingQuantityValue] = useState('');
  const [editingJerseyId, setEditingJerseyId] = useState<string | null>(null);
  const [editingJerseyValue, setEditingJerseyValue] = useState('');
  const [editingSizeId, setEditingSizeId] = useState<string | null>(null);
  const [editingSizeValue, setEditingSizeValue] = useState('');
  const { user } = useAuthStore();

  // Close sell suggestions when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (sellInputRef.current && !sellInputRef.current.closest('div')?.contains(e.target as Node)) {
        setSellSuggestions([]);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);
  const hasSyncedRef = useRef(false);

  // Helper function to get effective price
  const getEffectivePrice = (item: Item): number => {
    if (item.manualPriceCents !== undefined && item.manualPriceCents !== null && item.manualPriceCents > 0) {
      return item.manualPriceCents / 100;
    }
    if (item.sellingPrice && item.sellingPrice > 0) {
      return item.sellingPrice;
    }
    if (item.ebayPrice && item.ebayPrice > 0) {
      return item.ebayPrice / 100;
    }
    return 0;
  };

  // Calculate similarity between two strings
  const calculateSimilarity = (str1: string, str2: string): number => {
    const s1 = str1.toLowerCase().trim();
    const s2 = str2.toLowerCase().trim();
    if (s1 === s2) return 1;
    const words1 = new Set(s1.split(/\s+/));
    const words2 = new Set(s2.split(/\s+/));
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    return intersection.size / union.size;
  };

  // Remove duplicates
  const handleRemoveDuplicates = async () => {
    const confirmed = confirm('🔍 Find duplicates, keep best performer, delete rest?');
    if (!confirmed) return;

    toast.info('Analyzing items for duplicates...');
    const groups: Map<string, Item[]> = new Map();
    const processed = new Set<string>();

    for (let i = 0; i < items.length; i++) {
      if (processed.has(items[i].id)) continue;
      const group: Item[] = [items[i]];
      processed.add(items[i].id);

      for (let j = i + 1; j < items.length; j++) {
        if (processed.has(items[j].id)) continue;
        const similarity = calculateSimilarity(items[i].name || '', items[j].name || '');
        if (similarity >= 0.7) {
          group.push(items[j]);
          processed.add(items[j].id);
        }
      }

      if (group.length > 1) groups.set(items[i].id, group);
    }

    if (groups.size === 0) {
      toast.success('No duplicates found!');
      return;
    }

    let deletedCount = 0;
    for (const [_, group] of groups) {
      const sorted = group.sort((a, b) => {
        const qtyA = a.ebayQuantitySold || 0;
        const qtyB = b.ebayQuantitySold || 0;
        if (qtyA !== qtyB) return qtyB - qtyA;
        const priceA = getEffectivePrice(a);
        const priceB = getEffectivePrice(b);
        if (priceA !== priceB) return priceB - priceA;
        const dateA = new Date(a.dateAdded || 0).getTime();
        const dateB = new Date(b.dateAdded || 0).getTime();
        return dateA - dateB;
      });

      const toDelete = sorted.slice(1);
      for (const item of toDelete) {
        try {
          const ebayId = item.ebayListingId || item.ebayItemId;
          if (ebayId) {
            try {
              await ebayService.endItem(ebayId);
            } catch (error: any) {
              if (!error.message?.includes('already been closed')) {
                console.warn(`Failed to delist ${item.name}`);
              }
            }
          }
          await deleteItem(item.id);
          deletedCount++;
        } catch (error) {
          console.error(`Failed to delete ${item.name}:`, error);
        }
      }
    }

    toast.success(`Removed ${deletedCount} duplicate(s)!`, { duration: 5000 });
  };

  // Find eBay IDs & SKUs
  const handleFindEbayIds = async () => {
    try {
      toast.info('Fetching eBay listings...');
      const db = getFirestore(app);
      const result = await ebayService.getAllListings(1, 200);
      if (!result.success) {
        toast.error('Failed to fetch eBay listings');
        return;
      }

      let updated = 0;
      for (const item of items) {
        let ebayListingId: string | null = null;
        let ebaySku: string | null = null;
        let matchedListing = null;

        if (item.ebayUrl) {
          const match = item.ebayUrl.match(/\/itm\/(\d+)/);
          if (match) {
            ebayListingId = match[1];
            matchedListing = result.listings.find(l => l.itemId === ebayListingId);
          }
        }

        if (!ebayListingId) {
          matchedListing = result.listings.find(l =>
            (l.sku && item.name?.includes(l.sku)) ||
            (l.title && l.title.toLowerCase() === item.name?.toLowerCase())
          );
          if (matchedListing) ebayListingId = matchedListing.itemId;
        }

        if (matchedListing) {
          const skuValue = matchedListing.sku;
          if (skuValue && skuValue !== matchedListing.itemId && skuValue.trim() !== '') {
            ebaySku = skuValue;
          }
        }

        if (ebayListingId && (ebayListingId !== item.ebayListingId || ebaySku !== item.ebaySku)) {
          try {
            const itemRef = doc(db, 'Item', item.id);
            const updateData: any = { ebayListingId, updatedAt: serverTimestamp() };
            if (ebaySku) updateData.ebaySku = ebaySku;

            if (matchedListing && matchedListing.pictureURLs && matchedListing.pictureURLs.length > 0) {
              try {
                const functions = getFunctions(app);
                const backupPhotos = httpsCallable(functions, 'ebayBackupPhotos');
                await backupPhotos({ itemId: item.id, photoUrls: matchedListing.pictureURLs });
              } catch (photoError) {
                console.error(`Failed to backup photos for ${item.name}`);
              }
            }

            await updateDoc(itemRef, updateData);
            updated++;
          } catch (err) {
            console.error(`Failed to update ${item.name}:`, err);
          }
        }
      }

      toast.success(`Updated ${updated} items with IDs & SKUs!`);
      window.location.reload();
    } catch (error) {
      toast.error('Failed to find listing IDs');
    }
  };

  // Update quantity inline
  const handleQuantityUpdate = async (itemId: string, newQty: string) => {
    const qty = parseInt(newQty);
    if (isNaN(qty) || qty < 0) {
      toast.error('Invalid quantity');
      setEditingQuantityId(null);
      return;
    }

    try {
      console.log(`[Quantity Update] Updating item ${itemId} to quantity ${qty}`);

      const db = getFirestore(app);
      const itemRef = doc(db, 'Item', itemId);

      // Update Firestore
      await updateDoc(itemRef, {
        ebayQuantity: qty,
        updatedAt: serverTimestamp(),
      });

      console.log(`[Quantity Update] Successfully updated Firestore`);

      // Reload items from store to get fresh data
      await loadItems();

      toast.success(`✓ Saved! Quantity is now ${qty}`);
      setEditingQuantityId(null);
    } catch (error: any) {
      console.error('[Quantity Update] Failed to update quantity:', error);
      toast.error(`Failed to update: ${error.message || 'Unknown error'}`);
      setEditingQuantityId(null);
    }
  };

  // Update jersey number inline
  const handleJerseyUpdate = async (itemId: string, value: string) => {
    try {
      const db = getFirestore(app);
      await updateDoc(doc(db, 'Item', itemId), {
        jerseyNumber: value.trim(),
        updatedAt: serverTimestamp(),
      });
      await loadItems();
      setEditingJerseyId(null);
    } catch (error: any) {
      toast.error(`Failed to save: ${error.message}`);
      setEditingJerseyId(null);
    }
  };

  // Update size inline
  const handleSizeUpdate = async (itemId: string, value: string) => {
    try {
      const db = getFirestore(app);
      await updateDoc(doc(db, 'Item', itemId), {
        size: value.trim(),
        updatedAt: serverTimestamp(),
      });
      await loadItems();
      setEditingSizeId(null);
    } catch (error: any) {
      toast.error(`Failed to save: ${error.message}`);
      setEditingSizeId(null);
    }
  };

  // Fetch Quantities from eBay (async background sync)
  const handleFetchQuantities = async () => {
    try {
      console.log('[Fetch Quantities] Starting background sync...');
      toast.info('Starting eBay quantity sync...', { duration: 3000 });
      const db = getFirestore(app);
      const auth = getAuth(app);
      const userId = auth.currentUser?.uid;

      if (!userId) {
        toast.error('Not authenticated');
        return;
      }

      // Call the new background sync function
      const updateQuantitiesFn = httpsCallable(getFunctions(app), 'ebayUpdateAllQuantities');
      const triggerResult = await updateQuantitiesFn({});
      const data = triggerResult.data as { success: boolean; statusDocId: string; message: string };

      console.log('[Fetch Quantities] Background job triggered:', data);
      toast.info('Syncing in background... This may take 1-2 minutes.', { duration: 5000 });

      // Listen for completion via Firestore
      const statusDocId = data.statusDocId || `ebay_quantities_${userId}`;
      const statusDocRef = doc(db, 'sync_status', statusDocId);

      console.log('[Fetch Quantities] Watching status doc:', statusDocId);

      // Set up a real-time listener for completion
      const unsubscribe = onSnapshot(statusDocRef, (snapshot) => {
        const status = snapshot.data();

        if (!status) {
          console.log('[Fetch Quantities] Waiting for status...');
          return;
        }

        console.log('[Fetch Quantities] Status update:', status);

        if (status.completedAt) {
          unsubscribe();
          const { updated, notFound, noEbayId, total } = status;
          console.log(`[Fetch Quantities] Complete! Updated: ${updated}, NotFound: ${notFound}, NoEbayId: ${noEbayId}, Total: ${total}`);

          const message = `✓ Updated ${updated} of ${total} items! ${notFound > 0 ? `(${notFound} not on eBay)` : ''} ${noEbayId > 0 ? `(${noEbayId} no eBay ID)` : ''}`;
          toast.success(message, { duration: 7000 });

          // Reload to show updated quantities
          if (updated > 0) {
            setTimeout(() => window.location.reload(), 2000);
          }
        } else if (status.error || status.failedAt) {
          unsubscribe();
          console.error('[Fetch Quantities] Failed:', status.error);
          toast.error(`Sync failed: ${status.error || 'Unknown error'}`);
        }
      }, (error) => {
        console.error('[Fetch Quantities] Snapshot error:', error);
        toast.error('Failed to monitor sync status');
      });

      // Safety timeout after 10 minutes
      setTimeout(() => {
        unsubscribe();
        toast.warning('Sync is taking longer than expected. Check back in a few minutes.');
      }, 600000);

    } catch (error: any) {
      console.error('[Fetch Quantities] Error:', error);
      toast.error(`Failed to start sync: ${error?.message || 'Unknown error'}`);
    }
  };

  // Extract size from title as fallback when the stored size is empty
  const extractSizeFromTitle = (title: string): string => {
    const sizePatterns = [
      /\b(xxs|xs|small|medium|large|x-large|xx-large|xxx-large)\b/i,
      /\b(2xs|3xs|4xs|s|m|l|xl|2xl|3xl|4xl|xxl|xxxl|xxxxl)\b/i,
      /\bsize\s*(\w+)\b/i,
      /\bmens?\s*(xxs|xs|s|m|l|xl|xxl|xxxl|2xl|3xl|4xl)\b/i,
      // Jersey numeric sizes (40–64 range used for authentic jerseys)
      /\b(40|44|46|48|50|52|54|56|58|60|64)\b/,
    ];
    for (const pattern of sizePatterns) {
      const match = title.match(pattern);
      if (match) {
        const size = match[1] || match[0];
        const sizeMap: Record<string, string> = {
          'small': 'S', 'medium': 'M', 'large': 'L',
          'x-large': 'XL', 'xx-large': 'XXL', 'xxx-large': 'XXXL',
        };
        return sizeMap[size.toLowerCase()] || size.toUpperCase();
      }
    }
    return '';
  };

  // Extract jersey number from title (e.g. "#23" or "No. 23")
  const extractJerseyNumberFromTitle = (title: string): string => {
    const match = title.match(/#\s*(\d+)\b/) || title.match(/\bno\.?\s*(\d+)\b/i) || title.match(/\bnumber\s+(\d+)\b/i);
    return match ? match[1] : '';
  };

  // Get effective jersey number: stored value, then auto-extracted from title
  const getJerseyNumber = (item: { jerseyNumber?: string; name?: string }) =>
    item.jerseyNumber || extractJerseyNumberFromTitle(item.name || '');

  // Get effective size: stored value, then auto-extracted from title
  const getSize = (item: { size?: string; name?: string }) =>
    item.size || extractSizeFromTitle(item.name || '');


  // Sync size + jersey number from eBay itemSpecifics for all items with ebayListingId
  const [isSyncingEbay, setIsSyncingEbay] = useState(false);
  const handleSyncFromEbay = async () => {
    setIsSyncingEbay(true);
    try {
      toast.info('Fetching eBay listing data…');
      const result = await ebayService.getAllListings();
      if (!result.success || !result.listings) {
        toast.error('Failed to fetch eBay listings');
        return;
      }

      // Build map: ebayItemId → full listing (with itemSpecifics)
      const ebayMap = new Map<string, any>();
      for (const listing of result.listings as any[]) {
        ebayMap.set(listing.itemId, listing);
      }

      const db = getFirestore(app);
      const updates: Promise<void>[] = [];
      let count = 0;

      for (const item of items) {
        if (!item.ebayListingId || !ebayMap.has(item.ebayListingId)) continue;
        const listing = ebayMap.get(item.ebayListingId);
        const specs: Record<string, string> = listing.itemSpecifics || {};

        const newSize = specs['Size'] || specs['Jersey Size'] || specs['Shoe Size'] || item.size || '';
        const newJerseyNum =
          specs['Player Number'] || specs['Jersey Number'] || specs['Number'] ||
          item.jerseyNumber || extractJerseyNumberFromTitle(item.name || '') || '';

        const sizeChanged = newSize && newSize !== item.size;
        const numChanged = newJerseyNum && newJerseyNum !== (item.jerseyNumber || '');

        if (sizeChanged || numChanged) {
          const payload: Record<string, any> = { updatedAt: serverTimestamp() };
          if (sizeChanged) payload.size = newSize;
          if (numChanged) payload.jerseyNumber = newJerseyNum;
          updates.push(updateDoc(doc(db, 'Item', item.id), payload));
          count++;
        }
      }

      await Promise.all(updates);
      await loadItems();
      toast.success(`Synced ${count} items from eBay`);
    } catch (error: any) {
      toast.error('Sync failed: ' + error.message);
    } finally {
      setIsSyncingEbay(false);
    }
  };

  // Auto-sync sizes and jersey numbers from eBay once when items first load
  useEffect(() => {
    if (hasSyncedRef.current || items.length === 0) return;
    const needsSync = items.some(item => item.ebayListingId && !item.size);
    if (!needsSync) return;
    hasSyncedRef.current = true;
    handleSyncFromEbay();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  // Typeahead suggestions for the quick-sell lookup (only non-SOLD items)
  const handleSellQueryChange = (q: string) => {
    setSellQuery(q);
    if (!q.trim()) { setSellSuggestions([]); return; }
    const lower = q.toLowerCase();
    const matches = items
      .filter(item => item.status !== 'SOLD' && (
        item.name?.toLowerCase().includes(lower) ||
        item.ebaySku?.toLowerCase().includes(lower) ||
        item.barcode?.toLowerCase().includes(lower)
      ))
      .slice(0, 8);
    setSellSuggestions(matches);
  };

  const handleMarkAsSold = async (item: Item) => {
    setMarkingAsSold(item.id);
    try {
      await updateItem({ ...item, status: 'SOLD' });
      toast.success(`"${item.name}" marked as sold`);
      setSellQuery('');
      setSellSuggestions([]);
    } catch (e) {
      toast.error('Failed to mark as sold');
    } finally {
      setMarkingAsSold(null);
    }
  };

  // Filter items based on search — exclude SOLD from main inventory display
  const filteredItems = items.filter(item => {
    if (item.status === 'SOLD') return false;
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      item.name?.toLowerCase().includes(query) ||
      item.ebaySku?.toLowerCase().includes(query)
    );
  }).sort((a, b) => {
    // Sort by effective jersey number (stored or extracted) smallest to largest
    const jA = getJerseyNumber(a);
    const jB = getJerseyNumber(b);
    const numA = jA ? parseInt(jA, 10) : Infinity;
    const numB = jB ? parseInt(jB, 10) : Infinity;
    if (numA !== numB) return numA - numB;
    return 0;
  });

  // Selection handlers
  const handleSelectItem = useCallback((itemId: string, selected: boolean) => {
    setSelectedItemIds(prev => {
      const newSet = new Set(prev);
      if (selected) {
        newSet.add(itemId);
      } else {
        newSet.delete(itemId);
      }
      return newSet;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    setSelectedItemIds(new Set(filteredItems.map(item => item.id)));
  }, [filteredItems]);

  const handleClearSelection = useCallback(() => {
    setSelectedItemIds(new Set());
  }, []);

  // Bulk price update
  const handleBulkPriceUpdate = async (updates: { itemId: string; newPrice: number }[]) => {
    toast.info(`Updating ${updates.length} item(s)...`);
    let successCount = 0;

    for (const update of updates) {
      try {
        await window.mcp__firebase__firestore_update_document?.({
          path: `Item/${update.itemId}`,
          data: {
            manualPriceCents: Math.round(update.newPrice * 100),
            updatedAt: new Date().toISOString()
          }
        });
        successCount++;
      } catch (error) {
        console.error(`Failed to update item ${update.itemId}:`, error);
        try {
          const db = getFirestore(app);
          const itemRef = doc(db, 'Item', update.itemId);
          await updateDoc(itemRef, {
            manualPriceCents: Math.round(update.newPrice * 100),
            updatedAt: serverTimestamp()
          });
          successCount++;
        } catch (fallbackError) {
          console.error(`Fallback update failed for ${update.itemId}:`, fallbackError);
        }
      }
    }

    toast.success(`Updated ${successCount} item price(s)!`);
    setTimeout(() => window.location.reload(), 2000);
  };

  // Delete selected
  const handleDeleteSelected = async () => {
    if (selectedItemIds.size === 0) {
      toast.error('No items selected');
      return;
    }

    const confirmed = confirm(`⚠️ Permanently delete ${selectedItemIds.size} item(s) from your inventory? This does NOT touch your eBay listings.`);
    if (!confirmed) return;

    const toDelete = items.filter(i => selectedItemIds.has(i.id));
    toast.info(`Deleting ${toDelete.length} item(s)...`);

    let deletedCount = 0;
    const suppressedEbayIds: string[] = [];

    for (const item of toDelete) {
      try {
        const ebayId = item.ebayListingId || (item as any).ebayItemId;
        if (ebayId) suppressedEbayIds.push(ebayId);

        await deleteItem(item.id);
        deletedCount++;
      } catch (error) {
        console.error(`Failed to delete ${item.name}:`, error);
        toast.error(`Failed to delete: ${item.name}`);
      }
    }

    // Save suppressed eBay IDs so Import All won't re-import them
    if (suppressedEbayIds.length > 0 && user) {
      try {
        const db = getFirestore(app);
        const suppressRef = doc(db, 'importSuppressions', user.id);
        await setDoc(suppressRef, { ids: arrayUnion(...suppressedEbayIds) }, { merge: true });
      } catch (err) {
        console.warn('[Delete] Failed to save suppression list:', err);
      }
    }

    setSelectedItemIds(new Set());
    if (deletedCount > 0) {
      toast.success(`Deleted ${deletedCount} item(s) from inventory`);
    }
  };

  // Bulk status change
  const handleBulkStatusChange = async (action: 'sold' | 'in_stock' | 'archive' | 'delete', endEbayListings: boolean) => {
    toast.info(`Processing ${selectedItemIds.size} item(s)...`);
    const db = getFirestore(app);

    let successCount = 0;

    for (const itemId of selectedItemIds) {
      const item = items.find(i => i.id === itemId);
      if (!item) continue;

      try {
        if (endEbayListings) {
          const ebayId = item.ebayListingId || item.ebayItemId;
          if (ebayId) {
            try {
              await ebayService.endItem(ebayId);
            } catch (error: any) {
              if (!error.message?.includes('already been closed')) {
                console.warn(`Failed to delist ${item.name}:`, error.message);
              }
            }
          }
        }

        if (action === 'delete') {
          await deleteItem(itemId);
        } else {
          const updateData: any = { updatedAt: serverTimestamp() };

          switch (action) {
            case 'sold':
              updateData.status = 'SOLD';
              updateData.quantity = 0;
              break;
            case 'in_stock':
              updateData.status = 'IN_STOCK';
              updateData.quantity = 1;
              break;
            case 'archive':
              updateData.status = 'Inactive';
              break;
          }

          await updateDoc(doc(db, 'Item', itemId), updateData);
        }

        successCount++;
      } catch (error) {
        console.error(`Failed to update ${item.name}:`, error);
      }
    }

    if (successCount > 0) {
      const actionText = action === 'delete' ? 'Deleted' : 'Updated';
      toast.success(`${actionText} ${successCount} item(s)!`, { duration: 5000 });
    }

    setSelectedItemIds(new Set());
    if (action !== 'delete') {
      // For non-delete updates, reload to get fresh data from Firestore
      setTimeout(() => window.location.reload(), 2000);
    }
  };

  // Bulk clone
  const handleBulkClone = async (cloneType: 'duplicate' | 'variation' | 'marketplace', options: any) => {
    const selectedItems = items.filter(item => selectedItemIds.has(item.id));
    toast.info(`Cloning ${selectedItems.length} item(s)...`);
    const db = getFirestore(app);

    let clonedCount = 0;

    for (const item of selectedItems) {
      try {
        let clones: any[] = [];

        switch (cloneType) {
          case 'duplicate':
            for (let i = 0; i < (options.count || 1); i++) {
              clones.push({
                ...item,
                id: undefined,
                ebaySku: `${item.ebaySku || item.id}${options.skuSuffix || '-COPY'}${options.count > 1 ? (i + 1) : ''}`,
                ebayListingId: undefined,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            }
            break;

          case 'variation':
            for (const variation of options.variations || []) {
              clones.push({
                ...item,
                id: undefined,
                name: `${item.name} - ${variation.value}`,
                ebaySku: `${item.ebaySku || item.id}-${variation.value.replace(/\s+/g, '-').toUpperCase()}`,
                ebayListingId: undefined,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            }
            break;

          case 'marketplace':
            clones.push({
              ...item,
              id: undefined,
              ebaySku: `${item.ebaySku || item.id}-${(options.targetMarketplace || '').toUpperCase()}`,
              ebayListingId: options.keepEbayData ? item.ebayListingId : undefined,
              marketplaceTarget: options.targetMarketplace,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
            break;
        }

        for (const clone of clones) {
          await addDoc(collection(db, 'Item'), clone);
          clonedCount++;
        }
      } catch (error) {
        console.error(`Failed to clone ${item.name}:`, error);
      }
    }

    if (clonedCount > 0) {
      toast.success(`Successfully cloned ${clonedCount} item(s)!`, { duration: 5000 });
    }

    setSelectedItemIds(new Set());
    setTimeout(() => window.location.reload(), 2000);
  };

  // Bulk promotions
  const handleBulkPromotion = async (promotionData: any) => {
    const selectedItems = items.filter(item => selectedItemIds.has(item.id));
    toast.info(`Creating promotion for ${selectedItems.length} item(s)...`);

    try {
      const ebayItemIds = selectedItems
        .map(item => item.ebayListingId || item.ebayItemId)
        .filter(id => id) as string[];

      if (ebayItemIds.length === 0) {
        toast.error('No eBay items selected.');
        return;
      }

      const functions = getFunctions(app);
      const createPromotionFn = httpsCallable(functions, 'createEbayPromotion');

      await createPromotionFn({
        items: ebayItemIds,
        promotionType: promotionData.type,
        name: promotionData.name,
        discount: promotionData.discount,
        startDate: promotionData.startDate,
        endDate: promotionData.endDate,
        minPurchase: promotionData.minPurchase
      });

      toast.success(`✓ Promotion "${promotionData.name}" created!`, { duration: 5000 });
      setSelectedItemIds(new Set());
    } catch (error: any) {
      toast.error(error.message || 'Failed to create promotion');
    }
  };

  // Promoted listings
  const handlePromotedListings = async (action: 'enable' | 'disable' | 'update_rate', adRate?: number) => {
    const selectedItems = items.filter(item => selectedItemIds.has(item.id));
    toast.info(`${action === 'enable' ? 'Enabling' : action === 'disable' ? 'Disabling' : 'Updating'} promoted listings...`);

    try {
      const ebayItemIds = selectedItems
        .map(item => item.ebayListingId || item.ebayItemId)
        .filter(id => id) as string[];

      if (ebayItemIds.length === 0) {
        toast.error('No eBay items selected.');
        return;
      }

      const functions = getFunctions(app);
      const managePromotedListingsFn = httpsCallable(functions, 'managePromotedListings');

      await managePromotedListingsFn({
        items: ebayItemIds,
        action,
        adRate: adRate || 5
      });

      toast.success(`✓ ${action === 'enable' ? 'Enabled' : action === 'disable' ? 'Disabled' : 'Updated'} promoted listings!`, { duration: 5000 });
      setSelectedItemIds(new Set());
    } catch (error: any) {
      toast.error(error.message || 'Failed to manage promoted listings');
    }
  };

  // Fix sizes for all existing items
  const [isFixingSizes, setIsFixingSizes] = useState(false);
  const handleFixSizes = async () => {
    setIsFixingSizes(true);
    try {
      const { updated, skipped } = await backfillSizes(items, updateItem);
      toast.success(`Sizes fixed: ${updated} updated, ${skipped} unchanged`);
      await loadItems();
    } catch (e: any) {
      toast.error(`Size fix failed: ${e.message}`);
    } finally {
      setIsFixingSizes(false);
    }
  };

  // Fix data
  const handleFixData = async () => {
    setIsFixing(true);
    try {
      const functions = getFunctions(app);
      const fixItemDataFn = httpsCallable(functions, 'fixItemData');
      const result = await fixItemDataFn();
      const data = result.data as any;

      toast.success(`Fixed! Removed ${data.duplicatesRemoved} duplicates, updated ${data.itemsFixed} items.`);
      window.location.reload();
    } catch (error: any) {
      toast.error(`Fix failed: ${error.message}`);
    } finally {
      setIsFixing(false);
    }
  };


  // AI message handler
  const handleSendAIMessage = async () => {
    if (!aiInput.trim() || !user) return;

    const userMessage = aiInput.trim();
    setAiInput('');
    setIsAILoading(true);

    const newUserMessage: AIChatMessage = { role: 'user', content: userMessage };
    setChatMessages(prev => [...prev, newUserMessage]);

    try {
      const response = await sendAIMessage(userMessage, user.id, chatMessages);

      const assistantMessage: AIChatMessage = { role: 'assistant', content: response.message };
      setChatMessages(prev => [...prev, assistantMessage]);

      if (response.toolResults?.priceChanges) {
        setPendingAction({ type: 'price_update', priceChanges: response.toolResults.priceChanges });
        setShowConfirmModal(true);
      } else if (response.toolResults?.relistItems) {
        setPendingAction({
          type: 'relist',
          relistItems: response.toolResults.relistItems.results,
          message: response.toolResults.relistItems.message
        });
        setShowConfirmModal(true);
      }
    } catch (error) {
      toast.error('Failed to get AI response');
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.'
      }]);
    } finally {
      setIsAILoading(false);
    }
  };

  // Confirm AI action
  const handleConfirmAction = async () => {
    if (!pendingAction || !user) return;

    setIsProcessingAction(true);

    try {
      if (pendingAction.type === 'price_update' && pendingAction.priceChanges) {
        const db = getFirestore(app);
        let successCount = 0;

        for (const change of pendingAction.priceChanges) {
          try {
            await updateDoc(doc(db, 'Item', change.itemId), {
              manualPriceCents: change.newPrice,
              updatedAt: serverTimestamp()
            });
            successCount++;
          } catch (error) {
            console.error(`Failed to update price for item ${change.itemId}:`, error);
          }
        }

        if (successCount > 0) {
          toast.success(`Successfully updated ${successCount} item price(s)`);
        }
      }

      setShowConfirmModal(false);
      setPendingAction(null);
    } catch (error) {
      toast.error('Failed to execute action');
    } finally {
      setIsProcessingAction(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-gray-950 to-black text-gray-100 p-6">
      <div className="max-w-[1900px] mx-auto">
        {/* Control Center */}
        <div className="relative z-10 mb-6 bg-white/[0.02] backdrop-blur-[40px] rounded-3xl border border-white/10 p-6 shadow-[0_8px_32px_0_rgba(255,255,255,0.05),inset_0_0_0_1px_rgba(255,255,255,0.05)]" style={{ backdropFilter: 'blur(40px) saturate(180%)' }}>
          <div className="flex items-center justify-between mb-5">
            <h1 className="text-3xl font-light text-white tracking-wide">Inventory</h1>
            <div className="text-sm text-gray-300 bg-white/5 px-4 py-2 rounded-full border border-white/10">{items.length} items</div>
          </div>

          {/* Search + Top Actions */}
          <div className="flex gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name or SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white/[0.03] border border-white/10 rounded-2xl text-gray-100 placeholder-gray-500 focus:outline-none focus:border-white/20 focus:bg-white/[0.05] transition-all text-sm"
              />
            </div>
            {onAddItem && (
              <Button onClick={onAddItem} className="flex items-center gap-2 px-4 py-2 bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 rounded-xl transition-all">
                <Plus className="h-4 w-4" /><span className="text-sm font-medium">Add</span>
              </Button>
            )}
            <Button onClick={() => setShowAIPanel(!showAIPanel)} className={`flex items-center gap-2 px-4 py-2 ${showAIPanel ? 'bg-white/[0.10] border-white/20' : 'bg-white/[0.05] border-white/10'} border rounded-xl transition-all`}>
              <Bot className="h-4 w-4" /><span className="text-sm font-medium">AI</span>
            </Button>
            {/* Tools dropdown */}
            <div className="relative">
              <Button
                onClick={() => setOpenDropdown(openDropdown === 'tools' ? null : 'tools')}
                className="flex items-center gap-2 px-4 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 rounded-xl transition-all"
              >
                <Wrench className="h-4 w-4" /><span className="text-sm font-medium">Tools</span><ChevronDown className="h-3 w-3 ml-1" />
              </Button>
              {openDropdown === 'tools' && (
                <div className="absolute right-0 top-full mt-2 bg-gray-900 border border-white/10 rounded-xl shadow-2xl z-50 min-w-[200px] py-1 overflow-hidden">
                  <button onClick={() => { setShowStockCheckModal(true); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Package className="h-4 w-4 text-gray-400" />Check Stock</button>
                  <button onClick={() => { handleSyncFromEbay(); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><RotateCcw className={`h-4 w-4 text-gray-400 ${isSyncingEbay ? 'animate-spin' : ''}`} />{isSyncingEbay ? 'Syncing…' : 'Sync eBay Data'}</button>
                  <button onClick={() => { handleFetchQuantities(); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Layers className="h-4 w-4 text-gray-400" />Fetch Quantities</button>
                  <button onClick={() => { handleFindEbayIds(); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Search className="h-4 w-4 text-gray-400" />Find eBay IDs</button>
                  <div className="border-t border-white/10 my-1" />
                  <button onClick={() => { handleFixSizes(); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Tag className="h-4 w-4 text-gray-400" />{isFixingSizes ? 'Fixing Sizes…' : 'Fix Sizes'}</button>
                  <button onClick={() => { handleRemoveDuplicates(); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Layers className="h-4 w-4 text-gray-400" />Remove Duplicates</button>
                  <button onClick={() => { handleFixData(); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Wrench className="h-4 w-4 text-gray-400" />{isFixing ? 'Fixing…' : 'Fix Data'}</button>
                </div>
              )}
            </div>
          </div>

          {/* Quick Sell Lookup */}
          <div className="relative mb-4" onClick={(e) => e.stopPropagation()}>
            <ShoppingCart className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-green-400 z-10" />
            <input
              ref={sellInputRef}
              type="text"
              placeholder="Quick sell — type to find an item..."
              value={sellQuery}
              onChange={(e) => handleSellQueryChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') { setSellQuery(''); setSellSuggestions([]); } }}
              className="w-full pl-11 pr-4 py-3 bg-green-950/20 border border-green-500/20 rounded-2xl text-gray-100 placeholder-green-700 focus:outline-none focus:border-green-500/40 focus:bg-green-950/30 transition-all text-sm"
            />
            {sellSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-gray-900 border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden">
                {sellSuggestions.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.05] transition-colors border-b border-white/5 last:border-0">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt="" className="w-9 h-9 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-white/10 flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-gray-100 truncate">{item.name}</div>
                      <div className="text-xs text-gray-500">{item.size || '—'} · {item.ebaySku || item.barcode || ''}</div>
                    </div>
                    {(() => {
                      const price = getEffectivePrice(item);
                      return price > 0 ? <span className="text-sm text-green-400 font-medium flex-shrink-0">${price.toFixed(2)}</span> : null;
                    })()}
                    <button
                      onClick={() => handleMarkAsSold(item)}
                      disabled={markingAsSold === item.id}
                      className="flex-shrink-0 px-3 py-1.5 bg-green-600/80 hover:bg-green-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      {markingAsSold === item.id ? '…' : 'Sold'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Bar — always visible */}
          <div className="flex items-center gap-2 flex-wrap pt-3 border-t border-white/[0.06]" onClick={() => setOpenDropdown(null)}>
              {/* Count + quick selects */}
              <div className="flex items-center gap-2 text-sm mr-2">
                <span className="font-semibold text-white">{selectedItemIds.size} selected</span>
                <button onClick={(e) => { e.stopPropagation(); setSelectedItemIds(new Set(filteredItems.map(i => i.id))); }} className="text-purple-400 hover:text-purple-300 transition-colors">All</button>
                <button onClick={(e) => { e.stopPropagation(); const ids = new Set(items.filter(i => i.ebayListingId || (i as any).marketplace === 'ebay').map(i => i.id)); setSelectedItemIds(ids); toast.info(`Selected ${ids.size} eBay item(s)`); }} className="text-blue-400 hover:text-blue-300 transition-colors">eBay</button>
                <button onClick={(e) => { e.stopPropagation(); setSelectedItemIds(new Set()); }} className="text-gray-400 hover:text-gray-300 transition-colors">Clear</button>
              </div>

              {/* Edit dropdown */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button type="button" onClick={() => setOpenDropdown(openDropdown === 'edit' ? null : 'edit')} className="flex items-center gap-1.5 px-3 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 rounded-xl transition-all text-sm text-gray-200">
                  Edit <ChevronDown className="h-3 w-3" />
                </button>
                {openDropdown === 'edit' && (
                  <div className="absolute left-0 top-full mt-2 bg-gray-900 border border-white/10 rounded-xl shadow-2xl z-50 min-w-[160px] py-1">
                    <button onClick={() => { setShowPriceModal(true); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><DollarSign className="h-4 w-4 text-gray-400" />Prices</button>
                    <button onClick={() => { setShowQuantityModal(true); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Layers className="h-4 w-4 text-gray-400" />Quantity</button>
                    <button onClick={() => { setShowStatusModal(true); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Tag className="h-4 w-4 text-gray-400" />Status</button>
                    <button onClick={() => { setShowCloneModal(true); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Copy className="h-4 w-4 text-gray-400" />Clone</button>
                  </div>
                )}
              </div>

              {/* eBay dropdown */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button type="button" onClick={() => setOpenDropdown(openDropdown === 'ebay' ? null : 'ebay')} className="flex items-center gap-1.5 px-3 py-2 bg-blue-900/20 hover:bg-blue-900/40 border border-blue-700/30 rounded-xl transition-all text-sm text-blue-300">
                  eBay <ChevronDown className="h-3 w-3" />
                </button>
                {openDropdown === 'ebay' && (
                  <div className="absolute left-0 top-full mt-2 bg-gray-900 border border-white/10 rounded-xl shadow-2xl z-50 min-w-[180px] py-1">
                    <button onClick={async () => {
                      setOpenDropdown(null);
                      if (selectedItemIds.size === 0) { toast.error('No items selected'); return; }
                      const selectedItems = items.filter(item => selectedItemIds.has(item.id));
                      const itemsWithEbayId = selectedItems.filter(item => item.ebayListingId || item.ebayItemId);
                      if (itemsWithEbayId.length === 0) { toast.error('No selected items have eBay IDs'); return; }
                      toast.info(`Relisting ${itemsWithEbayId.length} items...`);
                      let successCount = 0;
                      for (const item of itemsWithEbayId) {
                        try {
                          const ebayId = item.ebayListingId || item.ebayItemId;
                          if (!ebayId) continue;
                          try { await ebayService.endItem(ebayId); } catch (endError: any) { if (!endError.message?.includes('already been closed')) console.warn('End listing warning:', endError.message); }
                          await ebayService.relistItem(ebayId);
                          successCount++;
                        } catch (error) { console.error(`Failed to relist ${item.name}:`, error); }
                      }
                      if (successCount > 0) { toast.success(`Relisted ${successCount} item(s)!`); setSelectedItemIds(new Set()); }
                    }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><RotateCcw className="h-4 w-4 text-gray-400" />Relist</button>
                    <button onClick={async () => {
                      setOpenDropdown(null);
                      if (selectedItemIds.size === 0) { toast.error('No items selected'); return; }
                      if (!confirm(`End ${selectedItemIds.size} eBay listing(s)?`)) return;
                      toast.info('Ending listings...');
                      let successCount = 0;
                      for (const itemId of selectedItemIds) {
                        const item = items.find(i => i.id === itemId);
                        if (!item?.ebayListingId) continue;
                        try { await ebayService.endItem(item.ebayListingId); successCount++; } catch (error) { console.error('Failed to end listing:', error); }
                      }
                      if (successCount > 0) { toast.success(`Ended ${successCount} listing(s)`); setSelectedItemIds(new Set()); }
                    }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><StopCircle className="h-4 w-4 text-gray-400" />End Listing</button>
                    <button onClick={() => { setShowPromotionsModal(true); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><TrendingUp className="h-4 w-4 text-gray-400" />Promotions</button>
                    <button onClick={() => { setShowPromotedListingsModal(true); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><TrendingUp className="h-4 w-4 text-gray-400" />Promoted Ads</button>
                  </div>
                )}
              </div>

              {/* Export dropdown */}
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button type="button" onClick={() => setOpenDropdown(openDropdown === 'export' ? null : 'export')} className="flex items-center gap-1.5 px-3 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 rounded-xl transition-all text-sm text-gray-200">
                  Export <ChevronDown className="h-3 w-3" />
                </button>
                {openDropdown === 'export' && (
                  <div className="absolute left-0 top-full mt-2 bg-gray-900 border border-white/10 rounded-xl shadow-2xl z-50 min-w-[160px] py-1">
                    <button onClick={() => { setShowQRPrintModal(true); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><Printer className="h-4 w-4 text-gray-400" />Print QR</button>
                    <button onClick={() => { setShowDepopModal(true); setOpenDropdown(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-200 hover:bg-white/[0.06] flex items-center gap-3"><ShoppingCart className="h-4 w-4 text-gray-400" />Depop</button>
                  </div>
                )}
              </div>

              {/* Delete */}
              <button type="button" onClick={handleDeleteSelected} disabled={selectedItemIds.size === 0} className="flex items-center gap-1.5 px-3 py-2 bg-red-900/20 hover:bg-red-900/40 border border-red-700/30 rounded-xl transition-all text-sm text-red-400 ml-auto disabled:opacity-30">
                <Trash2 className="h-4 w-4" />Delete
              </button>
            </div>
        </div>

        {/* Table */}
        <div className="bg-white/[0.02] backdrop-blur-[40px] rounded-3xl border border-white/10 overflow-hidden shadow-[0_8px_32px_0_rgba(255,255,255,0.05),inset_0_0_0_1px_rgba(255,255,255,0.05)]" style={{ backdropFilter: 'blur(40px) saturate(180%)' }}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-white/[0.03] backdrop-blur-xl border-b border-white/10" style={{ backdropFilter: 'blur(20px)' }}>
                <tr>
                  <th className="px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectedItemIds.size === filteredItems.length && filteredItems.length > 0}
                      onChange={(e) => e.target.checked ? handleSelectAll() : handleClearSelection()}
                      className="w-4 h-4 rounded border-gray-600 bg-gray-700"
                      aria-label="Select all items"
                    />
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-300">Image</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-300">Name</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-300">Jersey #</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-300">Size</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-300">SKU</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-300">Price</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-300">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-300">Quantity</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-300">eBay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-12 text-center text-gray-500">
                      No items found
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr
                      key={item.id}
                      className={`hover:bg-gray-800/50 cursor-pointer transition-colors ${
                        selectedItemIds.has(item.id) ? 'bg-blue-900/20' : ''
                      }`}
                      onClick={() => onItemClick(item)}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedItemIds.has(item.id)}
                          onChange={(e) => {
                            e.stopPropagation();
                            handleSelectItem(item.id, e.target.checked);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-4 h-4 rounded border-gray-600 bg-gray-700"
                          aria-label={`Select ${item.name}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        {item.imageUrl ? (
                          <img
                            src={Array.isArray(item.imageUrl) ? item.imageUrl[0] : item.imageUrl}
                            alt={item.name}
                            className="w-12 h-12 object-cover rounded"
                            onError={(e) => {
                              // Fallback to eBay primary image if imageUrl fails
                              const target = e.target as HTMLImageElement;
                              if (item.ebayPrimaryImage && target.src !== item.ebayPrimaryImage) {
                                target.src = item.ebayPrimaryImage;
                              } else if (item.ebayPhotos && item.ebayPhotos.length > 0) {
                                const photo = item.ebayPhotos[0];
                                const fallbackUrl = photo.firebaseStorageUrl || photo.ebayUrl;
                                if (target.src !== fallbackUrl) {
                                  target.src = fallbackUrl;
                                }
                              } else {
                                target.style.display = 'none';
                                target.parentElement!.innerHTML = '<div class="w-12 h-12 bg-gray-800 rounded flex items-center justify-center text-gray-600 text-xs">No Image</div>';
                              }
                            }}
                          />
                        ) : item.ebayPrimaryImage ? (
                          <img
                            src={item.ebayPrimaryImage}
                            alt={item.name}
                            className="w-12 h-12 object-cover rounded"
                          />
                        ) : item.ebayPhotos && item.ebayPhotos.length > 0 ? (
                          <img
                            src={item.ebayPhotos[0].firebaseStorageUrl || item.ebayPhotos[0].ebayUrl}
                            alt={item.name}
                            className="w-12 h-12 object-cover rounded"
                          />
                        ) : (
                          <div className="w-12 h-12 bg-gray-800 rounded flex items-center justify-center text-gray-600 text-xs">
                            No Image
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-medium text-gray-200">{item.name}</div>
                      </td>

                      {/* Jersey # - scroll wheel or click to edit */}
                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {editingJerseyId === item.id ? (
                          <input
                            type="text"
                            value={editingJerseyValue}
                            onChange={(e) => setEditingJerseyValue(e.target.value)}
                            onWheel={(e) => {
                              e.preventDefault();
                              const num = parseInt(editingJerseyValue) || 0;
                              const next = e.deltaY < 0 ? num + 1 : Math.max(0, num - 1);
                              setEditingJerseyValue(String(next));
                            }}
                            onBlur={() => handleJerseyUpdate(item.id, editingJerseyValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleJerseyUpdate(item.id, editingJerseyValue);
                              if (e.key === 'Escape') setEditingJerseyId(null);
                              if (e.key === 'ArrowUp') { e.preventDefault(); setEditingJerseyValue(v => String((parseInt(v) || 0) + 1)); }
                              if (e.key === 'ArrowDown') { e.preventDefault(); setEditingJerseyValue(v => String(Math.max(0, (parseInt(v) || 0) - 1))); }
                            }}
                            autoFocus
                            placeholder="#"
                            className="w-14 px-2 py-1 bg-gray-800 border border-blue-500 rounded text-white text-sm text-center focus:outline-none"
                          />
                        ) : (
                          <span
                            onClick={() => { setEditingJerseyId(item.id); setEditingJerseyValue(item.jerseyNumber || ''); }}
                            className="cursor-pointer hover:bg-gray-700/50 px-2 py-1 rounded inline-block text-sm text-gray-300 min-w-[2rem] text-center"
                            title="Click or scroll to edit jersey number"
                          >
                            {getJerseyNumber(item) || <span className="text-gray-600">—</span>}
                          </span>
                        )}
                      </td>

                      {/* Size - click to edit with predefined options */}
                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {editingSizeId === item.id ? (
                          <input
                            type="text"
                            value={editingSizeValue}
                            onChange={(e) => setEditingSizeValue(e.target.value)}
                            onBlur={() => handleSizeUpdate(item.id, editingSizeValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSizeUpdate(item.id, editingSizeValue);
                              if (e.key === 'Escape') setEditingSizeId(null);
                            }}
                            autoFocus
                            placeholder="Size"
                            className="w-16 px-2 py-1 bg-gray-800 border border-blue-500 rounded text-white text-sm text-center focus:outline-none"
                          />
                        ) : (
                          <span
                            onClick={() => { setEditingSizeId(item.id); setEditingSizeValue(getSize(item)); }}
                            className="cursor-pointer hover:bg-gray-700/50 px-2 py-1 rounded inline-block text-sm text-gray-300 min-w-[2.5rem] text-center"
                            title="Click to edit size"
                          >
                            {getSize(item) || <span className="text-gray-600">—</span>}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-sm text-gray-400">{item.ebaySku || '-'}</td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-medium text-green-400">
                          ${getEffectivePrice(item).toFixed(2)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          item.status === 'SOLD'
                            ? 'bg-green-900/50 text-green-300'
                            : item.status === 'Active'
                            ? 'bg-blue-900/50 text-blue-300'
                            : 'bg-gray-800 text-gray-400'
                        }`}>
                          {item.status || 'Unknown'}
                        </span>
                      </td>
                      <td
                        className="px-4 py-3 text-sm text-gray-400"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {editingQuantityId === item.id ? (
                          <input
                            type="number"
                            min="0"
                            title="Quantity"
                            placeholder="Qty"
                            value={editingQuantityValue}
                            onChange={(e) => setEditingQuantityValue(e.target.value)}
                            onBlur={() => handleQuantityUpdate(item.id, editingQuantityValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleQuantityUpdate(item.id, editingQuantityValue);
                              } else if (e.key === 'Escape') {
                                setEditingQuantityId(null);
                              }
                            }}
                            autoFocus
                            className="w-16 px-2 py-1 bg-gray-800 border border-gray-600 rounded text-white text-sm focus:outline-none focus:border-blue-500"
                          />
                        ) : (
                          <span
                            onClick={() => {
                              setEditingQuantityId(item.id);
                              setEditingQuantityValue(String(item.ebayQuantity || 1));
                            }}
                            className="cursor-pointer hover:bg-gray-700/50 px-2 py-1 rounded inline-block"
                            title="Click to edit quantity"
                          >
                            {item.ebayQuantity || 1}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {item.ebayListingId || item.ebayItemId ? (
                          <span className="text-xs text-blue-400">Listed</span>
                        ) : (
                          <span className="text-xs text-gray-600">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* AI Assistant Panel */}
      {showAIPanel && (
        <div className="fixed top-4 right-4 w-96 rounded-3xl border border-white/10 bg-white/[0.02] backdrop-blur-[40px] p-6 shadow-[0_8px_32px_0_rgba(255,255,255,0.05),inset_0_0_0_1px_rgba(255,255,255,0.05)] flex flex-col max-h-[90vh] z-50" style={{ backdropFilter: 'blur(40px) saturate(180%)' }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-blue-400" />
              <h3 className="text-lg font-bold text-white">AI Assistant</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowAIPanel(false)}
              className="text-gray-400 hover:text-white"
              title="Close AI Assistant"
              aria-label="Close AI Assistant"
            >
              <XIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto mb-4 space-y-3">
            {chatMessages.length === 0 ? (
              <div className="text-center py-8">
                <Bot className="h-12 w-12 text-gray-600 mx-auto mb-3" />
                <p className="text-gray-400">Ask me anything!</p>
              </div>
            ) : (
              chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg ${
                    msg.role === 'user' ? 'bg-blue-600 text-white ml-8' : 'bg-gray-800 text-gray-200 mr-8'
                  }`}
                >
                  <p className="text-xs font-semibold mb-1 opacity-70">
                    {msg.role === 'user' ? 'You' : 'AI'}
                  </p>
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
              ))
            )}

            {isAILoading && (
              <div className="p-3 bg-gray-800 text-gray-200 mr-8 rounded-lg">
                <p className="text-sm">Thinking...</p>
              </div>
            )}
          </div>

          <div className="border-t border-gray-700 pt-4">
            <textarea
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendAIMessage();
                }
              }}
              className="w-full bg-gray-800 text-white rounded-lg p-3 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none resize-none"
              placeholder="Ask me anything..."
              rows={3}
              disabled={isAILoading || !user}
            />
            <Button
              onClick={handleSendAIMessage}
              disabled={isAILoading || !aiInput.trim() || !user}
              className="w-full mt-2 bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
            >
              {isAILoading ? 'Sending...' : 'Send'}
            </Button>
          </div>
        </div>
      )}

      {/* Modals */}
      <AIActionConfirmationModal
        isOpen={showConfirmModal}
        onClose={() => {
          setShowConfirmModal(false);
          setPendingAction(null);
        }}
        onConfirm={handleConfirmAction}
        actionData={pendingAction}
        isProcessing={isProcessingAction}
      />

      <BulkPriceModal
        isOpen={showPriceModal}
        onClose={() => setShowPriceModal(false)}
        items={items.filter(item => selectedItemIds.has(item.id))}
        onUpdatePrices={handleBulkPriceUpdate}
      />

      <BulkStatusModal
        isOpen={showStatusModal}
        onClose={() => setShowStatusModal(false)}
        items={items.filter(item => selectedItemIds.has(item.id))}
        onUpdateStatus={handleBulkStatusChange}
      />

      <BulkCloneModal
        isOpen={showCloneModal}
        onClose={() => setShowCloneModal(false)}
        items={items.filter(item => selectedItemIds.has(item.id))}
        onCloneItems={handleBulkClone}
      />

      <BulkPromotionsModal
        isOpen={showPromotionsModal}
        onClose={() => setShowPromotionsModal(false)}
        items={items.filter(item => selectedItemIds.has(item.id))}
        onCreatePromotion={handleBulkPromotion}
      />

      <BulkPromotedListingsModal
        isOpen={showPromotedListingsModal}
        onClose={() => setShowPromotedListingsModal(false)}
        items={items.filter(item => selectedItemIds.has(item.id))}
        onUpdatePromotedListings={handlePromotedListings}
      />

      <QRCodePrintModal
        open={showQRPrintModal}
        onClose={() => setShowQRPrintModal(false)}
        items={items.filter(item => selectedItemIds.has(item.id))}
      />

      <ListToDepopModal
        isOpen={showDepopModal}
        onClose={() => {
          setShowDepopModal(false);
          setSelectedItemIds(new Set());
        }}
        items={items.filter(item => selectedItemIds.has(item.id))}
      />

      <StockCheckModal
        open={showStockCheckModal}
        onClose={() => setShowStockCheckModal(false)}
      />


      {showQuantityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-gray-900 rounded-xl border border-gray-700 shadow-2xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-white mb-4">Update Quantity</h3>
            <input
              type="number"
              min="0"
              placeholder="Quantity"
              value={newQuantity}
              onChange={(e) => setNewQuantity(e.target.value)}
              className="w-full px-4 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white mb-4"
            />
            <div className="flex gap-3">
              <Button
                onClick={() => setShowQuantityModal(false)}
                className="flex-1 bg-gray-700 hover:bg-gray-600 text-white"
              >
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  const qtyValue = parseInt(newQuantity);
                  if (isNaN(qtyValue) || qtyValue < 0) {
                    toast.error('Invalid quantity');
                    return;
                  }

                  const db = getFirestore(app);
                  let ebayUpdated = 0;
                  let ebayFailed = 0;
                  for (const itemId of selectedItemIds) {
                    try {
                      await updateDoc(doc(db, 'Item', itemId), {
                        quantity: qtyValue,
                        status: qtyValue === 0 ? 'SOLD' : 'IN_STOCK',
                        updatedAt: serverTimestamp()
                      });
                      const item = items.find(i => i.id === itemId);
                      const ebayId = item?.ebayListingId || (item as any)?.ebayItemId;
                      if (ebayId) {
                        try {
                          await ebayService.reviseItemQuantity(ebayId, qtyValue);
                          ebayUpdated++;
                        } catch (ebayErr) {
                          console.error(`eBay quantity update failed for ${ebayId}:`, ebayErr);
                          ebayFailed++;
                        }
                      }
                    } catch (error) {
                      console.error(`Failed to update item ${itemId}:`, error);
                    }
                  }

                  const ebayMsg = ebayUpdated > 0 ? ` (${ebayUpdated} eBay listing${ebayUpdated > 1 ? 's' : ''} updated${ebayFailed > 0 ? `, ${ebayFailed} failed` : ''})` : '';
                  toast.success(`Updated quantity!${ebayMsg}`);
                  setShowQuantityModal(false);
                  setSelectedItemIds(new Set());
                  window.location.reload();
                }}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
              >
                Update
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
