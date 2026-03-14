import { database } from '../../lib/database/client';
import { generateBarcode } from '../barcodes';

export interface DepopListing {
  id: string;
  slug?: string;
  title?: string; // Optional - API v3 often doesn't include this
  description?: string;

  // API v3 pricing structure
  pricing?: {
    original_price?: {
      amount?: number;
      currency?: string;
    };
    discounted_price?: {
      amount?: number;
      currency?: string;
    };
    national_shipping_cost?: {
      amount?: number;
      currency?: string;
    };
  };

  // Legacy price formats (for backwards compatibility)
  price?: number | {
    price_amount?: number; // cents
    national_price_currency?: string;
    priceAmount?: string | number;
  };

  // API v3 image structure - pictures array with numbered size keys
  pictures?: Array<{
    [size: string]: string; // e.g., "640": "https://...", "960": "https://..."
  }>;

  // API v3 preview structure
  preview?: {
    [size: string]: string;
  };

  // Legacy formats
  image?: string;
  images?: string[];

  url?: string;
  sold?: boolean;
  status?: string; // "ONSALE", "SOLD", etc.
  brand?: string | { name?: string };
  brand_id?: number;
  size?: string;
  sizes?: string[];
  condition?: string;
  category?: string;
  category_id?: number;
  categories?: Array<{ name?: string }>;
  colour?: string;
  color?: string;
  material?: string;
  style?: string | string[];
  measurements?: Record<string, string>;
  sellers?: Array<{ username?: string; firstName?: string; lastName?: string }>;
}

export interface DepopImportResult {
  imported: number;
  skipped: number;
  errors: Array<{ itemId: string; error: string }>;
}

/**
 * Import selected Depop listings to Firestore Item collection
 * Creates new Item documents directly in Firestore with all Depop data
 */
export async function importDepopItems(
  listings: DepopListing[],
  userId: string
): Promise<DepopImportResult> {
  const imported: string[] = [];
  const skipped: string[] = [];
  const errors: Array<{ itemId: string; error: string }> = [];

  console.log('[importDepopItems] Starting import of', listings.length, 'listings for user', userId);

  for (const listing of listings) {
    try {
      // Skip listings with missing critical data
      if (!listing.id) {
        console.warn('[importDepopItems] Skipping listing with no ID');
        continue;
      }
      if (!listing.description && !listing.title) {
        console.warn('[importDepopItems] Skipping listing with no description:', listing.id);
        errors.push({ itemId: listing.id, error: 'Missing description' });
        continue;
      }

      console.log('[importDepopItems] Processing listing:', listing.id, listing.title || listing.description?.substring(0, 50) || 'No description');

      // Check if item already exists by depopListingId
      const existingResult = await new Promise<{ data: any[]; error: any }>((resolve) => {
        database
          .from('Item')
          .select('*')
          .eq('user_uuid', userId)
          .eq('depopListingId', listing.id)
          .limit(1)
          .then(resolve);
      });

      if (existingResult.error) {
        console.error('[importDepopItems] Error checking existing:', existingResult.error);
      }

      if (existingResult.data && existingResult.data.length > 0) {
        console.log('[importDepopItems] Skipping existing item:', listing.id);
        skipped.push(listing.id);
        continue;
      }

      // Generate barcode for the new item
      console.log('[importDepopItems] Generating barcode...');
      const barcode = await generateBarcode(userId, database);
      console.log('[importDepopItems] Generated barcode:', barcode);

      // Helper function to remove undefined values (Firestore rejects undefined)
      const removeUndefined = (obj: any) => {
        return Object.fromEntries(
          Object.entries(obj).filter(([_, value]) => value !== undefined)
        );
      };

      // Keyword detection for gym auto-assignment
      const detectGymFromTitle = (title: string | undefined): string[] => {
        if (!title) return ['T-shirts']; // Default if no title
        const titleLower = title.toLowerCase();
        const tags: string[] = [];

        if (titleLower.includes('hoodie') || titleLower.includes('sweatshirt')) {
          tags.push('Hoodie');
        } else if (titleLower.includes('pullover') || titleLower.includes('jacket')) {
          tags.push('Pullover/Jackets');
        } else if (titleLower.includes('t-shirt') || titleLower.includes('tee') || titleLower.includes('shirt')) {
          tags.push('T-shirts');
        }

        return tags.length > 0 ? tags : ['T-shirts']; // Default to T-shirts gym
      };

      // Extract data from nested structures
      const extractPrice = (listing: DepopListing): number => {
        const listing_any = listing as any;

        // Try API v3 pricing structure first
        if (listing.pricing) {
          // Prefer discounted_price if available, otherwise original_price
          const priceObj = listing.pricing.discounted_price || listing.pricing.original_price;
          if (priceObj?.amount) {
            // Amount is in cents, convert to dollars
            return priceObj.amount / 100;
          }
        }

        // Try price.priceAmount (string or number in cents)
        if (listing_any.price?.priceAmount) {
          const amount = typeof listing_any.price.priceAmount === 'string'
            ? parseFloat(listing_any.price.priceAmount)
            : listing_any.price.priceAmount;
          if (!isNaN(amount)) return amount / 100;
        }

        // Try price.price_amount (cents)
        if (listing_any.price?.price_amount) {
          return listing_any.price.price_amount / 100;
        }

        // Try priceAmount at root level (cents)
        if (listing_any.priceAmount) {
          const amount = typeof listing_any.priceAmount === 'string'
            ? parseFloat(listing_any.priceAmount)
            : listing_any.priceAmount;
          if (!isNaN(amount)) return amount / 100;
        }

        // Try price as plain number (already in dollars)
        if (typeof listing_any.price === 'number' && listing_any.price > 0) {
          return listing_any.price;
        }

        // Fallback: try national_price_currency
        if (listing_any.price?.national_price_currency) {
          const amount = parseFloat(listing_any.price.national_price_currency);
          return isNaN(amount) ? 0 : amount;
        }

        console.warn('[importDepopItems] No price found for listing:', listing.id);
        return 0;
      };

      const extractImages = (listing: DepopListing): string[] => {
        // Try legacy images array first
        if (listing.images && listing.images.length > 0) return listing.images;

        // Try API v3 pictures array with numbered size keys
        if (listing.pictures && listing.pictures.length > 0) {
          return listing.pictures
            .map(p => {
              // Try different image sizes: 960 (high quality), 640 (medium), 480, 320
              // Pictures are objects like { "150": "url", "640": "url", "960": "url" }
              return p['960'] || p['640'] || p['480'] || p['320'] || p['210'] || p['150'];
            })
            .filter(Boolean) as string[];
        }

        // Try preview object
        if (listing.preview && typeof listing.preview === 'object') {
          const previewUrl = listing.preview['960'] || listing.preview['640'] || listing.preview['480'];
          if (previewUrl) return [previewUrl];
        }

        // Fallback to single image
        if (listing.image) return [listing.image];
        return [];
      };

      const extractBrand = (brand: any): string => {
        if (typeof brand === 'string') return brand;
        if (brand?.name) return brand.name;
        return 'Unknown';
      };

      const extractCategory = (listing: DepopListing): string => {
        if (listing.category) return listing.category;
        if (listing.categories && listing.categories.length > 0) {
          return listing.categories[0].name || 'Clothing';
        }
        return 'Clothing';
      };

      const extractColor = (listing: DepopListing): string => {
        return listing.colour || listing.color || '';
      };

      const extractStyle = (style: any): string => {
        if (typeof style === 'string') return style;
        if (Array.isArray(style)) return style.join(', ');
        return '';
      };

      const priceValue = extractPrice(listing);
      const imageUrls = extractImages(listing);
      const brandName = extractBrand(listing.brand);
      const categoryName = extractCategory(listing);
      const colorValue = extractColor(listing);
      const styleValue = extractStyle(listing.style);
      const sizeValue = listing.sizes?.[0] || listing.size || '';
      const soldStatus = listing.sold || listing.status === 'SOLD';

      // Build full Depop URL if we have slug
      const depopUrl = listing.url || (listing.slug ? `https://www.depop.com/products/${listing.slug}` : undefined);

      // Create item data for Depop listing with ALL available fields
      // Use description as title since API v3 doesn't include title field
      const titleText = listing.title || listing.description || `Depop Item ${listing.id}`;
      const descriptionText = listing.description || listing.title || 'Imported from Depop';

      const itemData = {
        user_uuid: userId,
        sku: listing.id,
        title: titleText,
        description: descriptionText,
        imageUrls: imageUrls,
        manualPriceCents: Math.round(priceValue * 100),
        purchasePriceCents: 0,
        status: soldStatus ? 'Sold' : 'Active',

        // Depop-specific fields
        depopListingId: listing.id,
        depopId: listing.id,
        depopSlug: listing.slug,
        depopUrl: depopUrl,

        // Gym assignment via keyword detection (use description since no title)
        normalizedTags: detectGymFromTitle(titleText),

        // Standard fields with full data extraction
        barcode: barcode,
        category: categoryName,
        marketplace: 'depop',
        listingPlatforms: 'Depop',
        brand: brandName,
        size: sizeValue,
        condition: listing.condition || '',
        color: colorValue,
        style: styleValue,
        measurements: listing.measurements ? JSON.stringify(listing.measurements) : undefined,
        notes: 'Imported from Depop',
        purchaseDate: new Date().toISOString(),
        soldDate: soldStatus ? new Date().toISOString() : null,
        soldPriceCents: soldStatus ? Math.round(priceValue * 100) : null,
      };

      console.log('[importDepopItems] Inserting item to Firestore...');

      // Remove undefined values before inserting (Firestore rejects undefined)
      const cleanedItemData = removeUndefined(itemData);

      // Insert item using proper promise pattern
      const insertResult = await new Promise<{ data: any; error: any }>((resolve) => {
        database
          .from('Item')
          .insert([cleanedItemData])
          .select()
          .then(resolve);
      });

      if (insertResult.error) {
        console.error('[importDepopItems] Insert error:', insertResult.error);
        throw insertResult.error;
      }

      console.log('[importDepopItems] Successfully imported:', listing.id, 'Result:', insertResult.data);
      imported.push(listing.id);
    } catch (error) {
      console.error(`[importDepopItems] Failed to import listing ${listing.id}:`, error);
      errors.push({
        itemId: listing.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  console.log('[importDepopItems] Import complete:', {
    imported: imported.length,
    skipped: skipped.length,
    errors: errors.length
  });

  return { imported: imported.length, skipped: skipped.length, errors };
}
