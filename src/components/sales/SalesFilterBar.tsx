import React from 'react';
import { Search, Filter } from 'lucide-react';
import type { SaleFilters, MarketplaceType } from '../../types/sale';

interface SalesFilterBarProps {
  filters: SaleFilters;
  onFilterChange: (filters: Partial<SaleFilters>) => void;
}

export const SalesFilterBar: React.FC<SalesFilterBarProps> = ({ filters, onFilterChange }) => {
  const dateRangeOptions: { value: '7d' | '30d' | '90d' | 'all'; label: string }[] = [
    { value: '7d', label: 'Last 7 days' },
    { value: '30d', label: 'Last 30 days' },
    { value: '90d', label: 'Last 90 days' },
    { value: 'all', label: 'All time' },
  ];

  const marketplaceOptions: { value: 'all' | MarketplaceType; label: string }[] = [
    { value: 'all', label: 'All Marketplaces' },
    { value: 'ebay', label: 'eBay' },
    { value: 'poshmark', label: 'Poshmark' },
    { value: 'depop', label: 'Depop' },
  ];

  return (
    <div className="p-4 bg-gray-800/30 rounded-lg border border-gray-700/50 space-y-3">
      <div className="flex items-center gap-2 text-gray-300 mb-2">
        <Filter className="h-4 w-4" />
        <span className="text-sm font-medium">Filters</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Date Range Filter */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">Date Range</label>
          <select
            value={filters.dateRange}
            onChange={(e) => onFilterChange({ dateRange: e.target.value as any })}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500"
          >
            {dateRangeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Marketplace Filter */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">Marketplace</label>
          <select
            value={filters.marketplace}
            onChange={(e) => onFilterChange({ marketplace: e.target.value as any })}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500"
          >
            {marketplaceOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Search Filter */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search items..."
              value={filters.searchQuery}
              onChange={(e) => onFilterChange({ searchQuery: e.target.value })}
              className="w-full pl-10 pr-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-400 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
