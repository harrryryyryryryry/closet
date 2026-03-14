/**
 * Poshmark Integration Page
 * Sync and import Poshmark listings via OpenClaw bot
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  RefreshCw,
  Package,
  Download,
  AlertCircle,
  CheckCircle,
  ExternalLink,
  Clock,
  ShoppingBag,
  Sparkles,
  Eye,
  ArrowRight,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { toast } from 'sonner';
import { useAuthStore } from '../store/useAuthStore';
import { useItemStore } from '../store/useItemStore';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { app } from '../lib/firebase/client';
import { syncMarketplace } from '../services/openclawService';
import { PoshmarkListing, importPoshmarkItems } from '../services/poshmark/import';

const db = getFirestore(app);

const formatNumber = (num: number): string => num.toLocaleString('en-US');

const formatRelativeTime = (dateString: string | null): string => {
  if (!dateString) return 'Never';
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

export function PoshmarkIntegrationPage() {
  const { user } = useAuthStore();
  const { items, initializeStore } = useItemStore();
  const navigate = useNavigate();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [poshmarkListings, setPoshmarkListings] = useState<PoshmarkListing[]>([]);
  const [savedUsername, setSavedUsername] = useState<string | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState({
    totalListings: 0,
    importedItems: 0,
    activeListings: 0,
  });

  useEffect(() => {
    loadSyncData();
  }, [user]);

  const loadSyncData = async () => {
    if (!user) return;
    try {
      // Read from marketplaceData/{userId} (new OpenClaw format)
      const syncRef = doc(db, 'marketplaceData', user.id);
      const snap = await getDoc(syncRef);
      if (snap.exists()) {
        const data = snap.data();
        if (data.platform === 'poshmark') {
          setSavedUsername(data.username || null);
          setLastSync(data.lastSync?.toDate?.()?.toISOString() || null);
          const listings: PoshmarkListing[] = data.listings || [];
          setPoshmarkListings(listings);
          setStats({
            totalListings: listings.length,
            importedItems: items.filter((i: any) => i.poshmarkListingId).length,
            activeListings: listings.filter(l => !l.sold).length,
          });
        }
      }
    } catch (err) {
      console.error('[Poshmark] Failed to load sync data:', err);
    }
  };

  const handleSync = async () => {
    const username = usernameInput.trim() || savedUsername || '';
    if (!username) {
      toast.error('Enter your Poshmark username first');
      return;
    }
    setIsSyncing(true);
    try {
      const result = await syncMarketplace('poshmark', username);
      toast.success(`Synced ${result.count} listings from @${username}`);
      await loadSyncData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      toast.error(msg);
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === poshmarkListings.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(poshmarkListings.map(l => l.id)));
    }
  };

  const handleImportSelected = async () => {
    if (!user || selectedIds.size === 0) return;
    setIsImporting(true);
    try {
      const toImport = poshmarkListings.filter(l => selectedIds.has(l.id));
      const result = await importPoshmarkItems(toImport, user.id);
      toast.success(`Imported ${result.imported} items (${result.skipped} already existed)`);
      setSelectedIds(new Set());
      await initializeStore();
      await loadSyncData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-pink-900/20 to-gray-900 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
              <motion.span
                initial={{ rotate: 0 }}
                animate={{ rotate: 360 }}
                transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
              >
                👗
              </motion.span>
              Poshmark Integration
            </h1>
            <p className="text-gray-400">Import and manage your Poshmark listings</p>
          </div>

          {savedUsername && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex items-center gap-2 px-4 py-2 bg-pink-900/30 border border-pink-500/30 rounded-lg"
            >
              <CheckCircle className="h-5 w-5 text-pink-400" />
              <span className="text-pink-400 font-medium">Synced as @{savedUsername}</span>
            </motion.div>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="bg-gray-800/50 border-gray-700">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm mb-1">Total Listings</p>
                  <p className="text-3xl font-bold text-white">{formatNumber(stats.totalListings)}</p>
                </div>
                <ShoppingBag className="h-12 w-12 text-pink-400 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800/50 border-gray-700">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm mb-1">Active Listings</p>
                  <p className="text-3xl font-bold text-white">{formatNumber(stats.activeListings)}</p>
                </div>
                <Package className="h-12 w-12 text-green-400 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card
            className="bg-gray-800/50 border-gray-700 cursor-pointer hover:border-green-500/50 transition-all"
            onClick={() => stats.importedItems > 0 && navigate('/closet')}
          >
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm mb-1">Imported to App</p>
                  <p className="text-3xl font-bold text-white">{formatNumber(stats.importedItems)}</p>
                  {stats.importedItems > 0 && (
                    <p className="text-xs text-green-400 mt-2 flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      Click to view
                    </p>
                  )}
                </div>
                <Download className="h-12 w-12 text-blue-400 opacity-50" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card className="bg-gray-800/50 border-gray-700 mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-pink-400" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* OpenClaw Sync */}
              <div className="flex items-start gap-3 p-4 bg-pink-900/20 border border-pink-500/30 rounded-lg">
                <Sparkles className="h-5 w-5 text-pink-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-pink-300 font-medium mb-1">Sync with OpenClaw Bot</p>
                  <p className="text-gray-400 text-sm mb-3">
                    OpenClaw opens your browser and extracts listings from your Poshmark closet.
                    Make sure OpenClaw is running — see{' '}
                    <code className="text-pink-400 text-xs">OPENCLAW_SETUP.md</code>.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={savedUsername || 'your-poshmark-username'}
                      value={usernameInput}
                      onChange={e => setUsernameInput(e.target.value)}
                      className="flex-1 px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-gray-200 text-sm placeholder-gray-500 focus:outline-none focus:border-pink-500"
                    />
                    <Button
                      onClick={handleSync}
                      disabled={isSyncing}
                      className="flex items-center gap-2 bg-pink-600 hover:bg-pink-700 whitespace-nowrap"
                    >
                      <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
                      {isSyncing ? 'Syncing…' : 'Sync Now'}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Import selected */}
              {poshmarkListings.length > 0 && (
                <div className="flex items-center justify-between p-4 bg-gray-700/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-pink-500/20 rounded-lg flex items-center justify-center">
                      <Download className="h-5 w-5 text-pink-400" />
                    </div>
                    <div>
                      <p className="text-white font-medium">Import Poshmark Listings</p>
                      <p className="text-gray-400 text-sm">
                        {selectedIds.size > 0
                          ? `${selectedIds.size} selected`
                          : `${poshmarkListings.length} listings available`}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={toggleSelectAll}>
                      {selectedIds.size === poshmarkListings.length ? 'Deselect All' : 'Select All'}
                    </Button>
                    <Button
                      onClick={handleImportSelected}
                      disabled={isImporting || selectedIds.size === 0}
                      className="flex items-center gap-2"
                    >
                      <Package className="h-4 w-4" />
                      {isImporting ? 'Importing…' : 'Import Selected'}
                    </Button>
                  </div>
                </div>
              )}

              {/* View on Poshmark */}
              {savedUsername && (
                <div className="flex items-center justify-between p-4 bg-gray-700/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                      <ExternalLink className="h-5 w-5 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-white font-medium">View on Poshmark</p>
                      <p className="text-gray-400 text-sm">Open your Poshmark closet in a new tab</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => window.open(`https://poshmark.com/closet/${savedUsername}`, '_blank')}
                    className="flex items-center gap-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Open Closet
                  </Button>
                </div>
              )}

              {stats.importedItems > 0 && (
                <div className="flex items-center justify-between p-4 bg-green-900/20 border border-green-500/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-green-400" />
                    <p className="text-white font-medium">✨ {stats.importedItems} items in your inventory</p>
                  </div>
                  <Button
                    onClick={() => navigate('/closet')}
                    className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
                  >
                    <Eye className="h-4 w-4" />
                    View Inventory
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              )}

              {lastSync && (
                <div className="flex items-center gap-2 text-gray-400 text-sm pt-2">
                  <Clock className="h-4 w-4" />
                  Last synced {formatRelativeTime(lastSync)}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Listings Preview */}
        {poshmarkListings.length > 0 && (
          <Card className="bg-gray-800/50 border-gray-700">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <ShoppingBag className="h-5 w-5 text-pink-400" />
                  Poshmark Listings ({poshmarkListings.length})
                </span>
                {selectedIds.size > 0 && (
                  <span className="text-pink-400 text-sm font-normal">{selectedIds.size} selected</span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {poshmarkListings.slice(0, 9).map(listing => (
                  <motion.div
                    key={listing.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() =>
                      setSelectedIds(prev => {
                        const next = new Set(prev);
                        if (next.has(listing.id)) next.delete(listing.id);
                        else next.add(listing.id);
                        return next;
                      })
                    }
                    className={`bg-gray-700/30 rounded-lg p-4 cursor-pointer transition-all ${
                      selectedIds.has(listing.id)
                        ? 'ring-2 ring-pink-500 bg-pink-900/20'
                        : 'hover:bg-gray-700/50'
                    }`}
                  >
                    {listing.imageUrl ? (
                      <img
                        src={listing.imageUrl}
                        alt={listing.title}
                        className="w-full h-48 object-cover rounded-lg mb-3"
                      />
                    ) : (
                      <div className="w-full h-48 bg-gray-600 rounded-lg mb-3 flex items-center justify-center">
                        <span className="text-gray-400">No image</span>
                      </div>
                    )}
                    <h3 className="text-white font-medium mb-2 line-clamp-2">{listing.title}</h3>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-green-400 font-semibold">
                        ${listing.price.toFixed(2)}
                        {listing.originalPrice && listing.originalPrice !== listing.price && (
                          <span className="text-gray-500 line-through ml-2 text-xs">
                            ${listing.originalPrice.toFixed(2)}
                          </span>
                        )}
                      </span>
                      {listing.sold && (
                        <span className="text-red-400 text-xs font-medium">SOLD</span>
                      )}
                    </div>
                    {listing.size && (
                      <p className="text-gray-400 text-xs mt-1">Size: {listing.size}</p>
                    )}
                  </motion.div>
                ))}
              </div>
              {poshmarkListings.length > 9 && (
                <p className="text-gray-400 text-sm text-center mt-4">
                  And {poshmarkListings.length - 9} more listings…
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {!poshmarkListings.length && (
          <Card className="bg-gray-800/50 border-gray-700">
            <CardContent className="p-12 text-center">
              <AlertCircle className="h-12 w-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400 text-lg mb-2">No listings synced yet</p>
              <p className="text-gray-500 text-sm">Enter your Poshmark username above and click Sync Now.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
