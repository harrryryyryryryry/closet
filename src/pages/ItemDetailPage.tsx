/**
 * Item Detail Page
 * Public page accessed via QR code scan
 * Shows item details with quick actions for authenticated users
 */

import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc, getFirestore } from 'firebase/firestore';
import { app } from '../lib/firebase/client';
import { Item } from '../types/item';
import { useAuthStore } from '../store/useAuthStore';
import { useSaleStore } from '../store/useSaleStore';
import { toast } from 'sonner';
import { ExternalLink, Tag, CheckCircle, ArrowLeft, Package } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { CreateSaleModal } from '../components/CreateSaleModal';
import { logPriceMarkdown, logMarkSold } from '../services/activityLog';
import { ebayService } from '../services/ebayService';

const db = getFirestore(app);

export function ItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { createSale } = useSaleStore();
  const [item, setItem] = useState<Item | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [markdownPercent, setMarkdownPercent] = useState(10);
  const [showMarkdownModal, setShowMarkdownModal] = useState(false);
  const [showCreateSaleModal, setShowCreateSaleModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!id) return;

    const loadItem = async () => {
      setIsLoading(true);
      try {
        const itemRef = doc(db, 'Item', id);
        const itemSnap = await getDoc(itemRef);

        if (itemSnap.exists()) {
          setItem({ ...itemSnap.data(), id: itemSnap.id } as Item);
        } else {
          toast.error('Item not found');
        }
      } catch (error: any) {
        console.error('Failed to load item:', error);
        toast.error('Failed to load item');
      } finally {
        setIsLoading(false);
      }
    };

    loadItem();
  }, [id]);

  const handleMarkdown = async () => {
    if (!item || !user) {
      toast.error('Please sign in to markdown items');
      navigate('/');
      return;
    }

    setIsProcessing(true);
    try {
      const oldPrice = item.sellingPrice;
      const newPrice = Math.round(item.sellingPrice * (1 - markdownPercent / 100));
      const itemRef = doc(db, 'Item', item.id);

      // Update Firestore
      await updateDoc(itemRef, {
        sellingPrice: newPrice,
        lastModified: new Date().toISOString()
      });

      // Update eBay listing price if item has eBay listing ID
      if (item.ebayListingId) {
        try {
          await ebayService.reviseItemPrice(item.ebayListingId, newPrice);
          toast.success(`Price reduced by ${markdownPercent}% to $${(newPrice / 100).toFixed(2)} and updated on eBay!`);
        } catch (ebayError: any) {
          console.error('Failed to update eBay price:', ebayError);
          toast.warning(`Price updated locally but eBay update failed: ${ebayError.message}`);
        }
      } else {
        toast.success(`Price reduced by ${markdownPercent}% to $${(newPrice / 100).toFixed(2)}`);
      }

      // Log the markdown activity
      await logPriceMarkdown(
        user.id,
        item.id,
        item.name,
        oldPrice,
        newPrice,
        markdownPercent
      );

      setItem({ ...item, sellingPrice: newPrice });
      setShowMarkdownModal(false);
    } catch (error: any) {
      console.error('Failed to markdown item:', error);
      toast.error('Failed to markdown item');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMarkAsSold = async () => {
    if (!item || !user) {
      toast.error('Please sign in to mark items as sold');
      navigate('/');
      return;
    }

    const confirmed = window.confirm(
      `Mark "${item.name}" as SOLD?\n\n` +
      `This will:\n` +
      `• Set quantity to 0\n` +
      `• Update status to SOLD\n` +
      `• End eBay listing if active`
    );

    if (!confirmed) return;

    setIsProcessing(true);
    try {
      const itemRef = doc(db, 'Item', item.id);

      await updateDoc(itemRef, {
        ebayQuantity: 0,
        status: 'SOLD',
        lastModified: new Date().toISOString()
      });

      // Log the mark sold activity
      await logMarkSold(
        user.id,
        item.id,
        item.name,
        item.sellingPrice,
        item.ebayUrl
      );

      setItem({ ...item, ebayQuantity: 0, status: 'SOLD' });
      toast.success(`✓ Marked as SOLD: ${item.name}`);

      // Show sale creation modal
      setShowCreateSaleModal(true);
    } catch (error: any) {
      console.error('Failed to mark as sold:', error);
      toast.error('Failed to mark as sold');
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading item...</div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <Card className="bg-gray-800 border-gray-700 max-w-md w-full">
          <CardContent className="p-12 text-center">
            <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Item Not Found</h2>
            <p className="text-gray-400 mb-4">
              This item doesn't exist or has been removed.
            </p>
            <Button
              onClick={() => navigate('/closet')}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Go to Closet
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const formatPrice = (cents: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(cents / 100);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      {/* Header */}
      <div className="bg-gray-800/80 backdrop-blur-sm border-b border-gray-700 px-4 py-4 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              onClick={() => navigate('/closet')}
              variant="secondary"
              className="bg-gray-700 hover:bg-gray-600"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <h1 className="text-xl font-bold text-white">Item Details</h1>
          </div>
          {user && item?.status !== 'SOLD' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400 hidden sm:block">Quick Actions Available</span>
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-8">
        <Card className="bg-gray-800/90 backdrop-blur border-gray-700 shadow-2xl">
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Image */}
              <div>
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-auto rounded-lg border border-gray-600"
                  />
                ) : (
                  <div className="w-full aspect-square bg-gray-700 rounded-lg border border-gray-600 flex items-center justify-center">
                    <Package className="h-24 w-24 text-gray-500" />
                  </div>
                )}
              </div>

              {/* Details */}
              <div className="space-y-6">
                <div>
                  <h2 className="text-3xl font-bold text-white mb-2">{item.name}</h2>
                  {item.status && (
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                        item.status === 'SOLD'
                          ? 'bg-red-900 text-red-300'
                          : item.status === 'Active'
                          ? 'bg-green-900 text-green-300'
                          : 'bg-gray-700 text-gray-300'
                      }`}
                    >
                      {item.status}
                    </span>
                  )}
                </div>

                {/* Price */}
                <div className="bg-gradient-to-r from-green-900/30 to-emerald-900/30 rounded-lg p-4 border border-green-500/30">
                  <div className="text-sm text-gray-400 mb-1">Current Price</div>
                  <div className="text-4xl font-bold text-green-400">
                    {formatPrice(item.sellingPrice)}
                  </div>
                  {item.ebayUrl && (
                    <div className="mt-2 text-xs text-gray-400">
                      Live on eBay
                    </div>
                  )}
                </div>

                {/* Item Info */}
                <div className="grid grid-cols-2 gap-3">
                  {item.size && (
                    <div>
                      <div className="text-sm text-gray-400">Size</div>
                      <div className="text-white font-medium">{item.size}</div>
                    </div>
                  )}
                  {item.ebayBrand && (
                    <div>
                      <div className="text-sm text-gray-400">Brand</div>
                      <div className="text-white font-medium">{item.ebayBrand}</div>
                    </div>
                  )}
                  {item.ebayItemSpecifics?.Color && (
                    <div>
                      <div className="text-sm text-gray-400">Color</div>
                      <div className="text-white font-medium">{item.ebayItemSpecifics.Color}</div>
                    </div>
                  )}
                  {item.ebayQuantity !== undefined && (
                    <div>
                      <div className="text-sm text-gray-400">Quantity</div>
                      <div className="text-white font-medium">{item.ebayQuantity}</div>
                    </div>
                  )}
                  {item.barcode && (
                    <div className="col-span-2">
                      <div className="text-sm text-gray-400">Barcode</div>
                      <div className="text-white font-mono text-sm">{item.barcode}</div>
                    </div>
                  )}
                </div>

                {/* Description */}
                {item.ebayFullDescription && (
                  <div>
                    <div className="text-sm text-gray-400 mb-2">Description</div>
                    <div className="text-gray-300 text-sm leading-relaxed max-h-32 overflow-y-auto">
                      {item.ebayFullDescription}
                    </div>
                  </div>
                )}

                {/* Quick Actions - Only for authenticated users */}
                {user && item.status !== 'SOLD' && (
                  <div className="pt-4 border-t border-gray-700">
                    <div className="bg-gradient-to-r from-purple-900/30 to-blue-900/30 rounded-lg p-4 border border-purple-500/30">
                      <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>
                        Quick Actions
                      </h3>

                      <div className="grid grid-cols-1 gap-3">
                        {/* eBay Link */}
                        {item.ebayUrl && (
                          <Button
                            onClick={() => window.open(item.ebayUrl, '_blank')}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg hover:shadow-blue-500/50 transition-all"
                          >
                            <ExternalLink className="h-5 w-5 mr-2" />
                            <span className="flex-1 text-left">View on eBay</span>
                            <span className="text-xs opacity-75">→</span>
                          </Button>
                        )}

                        {/* Markdown */}
                        <Button
                          onClick={() => setShowMarkdownModal(true)}
                          className="w-full bg-orange-600 hover:bg-orange-700 text-white shadow-lg hover:shadow-orange-500/50 transition-all"
                        >
                          <Tag className="h-5 w-5 mr-2" />
                          <span className="flex-1 text-left">Markdown Price</span>
                          <span className="text-xs opacity-75">%</span>
                        </Button>

                        {/* Mark as Sold */}
                        <Button
                          onClick={handleMarkAsSold}
                          disabled={isProcessing}
                          className="w-full bg-green-600 hover:bg-green-700 text-white shadow-lg hover:shadow-green-500/50 transition-all disabled:opacity-50"
                        >
                          <CheckCircle className="h-5 w-5 mr-2" />
                          <span className="flex-1 text-left">Mark as SOLD</span>
                          <span className="text-xs opacity-75">✓</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Sign in prompt for non-authenticated users */}
                {!user && (
                  <div className="pt-4 border-t border-gray-700">
                    <p className="text-sm text-gray-400 mb-3">
                      Sign in to manage this item
                    </p>
                    <Button
                      onClick={() => navigate('/')}
                      className="w-full bg-purple-600 hover:bg-purple-700"
                    >
                      Sign In
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Markdown Modal */}
      {showMarkdownModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-gray-900 rounded-xl border border-gray-700 shadow-2xl max-w-md w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-700 bg-orange-900/20">
              <h2 className="text-xl font-bold text-white">Markdown Price</h2>
              <button
                type="button"
                onClick={() => setShowMarkdownModal(false)}
                className="text-gray-400 hover:text-white"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label htmlFor="markdown-slider" className="block text-sm font-medium text-gray-300 mb-2">
                  Markdown Percentage
                </label>
                <div className="flex items-center gap-4">
                  <input
                    id="markdown-slider"
                    type="range"
                    min="5"
                    max="50"
                    step="5"
                    value={markdownPercent}
                    onChange={(e) => setMarkdownPercent(Number(e.target.value))}
                    className="flex-1 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-orange-500"
                    aria-label="Markdown percentage slider"
                  />
                  <span className="text-2xl font-bold text-orange-400 w-16 text-right" aria-live="polite">
                    {markdownPercent}%
                  </span>
                </div>
              </div>

              <div className="bg-gray-800 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Original Price</span>
                  <span className="text-white font-semibold">
                    {formatPrice(item.sellingPrice)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Discount</span>
                  <span className="text-orange-400 font-semibold">
                    -{formatPrice(Math.round(item.sellingPrice * (markdownPercent / 100)))}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-gray-700">
                  <span className="text-white font-semibold">New Price</span>
                  <span className="text-2xl font-bold text-green-400">
                    {formatPrice(Math.round(item.sellingPrice * (1 - markdownPercent / 100)))}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-700 bg-gray-800/50">
              <Button
                onClick={() => setShowMarkdownModal(false)}
                variant="secondary"
                className="bg-gray-700 hover:bg-gray-600"
              >
                Cancel
              </Button>
              <Button
                onClick={handleMarkdown}
                disabled={isProcessing}
                className="bg-orange-600 hover:bg-orange-700"
              >
                {isProcessing ? 'Applying...' : 'Apply Markdown'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create Sale Modal */}
      {item && showCreateSaleModal && user && (
        <CreateSaleModal
          isOpen={showCreateSaleModal}
          onClose={() => setShowCreateSaleModal(false)}
          item={item}
          onSaleCreated={async (saleData) => {
            await createSale(user.id, {
              itemId: item.id,
              itemName: item.name,
              itemImageUrl: item.imageUrl,
              ...saleData,
            });
            setShowCreateSaleModal(false);
          }}
        />
      )}
    </div>
  );
}
