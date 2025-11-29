// TypeScript types for the closet management application

export type ItemStatus = 'Active' | 'Inactive' | 'SOLD';

export type ItemTag = 'Hoodie' | 'Jersey' | 'Polo' | 'Pullover/Jackets' | 'T-shirts' | 'Bottoms';

export type MarketplaceType = 'ebay' | 'poshmark' | 'mercari' | 'depop' | 'grailed' | 'other';

export interface MarketplaceUrl {
  type: MarketplaceType;
  url: string;
  price?: number; // Optional price for this specific marketplace
}

export interface Item {
  id: string;
  name: string;
  size: string;
  status: ItemStatus;
  hangerStatus: string;
  hangerId: string;
  tags: ItemTag[];
  ebayUrl?: string; // eBay listing URL
  poshmarkUrl?: string; // Poshmark listing URL
  depopUrl?: string; // Depop listing URL
  marketplaceUrls?: MarketplaceUrl[]; // Additional marketplace links
  imageUrl?: string; // Item image from Notion or uploaded
  costPrice: number;
  sellingPrice: number;
  ebayFees: number;
  netProfit: number;
  dateField: string;
  notes: string;
  dateAdded: string;
  position?: number; // For drag-and-drop ordering
  barcode?: string; // Barcode for printing labels

  // === FULL eBay LISTING DATA ===
  // Primary eBay Identifiers
  ebayListingId?: string; // itemId - unique identifier
  ebayItemId?: string; // Alias for ebayListingId
  ebaySku?: string; // SKU from eBay

  // Complete eBay Description & Details
  ebayFullTitle?: string; // Original eBay title
  ebayFullDescription?: string; // Complete eBay description (HTML or text)
  ebayCondition?: string; // Item condition (New, Like New, Good, Fair, For Parts)
  ebayConditionID?: string; // Condition code
  ebayListingType?: string; // FixedPriceItem, Auction, etc.

  // eBay Pricing (original)
  ebayPrice?: number; // Original eBay price
  ebayCurrency?: string; // Currency code (USD, GBP, etc.)
  ebayQuantity?: number; // Available quantity

  // eBay Category & Taxonomy
  ebayCategoryID?: string; // Primary category ID
  ebayCategoryName?: string; // Primary category name
  ebaySubcategoryID?: string; // Subcategory ID if applicable
  ebaySubcategoryName?: string; // Subcategory name

  // eBay Item Specifics (structured attributes)
  ebayItemSpecifics?: Record<string, string | string[]>; // All item specifics (Brand, Size, Color, Material, etc.)

  // eBay Images
  ebayAllImages?: string[]; // ALL image URLs from eBay listing (for copy/paste relisting)
  ebayPrimaryImage?: string; // First/primary image

  // Additional eBay metadata
  ebayListingStartDate?: string; // When listing was created
  ebayListingEndDate?: string; // When listing ends/ended
  ebayFormat?: string; // Format type
  ebayPaymentMethods?: string[]; // Accepted payment methods
  ebayShippingInfo?: Record<string, any>; // Shipping details
  ebayReturnPolicy?: Record<string, any>; // Return policy details
  ebaySellerInfo?: Record<string, any>; // Seller information
}

export interface ItemFormData {
  name: string;
  size: string;
  status: ItemStatus;
  hangerStatus: string;
  hangerId: string;
  tags: ItemTag[];
  ebayUrl: string;
  costPrice: number;
  sellingPrice: number;
  ebayFees: number;
  netProfit: number;
  dateField: string;
  notes: string;
}

export interface ItemStats {
  totalItems: number;
  activeItems: number;
  inactiveItems: number;
  soldItems: number;
  totalValue: number;
  totalProfit: number;
  averageProfit: number;
}

export interface FilterOptions {
  status: ItemStatus | 'All';
  tags: ItemTag[];
  searchQuery: string;
}

export interface SortOption {
  field: keyof Item;
  direction: 'asc' | 'desc';
}
