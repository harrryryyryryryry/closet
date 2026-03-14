/**
 * Activity History Page
 * Displays comprehensive activity logs with filtering and search
 */

import { useEffect, useState } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getFirestore
} from 'firebase/firestore';
import { app } from '../lib/firebase/client';
import { useAuthStore } from '../store/useAuthStore';
import { ActivityLog, ActivityType } from '../services/activityLog';
import { Card, CardContent } from '../components/ui/Card';
import {
  Package,
  Tag,
  CheckCircle,
  Printer,
  Plus,
  Edit,
  Trash2,
  Download,
  ExternalLink,
  Filter,
  Calendar,
  ClipboardCheck,
  TrendingUp,
  TrendingDown,
  Camera,
  DollarSign
} from 'lucide-react';
import { toast } from 'sonner';

const db = getFirestore(app);

const ACTIVITY_ICONS: Record<ActivityType, any> = {
  QR_PRINT: Printer,
  PRICE_MARKDOWN: Tag,
  MARK_SOLD: CheckCircle,
  SALE_CREATED: DollarSign,
  ITEM_CREATED: Plus,
  ITEM_UPDATED: Edit,
  ITEM_DELETED: Trash2,
  EBAY_IMPORT: Download,
  ITEM_CLONED: Package,
  OFFER_SENT: ExternalLink,
  CHECK_IN: ClipboardCheck,
  PRICE_INCREASE: TrendingUp,
  PRICE_DECREASE: TrendingDown,
  SCAN: Camera,
};

const ACTIVITY_COLORS: Record<ActivityType, string> = {
  QR_PRINT: 'text-blue-400 bg-blue-900/30 border-blue-500/30',
  PRICE_MARKDOWN: 'text-orange-400 bg-orange-900/30 border-orange-500/30',
  MARK_SOLD: 'text-green-400 bg-green-900/30 border-green-500/30',
  SALE_CREATED: 'text-green-400 bg-green-900/30 border-green-500/30',
  ITEM_CREATED: 'text-purple-400 bg-purple-900/30 border-purple-500/30',
  ITEM_UPDATED: 'text-yellow-400 bg-yellow-900/30 border-yellow-500/30',
  ITEM_DELETED: 'text-red-400 bg-red-900/30 border-red-500/30',
  EBAY_IMPORT: 'text-cyan-400 bg-cyan-900/30 border-cyan-500/30',
  ITEM_CLONED: 'text-indigo-400 bg-indigo-900/30 border-indigo-500/30',
  OFFER_SENT: 'text-pink-400 bg-pink-900/30 border-pink-500/30',
  CHECK_IN: 'text-blue-400 bg-blue-900/30 border-blue-500/30',
  PRICE_INCREASE: 'text-green-400 bg-green-900/30 border-green-500/30',
  PRICE_DECREASE: 'text-orange-400 bg-orange-900/30 border-orange-500/30',
  SCAN: 'text-purple-400 bg-purple-900/30 border-purple-500/30',
};

export function ActivityPage() {
  const { user } = useAuthStore();
  const [activities, setActivities] = useState<(ActivityLog & { id: string })[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterType, setFilterType] = useState<ActivityType | 'ALL'>('ALL');
  const [dateRange, setDateRange] = useState<'24h' | '7d' | '30d' | 'all'>('7d');

  useEffect(() => {
    if (!user) return;

    loadActivities();
  }, [user, filterType, dateRange]);

  const loadActivities = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      let q = query(
        collection(db, 'ActivityLog'),
        where('userId', '==', user.id),
        orderBy('timestamp', 'desc'),
        limit(100)
      );

      const snapshot = await getDocs(q);
      const logs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate() || new Date()
      })) as (ActivityLog & { id: string })[];

      // Client-side filtering
      let filtered = logs;

      // Filter by type
      if (filterType !== 'ALL') {
        filtered = filtered.filter(log => log.activityType === filterType);
      }

      // Filter by date range
      const cutoff = new Date();
      switch (dateRange) {
        case '24h':
          cutoff.setHours(cutoff.getHours() - 24);
          break;
        case '7d':
          cutoff.setDate(cutoff.getDate() - 7);
          break;
        case '30d':
          cutoff.setDate(cutoff.getDate() - 30);
          break;
        default:
          cutoff.setFullYear(2000); // All time
      }
      filtered = filtered.filter(log => new Date(log.timestamp) >= cutoff);

      setActivities(filtered);
    } catch (error: any) {
      console.error('Failed to load activities:', error);
      toast.error('Failed to load activity history');
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimestamp = (date: Date) => {
    const diff = new Date().getTime() - new Date(date).getTime();
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (seconds < 60) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: new Date(date).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
    });
  };

  const formatPrice = (cents: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(cents / 100);
  };

  const renderActivityDetails = (activity: ActivityLog) => {
    switch (activity.activityType) {
      case 'QR_PRINT':
        return (
          <div className="space-y-2">
            <p className="text-gray-300">
              Printed <span className="font-semibold text-white">{activity.itemCount}</span> QR code
              {activity.itemCount !== 1 ? 's' : ''} on{' '}
              <span className="font-semibold text-white">{activity.labelSize}</span> labels
            </p>
            {activity.itemLinks && activity.itemLinks.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {activity.itemLinks.slice(0, 3).map((link, idx) => (
                  <a
                    key={idx}
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
                  >
                    View item <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
                {activity.itemLinks.length > 3 && (
                  <span className="text-xs text-gray-500">
                    +{activity.itemLinks.length - 3} more
                  </span>
                )}
              </div>
            )}
          </div>
        );

      case 'PRICE_MARKDOWN':
        return (
          <div className="space-y-2">
            <p className="text-gray-300">
              Reduced price of{' '}
              <a
                href={activity.itemLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-400 hover:text-blue-300"
              >
                {activity.itemName}
              </a>{' '}
              by <span className="font-semibold text-orange-400">{activity.discountPercent}%</span>
            </p>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-gray-400 line-through">{formatPrice(activity.oldPrice)}</span>
              <span className="text-green-400 font-semibold">{formatPrice(activity.newPrice)}</span>
            </div>
          </div>
        );

      case 'MARK_SOLD':
        return (
          <div className="space-y-2">
            <p className="text-gray-300">
              Marked{' '}
              <a
                href={activity.itemLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-400 hover:text-blue-300"
              >
                {activity.itemName}
              </a>{' '}
              as SOLD for <span className="font-semibold text-green-400">{formatPrice(activity.finalPrice)}</span>
            </p>
            {activity.ebayUrl && (
              <a
                href={activity.ebayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
              >
                View eBay listing <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        );

      case 'ITEM_CREATED':
        return (
          <p className="text-gray-300">
            Created item{' '}
            <span className="font-semibold text-white">{activity.itemName}</span>{' '}
            via <span className="text-gray-400">{activity.source}</span>
          </p>
        );

      case 'ITEM_UPDATED':
        return (
          <div className="space-y-2">
            <p className="text-gray-300">
              Updated <span className="font-semibold text-white">{activity.itemName}</span>
            </p>
            {activity.changes && activity.changes.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {activity.changes.map((change, idx) => (
                  <span
                    key={idx}
                    className="text-xs px-2 py-1 bg-gray-700 rounded text-gray-300"
                  >
                    {change}
                  </span>
                ))}
              </div>
            )}
          </div>
        );

      case 'EBAY_IMPORT':
        return (
          <p className="text-gray-300">
            Imported <span className="font-semibold text-green-400">{activity.successCount}</span> of{' '}
            <span className="font-semibold text-white">{activity.itemCount}</span> items from eBay
            {activity.failCount > 0 && (
              <span className="text-red-400"> ({activity.failCount} failed)</span>
            )}
          </p>
        );

      case 'CHECK_IN':
        return (
          <div className="space-y-2">
            <p className="text-gray-300">
              Checked in{' '}
              <a
                href={activity.itemLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-400 hover:text-blue-300"
              >
                {activity.itemName}
              </a>
              {activity.itemBarcode && (
                <span className="text-gray-400"> (Barcode: {activity.itemBarcode})</span>
              )}
            </p>
            {activity.ebayUrl && (
              <a
                href={activity.ebayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
              >
                View eBay listing <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        );

      case 'PRICE_INCREASE':
        return (
          <div className="space-y-2">
            <p className="text-gray-300">
              Increased price of{' '}
              <a
                href={activity.itemLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-400 hover:text-blue-300"
              >
                {activity.itemName}
              </a>{' '}
              by <span className="font-semibold text-green-400">+{activity.increasePercent}%</span>
            </p>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-gray-400">{formatPrice(activity.oldPrice)}</span>
              <span className="text-green-400 font-semibold">→ {formatPrice(activity.newPrice)}</span>
            </div>
          </div>
        );

      case 'PRICE_DECREASE':
        return (
          <div className="space-y-2">
            <p className="text-gray-300">
              Decreased price of{' '}
              <a
                href={activity.itemLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-400 hover:text-blue-300"
              >
                {activity.itemName}
              </a>{' '}
              by <span className="font-semibold text-orange-400">-{activity.decreasePercent}%</span>
            </p>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-gray-400 line-through">{formatPrice(activity.oldPrice)}</span>
              <span className="text-orange-400 font-semibold">{formatPrice(activity.newPrice)}</span>
            </div>
          </div>
        );

      case 'SCAN':
        return (
          <div className="space-y-2">
            <p className="text-gray-300">
              Scanned{' '}
              <a
                href={activity.itemLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-400 hover:text-blue-300"
              >
                {activity.itemName}
              </a>
              {activity.itemBarcode && (
                <span className="text-gray-400"> (Barcode: {activity.itemBarcode})</span>
              )}
              {' '}via <span className="text-purple-400 font-semibold">{activity.scanMethod}</span>
            </p>
            {activity.ebayUrl && (
              <a
                href={activity.ebayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
              >
                View eBay listing <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        );

      case 'OFFER_SENT':
        return (
          <div className="space-y-2">
            <p className="text-gray-300">
              Sent promotional offer to{' '}
              <span className="font-semibold text-blue-400">{activity.recipientCount || 0}</span>{' '}
              {(activity.recipientCount || 0) === 1 ? 'buyer' : 'buyers'}
            </p>
            {activity.itemName && (
              <p className="text-sm text-gray-400">
                Item: <span className="text-white">{activity.itemName}</span>
              </p>
            )}
            {activity.offerPrice && (
              <div className="flex items-center gap-3 text-sm">
                {activity.originalPrice && (
                  <span className="text-gray-400 line-through">{formatPrice(activity.originalPrice)}</span>
                )}
                <span className="text-green-400 font-semibold">{formatPrice(activity.offerPrice)}</span>
                {activity.discountPercent && (
                  <span className="text-orange-400">({activity.discountPercent}% off)</span>
                )}
              </div>
            )}
          </div>
        );

      default:
        return <p className="text-gray-400">Activity recorded</p>;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading activity history...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 pb-20">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-white mb-2">Activity History</h1>
          <p className="text-gray-400">Track all your closet management actions</p>
        </div>

        {/* Filters */}
        <Card className="bg-gray-800 border-gray-700 mb-6">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Activity Type Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                  <Filter className="h-4 w-4" />
                  Activity Type
                </label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as ActivityType | 'ALL')}
                  className="w-full bg-gray-700 border-gray-600 text-white rounded-lg px-3 py-2"
                  aria-label="Filter by activity type"
                >
                  <option value="ALL">All Activities</option>
                  <option value="CHECK_IN">Check-Ins</option>
                  <option value="OFFER_SENT">Offers Sent</option>
                  <option value="PRICE_INCREASE">Price Increases</option>
                  <option value="PRICE_DECREASE">Price Decreases</option>
                  <option value="QR_PRINT">QR Code Prints</option>
                  <option value="PRICE_MARKDOWN">Price Markdowns</option>
                  <option value="MARK_SOLD">Items Sold</option>
                  <option value="ITEM_CREATED">Items Created</option>
                  <option value="ITEM_UPDATED">Items Updated</option>
                  <option value="EBAY_IMPORT">eBay Imports</option>
                </select>
              </div>

              {/* Date Range Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Time Period
                </label>
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value as '24h' | '7d' | '30d' | 'all')}
                  className="w-full bg-gray-700 border-gray-600 text-white rounded-lg px-3 py-2"
                  aria-label="Filter by time period"
                >
                  <option value="24h">Last 24 Hours</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="all">All Time</option>
                </select>
              </div>
            </div>

            {/* Results Count */}
            <div className="mt-4 text-sm text-gray-400">
              Showing {activities.length} {activities.length === 1 ? 'activity' : 'activities'}
            </div>
          </CardContent>
        </Card>

        {/* Activity List */}
        {activities.length === 0 ? (
          <Card className="bg-gray-800 border-gray-700">
            <CardContent className="p-12 text-center">
              <Package className="h-16 w-16 text-gray-600 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">No activities found</h3>
              <p className="text-gray-400">
                Try adjusting your filters or perform some actions to see them here
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {activities.map((activity) => {
              const Icon = ACTIVITY_ICONS[activity.activityType];
              const colorClass = ACTIVITY_COLORS[activity.activityType];

              return (
                <Card key={activity.id} className="bg-gray-800 border-gray-700 hover:border-gray-600 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      {/* Icon */}
                      <div className={`p-3 rounded-lg border ${colorClass} flex-shrink-0`}>
                        <Icon className="h-5 w-5" />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <h3 className="font-semibold text-white">
                            {activity.activityType.replace(/_/g, ' ')}
                          </h3>
                          <span className="text-sm text-gray-400 flex-shrink-0">
                            {formatTimestamp(activity.timestamp)}
                          </span>
                        </div>
                        {renderActivityDetails(activity)}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
