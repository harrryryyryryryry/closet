/**
 * Depop Integration Page
 * Manage Depop listings import and sync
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
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { app } from '../lib/firebase/client';
import { DepopListing } from '../services/depop/import';
import { DepopImportModal } from '../components/depop/DepopImportModal';
import { syncMarketplace } from '../services/openclawService';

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

export function DepopIntegrationPage() {
  const { user } = useAuthStore();
  const { items, initializeStore } = useItemStore();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [depopListings, setDepopListings] = useState<DepopListing[]>([]);
  const [depopUsername, setDepopUsername] = useState<string | null>(null);
  const [openClawUsername, setOpenClawUsername] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [stats, setStats] = useState({
    totalListings: 0,
    importedItems: 0,
    activeListings: 0,
  });

  // Check for Depop data in Firestore
  useEffect(() => {
    checkDepopSync();
  }, [user]);

  const checkDepopSync = async () => {
    if (!user) return;

    try {
      // Try authenticated location first: users/{userId}/marketplaceData/sync
      const syncRef = doc(db, 'users', user.id, 'marketplaceData', 'sync');
      const syncSnapshot = await getDoc(syncRef);

      let syncData = null;

      if (syncSnapshot.exists()) {
        syncData = syncSnapshot.data();
        console.log('[Depop] Found authenticated sync data');
      } else {
        // Try fallback public location: marketplaceData/{username}
        const publicSnapshot = await getDocs(collection(db, 'marketplaceData'));

        if (!publicSnapshot.empty) {
          // Use the first document (should only be one per user)
          syncData = publicSnapshot.docs[0].data();
          console.log('[Depop] Found public sync data');
        }
      }

      if (syncData) {
        console.log('[Depop] Sync data:', {
          username: syncData.userInfo?.username || syncData.username,
          listingsCount: syncData.listings?.length,
          lastSync: syncData.lastSync || syncData.syncedAt,
          firstListing: syncData.listings?.[0]
        });

        setLastSync(syncData.lastSync?.toDate?.()?.toISOString() || syncData.syncedAt?.toDate?.()?.toISOString() || null);
        setDepopUsername(syncData.userInfo?.username || syncData.username || null);

        if (syncData.listings && syncData.listings.length > 0) {
          console.log('[Depop] Setting listings:', syncData.listings.length, 'First listing:', syncData.listings[0]);
          console.log('[Depop] Price structure:', JSON.stringify(syncData.listings[0].price, null, 2));
          console.log('[Depop] Image structure:', {
            pictures: syncData.listings[0].pictures,
            images: syncData.listings[0].images,
            preview: syncData.listings[0].preview
          });
          setDepopListings(syncData.listings);
          setStats({
            totalListings: syncData.listings.length,
            importedItems: items.filter((item: any) => item.depopId || item.depopListingId).length,
            activeListings: syncData.listings.filter((l: any) => !l.sold).length,
          });
        } else {
          console.log('[Depop] No listings in sync data or empty array');
        }
      } else {
        console.log('[Depop] No sync data found in either location');
      }
    } catch (error) {
      console.error('Failed to check Depop sync:', error);
    }
  };

  const handleRefreshSync = async () => {
    setIsLoading(true);
    try {
      await checkDepopSync();
      toast.success('Refreshed Depop data');
    } catch (error) {
      toast.error('Failed to refresh data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenClawSync = async () => {
    const username = openClawUsername.trim() || depopUsername || '';
    if (!username) {
      toast.error('Enter your Depop username first');
      return;
    }
    setIsSyncing(true);
    try {
      const result = await syncMarketplace('depop', username);
      toast.success(`Synced ${result.count} listings from @${username}`);
      await checkDepopSync();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      toast.error(msg);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 p-8">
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
                🛍️
              </motion.span>
              Depop Integration
            </h1>
            <p className="text-gray-400">
              Import and manage your Depop listings
            </p>
          </div>

          <div className="flex items-center gap-4">
            {depopUsername && (
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex items-center gap-2 px-4 py-2 bg-purple-900/30 border border-purple-500/30 rounded-lg"
              >
                <CheckCircle className="h-5 w-5 text-purple-400" />
                <span className="text-purple-400 font-medium">
                  Synced as @{depopUsername}
                </span>
              </motion.div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefreshSync}
              disabled={isLoading}
              className="flex items-center gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="bg-gray-800/50 border-gray-700">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm mb-1">Total Listings</p>
                  <p className="text-3xl font-bold text-white">
                    {formatNumber(stats.totalListings)}
                  </p>
                </div>
                <ShoppingBag className="h-12 w-12 text-purple-400 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800/50 border-gray-700">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm mb-1">Active Listings</p>
                  <p className="text-3xl font-bold text-white">
                    {formatNumber(stats.activeListings)}
                  </p>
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
                  <p className="text-3xl font-bold text-white">
                    {formatNumber(stats.importedItems)}
                  </p>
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

        {/* Main Content */}
        <Card className="bg-gray-800/50 border-gray-700 mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-400" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* OpenClaw Sync — always visible */}
              <div className="flex items-start gap-3 p-4 bg-purple-900/20 border border-purple-500/30 rounded-lg">
                <Sparkles className="h-5 w-5 text-purple-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-purple-300 font-medium mb-1">Sync with OpenClaw Bot</p>
                  <p className="text-gray-400 text-sm mb-3">
                    OpenClaw opens your real browser, logs into Depop as you, and extracts your listings.
                    Make sure OpenClaw is running first — see{' '}
                    <code className="text-purple-400 text-xs">OPENCLAW_SETUP.md</code>.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={depopUsername || 'your-depop-username'}
                      value={openClawUsername}
                      onChange={e => setOpenClawUsername(e.target.value)}
                      className="flex-1 px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-gray-200 text-sm placeholder-gray-500 focus:outline-none focus:border-purple-500"
                    />
                    <Button
                      onClick={handleOpenClawSync}
                      disabled={isSyncing}
                      className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 whitespace-nowrap"
                    >
                      <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
                      {isSyncing ? 'Syncing…' : 'Sync Now'}
                    </Button>
                  </div>
                </div>
              </div>

              {!depopUsername ? (
                <div className="flex items-start gap-3 p-4 bg-blue-900/10 border border-blue-500/20 rounded-lg">
                  <AlertCircle className="h-5 w-5 text-blue-400 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-blue-400 font-medium mb-1">No listings synced yet</p>
                    <p className="text-gray-400 text-sm">
                      Enter your Depop username above and click "Sync Now" to import your listings.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {stats.importedItems > 0 && (
                    <div className="flex items-center justify-between p-4 bg-green-900/20 border border-green-500/30 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-green-500/20 rounded-lg flex items-center justify-center">
                          <CheckCircle className="h-5 w-5 text-green-400" />
                        </div>
                        <div>
                          <p className="text-white font-medium">✨ {stats.importedItems} Items Imported!</p>
                          <p className="text-gray-400 text-sm">
                            View your Depop items in your Pokemon Collection
                          </p>
                        </div>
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

                  <div className="flex items-center justify-between p-4 bg-gray-700/30 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-purple-500/20 rounded-lg flex items-center justify-center">
                        <Download className="h-5 w-5 text-purple-400" />
                      </div>
                      <div>
                        <p className="text-white font-medium">Import Depop Listings</p>
                        <p className="text-gray-400 text-sm">
                          {stats.importedItems > 0
                            ? `${stats.totalListings - stats.importedItems} more available to import`
                            : `Import ${stats.totalListings} listings from your Depop shop`}
                        </p>
                      </div>
                    </div>
                    <Button
                      onClick={() => setShowImportModal(true)}
                      disabled={isLoading || stats.totalListings === 0}
                      className="flex items-center gap-2"
                    >
                      <Package className="h-4 w-4" />
                      Manage Imports
                    </Button>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-gray-700/30 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                        <ExternalLink className="h-5 w-5 text-blue-400" />
                      </div>
                      <div>
                        <p className="text-white font-medium">View on Depop</p>
                        <p className="text-gray-400 text-sm">
                          Open your Depop shop in a new tab
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      onClick={() => window.open(`https://www.depop.com/${depopUsername}`, '_blank')}
                      className="flex items-center gap-2"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Open Shop
                    </Button>
                  </div>

                  {lastSync && (
                    <div className="flex items-center gap-2 text-gray-400 text-sm pt-2">
                      <Clock className="h-4 w-4" />
                      Last synced {formatRelativeTime(lastSync)}
                    </div>
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Listings Preview */}
        {depopListings.length > 0 && (
          <Card className="bg-gray-800/50 border-gray-700">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <ShoppingBag className="h-5 w-5 text-purple-400" />
                  Depop Listings ({depopListings.length})
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {depopListings.slice(0, 6).map((listing) => (
                  <motion.div
                    key={listing.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-gray-700/30 rounded-lg p-4 hover:bg-gray-700/50 transition-colors"
                  >
                    {(() => {
                      // Try multiple image sources: preview, pictures array (API v3 with numbered keys), or images array
                      const preview = listing.preview;
                      const firstPicture = listing.pictures?.[0];

                      const imageUrl = (typeof preview === 'object' ? (preview as any)['640'] || (preview as any)['960'] : preview)
                        || (firstPicture ? (firstPicture as any)['640'] || (firstPicture as any)['960'] || (firstPicture as any)['480'] : undefined)
                        || (listing.images && listing.images[0]);

                      return imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={listing.title}
                          className="w-full h-48 object-cover rounded-lg mb-3"
                          onError={(e) => {
                            console.error('[Depop] Image load failed:', imageUrl);
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-48 bg-gray-600 rounded-lg mb-3 flex items-center justify-center">
                          <span className="text-gray-400">No image</span>
                        </div>
                      );
                    })()}
                    <h3 className="text-white font-medium mb-2 line-clamp-2">
                      {listing.title || listing.description || 'Depop Item'}
                    </h3>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-green-400 font-semibold">
                        {(() => {
                          // Try all possible price formats from Depop API
                          const listing_any = listing as any;

                          // 1. Try pricing.discounted_price or pricing.original_price (API v3)
                          if (listing_any.pricing) {
                            const priceObj = listing_any.pricing.discounted_price || listing_any.pricing.original_price;
                            if (priceObj?.amount) {
                              return `$${(priceObj.amount / 100).toFixed(2)}`;
                            }
                          }

                          // 2. Try price.priceAmount (string or number in cents)
                          if (listing_any.price?.priceAmount) {
                            const amount = typeof listing_any.price.priceAmount === 'string'
                              ? parseFloat(listing_any.price.priceAmount)
                              : listing_any.price.priceAmount;
                            if (!isNaN(amount)) return `$${(amount / 100).toFixed(2)}`;
                          }

                          // 3. Try price.price_amount (cents)
                          if (listing_any.price?.price_amount) {
                            return `$${(listing_any.price.price_amount / 100).toFixed(2)}`;
                          }

                          // 4. Try priceAmount at root level (cents)
                          if (listing_any.priceAmount) {
                            const amount = typeof listing_any.priceAmount === 'string'
                              ? parseFloat(listing_any.priceAmount)
                              : listing_any.priceAmount;
                            if (!isNaN(amount)) return `$${(amount / 100).toFixed(2)}`;
                          }

                          // 5. Try price as plain number (already in dollars)
                          if (typeof listing_any.price === 'number' && listing_any.price > 0) {
                            return `$${listing_any.price.toFixed(2)}`;
                          }

                          console.log('No price found for listing:', listing_any.id, 'Available keys:', Object.keys(listing_any));
                          return '$0.00';
                        })()}
                      </span>
                      {(listing.sold || listing.status === 'SOLD') && (
                        <span className="text-red-400 text-xs font-medium">SOLD</span>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
              {depopListings.length > 6 && (
                <p className="text-gray-400 text-sm text-center mt-4">
                  And {depopListings.length - 6} more listings...
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Import Modal */}
        <DepopImportModal
          open={showImportModal}
          onClose={() => {
            setShowImportModal(false);
            // Refresh data after modal closes to update counts
            checkDepopSync();
            initializeStore();
          }}
        />
      </div>
    </div>
  );
}
