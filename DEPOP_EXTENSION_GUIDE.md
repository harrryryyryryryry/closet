# Depop Extension Usage Guide

## Quick Start

Your Depop extension now includes full listing import functionality. Here's how to use it:

### 1. Load the Extension

1. Open Chrome and go to `chrome://extensions/`
2. Find **"Depop Auth & Automation"**
3. Click the refresh button to reload it with the latest updates

### 2. Get Your Depop Data

#### Option A: Using the Extension Popup (Recommended)

1. **Login to Depop**
   - Go to https://www.depop.com/login/
   - Sign in with your credentials

2. **Capture Cookies**
   - Click the extension icon in your Chrome toolbar
   - Click **"📸 Capture Cookies Now"**
   - You should see a success message with cookie count

3. **Test Authentication**
   - Click **"🧪 Test Authentication"**
   - This verifies your cookies work and shows your user profile

4. **Fetch Your Listings**
   - Click **"📦 Fetch My Listings"**
   - The extension will make an API call to get all your shop products
   - Wait for success message (may take 5-10 seconds)

5. **Export Everything**
   - Click **"📋 Export to Clipboard"**
   - All your data (cookies + user info + listings) will be copied as JSON

#### Option B: Using Depop.com Directly

1. Go to your Depop shop page: `https://www.depop.com/YOUR_USERNAME/`
2. Make sure the extension is loaded
3. Open the extension popup
4. Click **"📦 Fetch My Listings"** - it will use the current page
5. Click **"📋 Export to Clipboard"** to copy all data

### 3. Import to Your Virtual Closet App

1. Go to https://closet-da8f2.web.app/marketplaces
2. Click the **"Depop"** tab
3. Click **"Import from Clipboard"** button (green button in Step 3)
4. Your data will be imported automatically:
   - ✅ Cookies for authentication
   - ✅ User profile (username, rating, items sold)
   - ✅ All your listings

### 4. What Gets Imported

The export includes:
```json
{
  "exported_at": "2025-12-04T...",
  "cookie_count": 55,
  "cookies": { ... },
  "user_info": {
    "username": "your_username",
    "first_name": "Your Name",
    "items_sold": 123,
    "reviews_rating": 4.9,
    "verified": true
  },
  "listings": [
    {
      "id": "product-123",
      "title": "Vintage Nike Hoodie",
      "price": 45.00,
      "image": "https://...",
      "sold": false,
      "brand": "Nike",
      "size": "L",
      "condition": "Good"
    }
  ],
  "listings_count": 50
}
```

## Features Explained

### 📸 Capture Cookies
- Grabs all Depop cookies from your browser
- Stores them securely in the extension
- These cookies authenticate API calls

### 🧪 Test Authentication
- Makes a test API call to `/user/` endpoint
- Retrieves your full user profile
- Confirms your authentication works

### 📦 Fetch My Listings
- Calls Depop API: `/shop/{username}/products/`
- Gets all your active and sold listings
- Stores them in extension storage for export

### 📋 Export to Clipboard
- Bundles cookies + user info + listings
- Copies as formatted JSON
- Ready to paste into the Virtual Closet app

### 🔥 Firebase Sync (Currently Disabled)
- Firebase sync is temporarily disabled due to Chrome Manifest V3 restrictions
- All data is stored locally in chrome.storage.local
- Use the export/import workflow instead

## Troubleshooting

### "No cookies found"
- Make sure you're logged into Depop first
- Try logging out and back in
- Click "Capture Cookies Now" again

### "403 Forbidden" or API errors
- Your session may have expired
- Log out of Depop and log back in
- Capture cookies again

### "No listings found"
- Make sure you have active listings on Depop
- Try visiting your shop page first
- Ensure you're logged into the correct account

### Extension not working after update
1. Go to `chrome://extensions/`
2. Find "Depop Auth & Automation"
3. Click the refresh/reload button (circular arrow)
4. Try again

## How It Works

### The Extension Uses DOM Injection
Because Depop's API blocks requests from service workers, we use a clever workaround:

1. The extension injects a `<script>` tag into the actual Depop page
2. This script runs in the page context (has access to real cookies)
3. It makes `fetch()` calls to Depop API with `credentials: 'include'`
4. Results are sent back via `window.postMessage()`
5. Content script receives them and forwards to background script

This bypasses Depop's anti-bot protection because:
- Requests come from the actual page context
- They include httpOnly cookies automatically
- They look like legitimate browser requests

### API Endpoints Used

```javascript
// Get current user info
GET https://webapi.depop.com/api/v1/user/

// Get shop listings
GET https://webapi.depop.com/api/v1/shop/{username}/products/

// Response format for products
{
  "objects": [
    {
      "id": 123,
      "slug": "product-slug",
      "name": "Product Title",
      "description": "...",
      "priceAmount": "45.00",
      "pictures": [...],
      "status": "AVAILABLE" | "SOLD",
      "brand": { "name": "Nike" },
      "size": "L",
      "condition": "Good",
      "category": { "name": "Hoodies" }
    }
  ]
}
```

## Advanced Usage

### Fetching Specific Product Details

If you want details for a specific product:
1. Go to the product page: `https://www.depop.com/products/{slug}/`
2. Open DevTools Console
3. The `__NEXT_DATA__` script tag contains full product JSON

### Monitoring New Listings

The extension has monitoring capabilities (not enabled by default):
```javascript
// In content script, you can enable monitoring
const observer = monitorNewListings((listing) => {
  console.log('New listing found:', listing);
});
```

### Extracting from Search Results

If you're on a search or browse page, the extension can extract all visible products:
1. Open extension popup
2. The content script automatically detects product cards
3. Extracts from React props or DOM elements

## Next Steps

Now that you have Depop integration working:

1. **Automatic Sync**: The extension captures cookies on login automatically
2. **Listing Management**: Use the Virtual Closet app to manage all platforms
3. **Cross-posting**: Import from Depop, export to eBay/Poshmark/Mercari
4. **Analytics**: Track sales across all platforms in one place

## Support

If you encounter issues:
1. Check the browser console for errors (F12 → Console tab)
2. Check the extension background page (`chrome://extensions/` → Details → Service Worker → Inspect)
3. Try logging out and back into Depop
4. Clear cookies and start fresh

## Security Notes

- Cookies are stored locally in your browser only
- No data is sent to external servers (Firebase sync disabled)
- Export/import uses clipboard only
- All API calls go directly to Depop's servers
- Extension only has access to depop.com domains

---

**Status**: ✅ Fully Deployed
- Extension updated and packaged
- Virtual Closet app deployed with import functionality
- Ready to use!
