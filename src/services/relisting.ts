import type { Item } from '../types/item';
import { generateBarcode } from './barcodes';
import { database } from '../lib/database/client';

/**
 * Create a new item from eBay listing data for relisting
 * Copies all eBay data to create a fresh listing while maintaining the original eBay source
 */
export async function createRelistingFromItem(sourceItem: Item, userId: string): Promise<Item> {
  const barcode = await generateBarcode(userId, database);

  // Create new item with all eBay data pre-populated
  const relistingItem: Item = {
    // Generate new ID - this will be assigned by the database
    id: '',

    // Title from original eBay listing
    name: sourceItem.ebayFullTitle || sourceItem.name,

    // Use primary image from eBay
    imageUrl: sourceItem.ebayPrimaryImage || sourceItem.imageUrl || '',

    // Pricing - use original eBay price as reference
    costPrice: 0,
    sellingPrice: sourceItem.ebayPrice || sourceItem.sellingPrice || 0,

    // Status - Active for relisting
    status: 'Active' as const,

    // Size from original
    size: sourceItem.size || '',

    // Hanger status
    hangerStatus: sourceItem.hangerStatus || 'On Hanger',
    hangerId: sourceItem.hangerId || '',

    // Tags - keep same category
    tags: sourceItem.tags || [],

    // eBay related fields
    ebayUrl: '',
    ebayFees: 0,
    netProfit: 0,

    // === eBay DATA (preserve for future reference) ===
    // Original listing identifiers
    ebayListingId: sourceItem.ebayListingId,
    ebayItemId: sourceItem.ebayItemId,
    ebaySku: sourceItem.ebaySku,

    // Original eBay listing info
    ebayFullTitle: sourceItem.ebayFullTitle,
    ebayFullDescription: sourceItem.ebayFullDescription,
    ebayCondition: sourceItem.ebayCondition,
    ebayConditionID: sourceItem.ebayConditionID,
    ebayListingType: sourceItem.ebayListingType,

    // Pricing & Quantity
    ebayPrice: sourceItem.ebayPrice,
    ebayCurrency: sourceItem.ebayCurrency,
    ebayQuantity: sourceItem.ebayQuantity,

    // Category
    ebayCategoryID: sourceItem.ebayCategoryID,
    ebayCategoryName: sourceItem.ebayCategoryName,

    // Item specifics (Brand, Size, Color, Material, etc.)
    ebayItemSpecifics: sourceItem.ebayItemSpecifics,

    // All images
    ebayAllImages: sourceItem.ebayAllImages,
    ebayPrimaryImage: sourceItem.ebayPrimaryImage,

    // Barcode
    barcode: barcode,

    // Notes - reference to original eBay item
    notes: `Relisted from eBay item ${sourceItem.ebayListingId}. Original: ${sourceItem.ebayFullTitle}`,

    // Dates
    dateAdded: new Date().toISOString(),
    dateField: new Date().toISOString(),
  };

  return relistingItem;
}

/**
 * Helper to format eBay data for display/copying
 */
export function formatEbayDataForRelisting(item: Item): string {
  const lines: string[] = [];

  if (item.ebayFullTitle) {
    lines.push(`Title: ${item.ebayFullTitle}`);
  }

  if (item.ebayCondition) {
    lines.push(`Condition: ${item.ebayCondition}`);
  }

  if (item.ebayPrice) {
    lines.push(`Original Price: $${item.ebayPrice.toFixed(2)}`);
  }

  if (item.ebayQuantity) {
    lines.push(`Quantity: ${item.ebayQuantity}`);
  }

  if (item.ebayCategoryName) {
    lines.push(`Category: ${item.ebayCategoryName}`);
  }

  if (item.ebayFullDescription) {
    lines.push(`\nDescription:\n${item.ebayFullDescription}`);
  }

  if (item.ebayItemSpecifics && Object.keys(item.ebayItemSpecifics).length > 0) {
    lines.push(`\nItem Specifics:`);
    Object.entries(item.ebayItemSpecifics).forEach(([key, value]) => {
      const displayValue = Array.isArray(value) ? value.join(', ') : String(value);
      lines.push(`  ${key}: ${displayValue}`);
    });
  }

  return lines.join('\n');
}
