import { database } from '../../lib/database/client';
import { generateBarcode } from '../barcodes';

export interface PoshmarkListing {
  id: string;
  title: string;
  price: number; // dollars (float)
  originalPrice?: number;
  imageUrl?: string | null;
  listingUrl: string;
  sold?: boolean;
  size?: string | null;
}

export interface PoshmarkImportResult {
  imported: number;
  skipped: number;
  errors: Array<{ itemId: string; error: string }>;
}

/**
 * Import selected Poshmark listings into the Item collection.
 * Mirrors the importDepopItems pattern.
 */
export async function importPoshmarkItems(
  listings: PoshmarkListing[],
  userId: string
): Promise<PoshmarkImportResult> {
  const imported: string[] = [];
  const skipped: string[] = [];
  const errors: Array<{ itemId: string; error: string }> = [];

  for (const listing of listings) {
    try {
      // Check for existing item by poshmarkListingId
      const existingResult = await new Promise<{ data: any[]; error: any }>((resolve) => {
        database
          .from('Item')
          .select('*')
          .eq('user_uuid', userId)
          .eq('poshmarkListingId', listing.id)
          .limit(1)
          .then(resolve);
      });

      if (existingResult.data && existingResult.data.length > 0) {
        skipped.push(listing.id);
        continue;
      }

      const barcode = await generateBarcode(userId, database);
      const priceCents = Math.round(listing.price * 100);

      const itemData = {
        user_uuid: userId,
        title: listing.title || 'Poshmark Item',
        size: listing.size || '',
        status: listing.sold ? 'Sold' : 'Active',
        normalizedTags: [],
        barcode,
        manualPriceCents: priceCents,
        purchasePriceCents: 0,
        imageUrls: listing.imageUrl ? [listing.imageUrl] : [],
        poshmarkUrl: listing.listingUrl,
        poshmarkListingId: listing.id,
        marketplace: 'poshmark',
        notes: 'Imported from Poshmark',
        purchaseDate: new Date().toISOString(),
      };

      const insertResult = await new Promise<{ data: any; error: any }>((resolve) => {
        database
          .from('Item')
          .insert([itemData])
          .select()
          .then(resolve);
      });

      if (insertResult.error) {
        throw insertResult.error;
      }

      imported.push(listing.id);
    } catch (err) {
      errors.push({
        itemId: listing.id,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  }

  return { imported: imported.length, skipped: skipped.length, errors };
}
