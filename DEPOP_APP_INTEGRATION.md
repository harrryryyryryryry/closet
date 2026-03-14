# Depop Integration - Complete Flow

## Overview

The Depop integration is now fully built into the React application, just like eBay! The system automatically syncs data from the Chrome extension to Firebase, and the app displays it for easy import and management.

## How It Works

### 1. Chrome Extension → Firebase (Auto-Sync)

The Chrome extension captures your Depop data and auto-syncs it to Firebase:
- **Extension captures**: Cookies, listings, user info
- **Stored in**: `depop_syncs` collection in Firestore
- **Auto-sync**: Happens every time you click "Fetch My Listings" or "Sync to Firebase"

### 2. React App → Display & Import

The app reads from Firebase and lets you import listings to your inventory:
- **Page**: [/depop](https://closet-da8f2.web.app/depop)
- **Features**:
  - View synced Depop listings
  - See stats (total listings, active, imported)
  - Import listings to inventory with one click
  - Track last sync time

## Using the Integration

### Step 1: Install Extension
1. Download the extension from: https://closet-da8f2.web.app/depop-extension.zip
2. Go to `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked" and select the `depop-auth-extension` folder

### Step 2: Sync Your Listings
1. Log in to Depop in your browser
2. Click the extension icon
3. Click "📦 Fetch My Listings"
4. Wait for success message
5. Toggle "Auto-sync" ON in extension popup
6. Click "⬆️ Sync to Firebase"

### Step 3: Access in App
1. Go to https://closet-da8f2.web.app
2. Log in with your account
3. Click "Depop" in the navigation menu
4. You'll see all your synced listings!

### Step 4: Import Listings
1. On the Depop page, review your listings
2. Click "Import Listings" button
3. All new listings will be added to your inventory
4. Already imported items are automatically skipped

## Data Flow

```
┌─────────────────────┐
│  Depop Website      │
│  (Your Shop)        │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Chrome Extension   │
│  • Fetch Listings   │
│  • Capture Cookies  │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Firebase Firestore │
│  depop_syncs/       │
│  • listings[]       │
│  • userInfo         │
│  • lastSync         │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  React App          │
│  /depop page        │
│  • View Listings    │
│  • Import to Items  │
└─────────────────────┘
```

## Firebase Collections

### depop_syncs
```javascript
{
  userId: "user123",
  userInfo: {
    username: "your_username",
    items_sold: 150,
    rating: 4.9
  },
  listings: [
    {
      id: "listing123",
      title: "Vintage Nike Hoodie",
      price: 45.00,
      images: ["https://..."],
      brand: "Nike",
      size: "M",
      condition: "Used - Excellent",
      sold: false,
      url: "https://www.depop.com/products/..."
    }
  ],
  lastSync: Timestamp,
  createdAt: Timestamp
}
```

### Item (after import)
```javascript
{
  user_uuid: "user123",
  sku: "listing123",
  title: "Vintage Nike Hoodie",
  description: "...",
  imageUrls: ["https://..."],
  manualPriceCents: 4500,
  status: "Active",
  depopId: "listing123",
  depopListingId: "listing123",
  depopUrl: "https://...",
  marketplace: "depop",
  listingPlatforms: "Depop",
  brand: "Nike",
  size: "M",
  condition: "Used - Excellent",
  barcode: "AUTO-00001",
  category: "Clothing",
  normalizedTags: ["Hoodie"]
}
```

## Features

### Stats Dashboard
- **Total Listings**: All listings from your Depop shop
- **Active Listings**: Currently available (not sold)
- **Imported to App**: Items already in your inventory

### Import Functionality
- Smart duplicate detection (skips already imported items)
- Preserves all Depop metadata (brand, size, condition, etc.)
- Auto-generates barcodes for inventory tracking
- Supports gym/category auto-assignment based on keywords

### Live Sync
- Shows last sync time
- Displays synced username
- One-click refresh to fetch latest data
- Preview of listings with images and prices

## Navigation

The Depop page is now accessible via:
- **Direct URL**: https://closet-da8f2.web.app/depop
- **Navigation Menu**: Click "Depop" in the top navigation bar
- **Protected Route**: Requires user login

## Troubleshooting

### "No Depop listings found"
→ Make sure you've synced from the extension first
→ Check that you clicked "Sync to Firebase" in the extension

### "Items not showing in app"
→ Click "Refresh" button on the Depop page
→ Check that you're logged in with the same account

### "All items skipped during import"
→ This means they're already imported
→ Check your inventory to see the existing items

## Next Steps

After importing, you can:
1. **View in Inventory**: All items appear in your closet
2. **List to Other Platforms**: Use eBay, Shopify integrations
3. **Track with QR Codes**: Generate labels for each item
4. **Manage Pricing**: Update prices, track sales
5. **Cross-List**: Easily list to multiple marketplaces

## Extension Download

- **Hosted at**: https://closet-da8f2.web.app/depop-extension.zip
- **Version**: Smart 3-tier fallback system (API → Puppeteer → DOM)
- **Auto-Updates**: When you click "Download Extension" in the app

## Summary

The Depop integration is now fully operational! Here's the simple workflow:

1. **Extension**: Fetch and sync your listings
2. **Firebase**: Auto-stores everything
3. **App**: View and import with one click
4. **Inventory**: Manage across all platforms

Everything is deployed and working at: **https://closet-da8f2.web.app/depop**
