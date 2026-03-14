# Find Item by SKU/ID API - Usage Guide

## Overview

The `findItemBySKU` Cloud Function allows you to search for items by SKU, barcode, or item ID and returns **all images** associated with the item. This is perfect for n8n integrations, external tools, and automation workflows.

## Endpoint

**Function:** `findItemBySKU`
**Type:** Firebase Callable Function
**Auth:** Required (Firebase Auth token)

## Parameters

```typescript
{
  // Provide ONE of the following:
  sku?: string;        // eBay SKU (ebaySku field)
  itemId?: string;     // Firestore document ID
  barcode?: string;    // Item barcode
}
```

## Response Format

### Success Response

```json
{
  "success": true,
  "found": true,
  "item": {
    "id": "abc123xyz",
    "name": "Nike Swoosh Hoodie - Large",
    "description": "Classic Nike hoodie in excellent condition...",
    "price": 45.00,
    "priceCents": 4500,

    "ebayUrl": "https://www.ebay.com/itm/...",
    "poshmarkUrl": "https://poshmark.com/listing/...",
    "depopUrl": "https://www.depop.com/products/...",

    "images": [
      {
        "url": "https://firebasestorage.googleapis.com/...",
        "ebayUrl": "https://i.ebayimg.com/...",
        "firebaseUrl": "https://firebasestorage.googleapis.com/...",
        "order": 0,
        "isPrimary": true,
        "filename": "image1.jpg",
        "size": 124567,
        "mimeType": "image/jpeg"
      },
      {
        "url": "https://firebasestorage.googleapis.com/...",
        "order": 1,
        "isPrimary": false,
        ...
      }
    ],
    "imageCount": 5,
    "primaryImage": "https://firebasestorage.googleapis.com/...",

    "sku": "NIKE-HOOD-001",
    "barcode": "123456789012",
    "brand": "Nike",
    "size": "Large",
    "condition": "Like New",
    "category": "Hoodies & Sweatshirts",
    "tags": ["Hoodie"],

    "dateAdded": "2025-01-01T12:00:00Z",
    "dateUpdated": "2025-01-01T14:30:00Z",

    "status": "Active",
    "ebayListingId": "123456789012",
    "ebayItemId": "123456789012",

    "ebayData": {
      "title": "Nike Swoosh Hoodie - Men's Large - Excellent Condition",
      "subtitle": "Classic Nike Design",
      "description": "<p>Full eBay HTML description...</p>",
      "condition": "Like New",
      "conditionID": "1500",
      "categoryID": "57991",
      "itemSpecifics": {
        "Brand": "Nike",
        "Size": "Large",
        "Color": "Navy Blue",
        "Material": "Cotton Blend"
      },
      "shippingInfo": { ... },
      "returnPolicy": { ... },
      "photos": [ ... ]
    }
  }
}
```

### Not Found Response

```json
{
  "success": false,
  "found": false,
  "error": "Item not found"
}
```

## Image Priority

The function searches for images in this order:

1. **ebayPhotos array** (Firebase Storage backup URLs) - BEST QUALITY
2. **imageUrl** field (single image)
3. **ebayPrimaryImage** (eBay CDN URL)
4. **ebayAllImages** array (all eBay image URLs)

All images are returned in the `images` array, sorted by `order`.

## Usage Examples

### JavaScript (Firebase SDK)

```javascript
import { getFunctions, httpsCallable } from 'firebase/functions';

const functions = getFunctions();
const findItem = httpsCallable(functions, 'findItemBySKU');

// Find by SKU
const result = await findItem({ sku: 'NIKE-HOOD-001' });
console.log('Found item:', result.data.item.name);
console.log('Images:', result.data.item.images.length);

// Find by barcode
const result2 = await findItem({ barcode: '123456789012' });

// Find by item ID
const result3 = await findItem({ itemId: 'abc123xyz' });
```

### n8n Workflow Node

```json
{
  "name": "Find Item",
  "type": "n8n-nodes-base.firebaseRealtimeDatabase",
  "parameters": {
    "operation": "callFunction",
    "functionName": "findItemBySKU",
    "parameters": {
      "sku": "={{ $json.sku }}"
    }
  }
}
```

### cURL Example

```bash
# First, get Firebase ID token
curl -X POST 'https://us-central1-closet-da8f2.cloudfunctions.net/findItemBySKU' \
  -H 'Authorization: Bearer YOUR_FIREBASE_ID_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "data": {
      "sku": "NIKE-HOOD-001"
    }
  }'
```

## Use Cases

### 1. n8n Instagram Auto-Post

```
1. Item listed on eBay → Webhook triggers
2. Call findItemBySKU with item ID
3. Download all images from result.item.images
4. Post carousel to Instagram with all photos
```

### 2. Inventory Lookup Tool

```
1. Scan barcode with mobile app
2. Call findItemBySKU({ barcode: scannedCode })
3. Display all item details + photos instantly
```

### 3. External Store Integration

```
1. Customer orders item from Shopify
2. Call findItemBySKU({ sku: orderSKU })
3. Get all product images for order confirmation email
4. Update inventory across all platforms
```

### 4. Photo Management

```
1. Search for item by SKU
2. Get all ebayPhotos with Firebase URLs
3. Download high-quality backups
4. Upload to other marketplaces
```

## Image Download Example

```javascript
// Find item and download all images
const result = await findItem({ sku: 'NIKE-HOOD-001' });

if (result.data.found) {
  const images = result.data.item.images;

  for (const image of images) {
    const url = image.firebaseUrl || image.url;

    // Download image
    const response = await fetch(url);
    const blob = await response.blob();

    // Use image for Instagram, TikTok, Pinterest, etc.
    console.log(`Downloaded image ${image.order + 1}/${images.length}`);
  }
}
```

## AI Assistant Integration

The AI assistant now also supports SKU/ID search:

**User:** "Find item with SKU NIKE-HOOD-001"

**AI will:**
1. Call `find_items({ sku: "NIKE-HOOD-001" })`
2. Get item ID
3. Call `get_item_details([itemId])`
4. Return all item information

**User:** "Find item abc123xyz"

**AI will:**
1. Call `find_items({ itemId: "abc123xyz" })`
2. Return item details immediately

## Performance Notes

- **By Item ID:** Fastest (~100ms) - direct document lookup
- **By SKU/Barcode:** Fast (~200ms) - indexed field query
- **Multiple images:** All images returned in single call (no additional queries)
- **Firebase URLs:** Permanent URLs, never expire (unlike eBay CDN URLs)

## Error Handling

```javascript
try {
  const result = await findItem({ sku: 'INVALID-SKU' });

  if (!result.data.found) {
    console.log('Item not found:', result.data.error);
  } else {
    console.log('Found item:', result.data.item.name);
  }
} catch (error) {
  console.error('API error:', error.message);
}
```

## Security

- ✅ **Authentication required:** Only authenticated users can call this function
- ✅ **User isolation:** Only returns items owned by the authenticated user
- ✅ **No sensitive data exposed:** Returns only necessary fields
- ✅ **Firebase Storage URLs:** All images served via secure Firebase Storage

## Next Steps

1. **Test the function:**
   ```javascript
   // In browser console on your app
   const functions = getFunctions();
   const find = httpsCallable(functions, 'findItemBySKU');
   const result = await find({ sku: 'YOUR_SKU' });
   console.log(result.data);
   ```

2. **Set up n8n workflow:**
   - Use this function to fetch item data
   - Download images
   - Post to Instagram/Facebook/etc.

3. **Build external integrations:**
   - Barcode scanner apps
   - Inventory management tools
   - Cross-platform sync systems

---

**Function URL:** `https://us-central1-closet-da8f2.cloudfunctions.net/findItemBySKU`

**Deployed:** Successfully deployed and ready to use!
