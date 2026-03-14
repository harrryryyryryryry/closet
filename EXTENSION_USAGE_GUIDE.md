# Depop Extension - Complete Usage Guide

## Installation

1. Download [depop-extension.zip](public/depop-extension.zip)
2. Go to `chrome://extensions/`
3. Enable "Developer mode" (top right)
4. Click "Load unpacked"
5. Select the `depop-auth-extension` folder

## First Time Setup

1. **Log in to Depop** in your browser
   - Go to https://www.depop.com
   - Log in with your account

2. **Click the extension icon** in Chrome toolbar
   - You should see cookies automatically captured

3. **Test your connection**:
   - Click **"🧪 Test Authentication"**
   - Should show your Depop username and stats
   - ✅ If you see your username → You're ready!
   - ❌ If error → Make sure you're logged in to Depop

## Main Features

### 📦 Fetch My Listings

**This is the main button you'll use!**

1. Click **"📦 Fetch My Listings"**
2. Extension will auto-detect your username
3. Fetches all your listings **using Depop API directly**
4. Shows how many listings were found
5. Method used (API/Puppeteer/DOM) is displayed

**What happens:**
- ✅ **Method 1 (API)**: Uses your login cookies → Fast, works 90% of the time
- 🤖 **Method 2 (Puppeteer)**: Falls back if API fails → Requires server running
- 📄 **Method 3 (DOM)**: Last resort → Extracts from page HTML

### 📋 Export to Clipboard

After fetching listings:

1. Click **"📋 Export to Clipboard"**
2. Data copied includes:
   - Your cookies
   - User information
   - All listings with full details
3. Paste into your app or file

### 🔥 Firebase Sync

Auto-sync your listings to Firebase:

1. Toggle **"Auto-sync"** switch
2. Click **"⬆️ Sync to Firebase"** to upload
3. Click **"⬇️ Sync from Firebase"** to download
4. Shows last sync time and cookie count

## How It Works (Behind the Scenes)

### Smart Auto-Detection

When you click "Fetch Listings", the extension tries 3 methods in order:

```
1. 🚀 Depop API (Default)
   ├─ Uses your access_token cookie
   ├─ Direct API call to webapi.depop.com
   ├─ No server needed!
   └─ Works instantly ✅

2. 🤖 Puppeteer Server (Fallback)
   ├─ Only if API fails
   ├─ Requires: node depop-puppeteer-server.mjs
   ├─ Uses stealth browser
   └─ Bypasses anti-scraping

3. 📄 DOM Extraction (Last Resort)
   ├─ Only if both above fail
   ├─ Requires Depop tab open
   ├─ Extracts from __NEXT_DATA__
   └─ Least reliable
```

### Why This Is Better Than Before

**Before:**
- ❌ Required Depop tab open
- ❌ Only worked if page structure matched
- ❌ Needed Puppeteer server running

**Now:**
- ✅ Works without any tabs open
- ✅ Uses official Depop API
- ✅ No server needed (API method)
- ✅ Automatic fallback if one method fails
- ✅ Shows which method was used

## Troubleshooting

### "No access_token found"
**Solution:** Log in to Depop first
1. Go to https://www.depop.com
2. Log in with your account
3. Try "Test Authentication" again

### "API method failed"
**Solutions:**
1. Try reloading the extension
2. Clear cookies and log in again
3. If still fails, start Puppeteer server:
   ```bash
   node depop-puppeteer-server.mjs
   ```

### "Service worker inactive"
**Solution:** Reload the extension
1. Go to `chrome://extensions/`
2. Click reload icon on Depop Auth extension
3. Try again

### "All fetch methods failed"
**This means ALL 3 methods failed. Check:**
1. Are you logged in to Depop?
2. Do you have a valid access_token cookie?
3. Is Depop's API accessible from your network?
4. Try the Test Authentication button first

## Advanced: Running Puppeteer Server (Optional)

**You DON'T need this for normal use!**

Only start the server if the API method fails:

### Option 1: Double-click
```
Double-click: start-depop-server.bat
```

### Option 2: Command Line
```bash
node depop-puppeteer-server.mjs
```

### Option 3: Auto-start on Boot
1. Press `Win + R`
2. Type: `shell:startup`
3. Create shortcut to `start-depop-server.bat`
4. Server auto-starts when Windows boots

## Summary

**For 99% of users:**
1. Install extension
2. Log in to Depop
3. Click "Fetch My Listings"
4. Done! ✅

No server needed. No tabs required. Just works.

## Next Steps

### Connect to Your App

The extension automatically syncs to Firebase if enabled. Your app can:
1. Listen for Firebase updates
2. Auto-import new listings
3. Track inventory changes
4. Sync across devices

### Export Format

```json
{
  "exported_at": "2025-12-05T04:00:00.000Z",
  "cookie_count": 12,
  "cookies": { ... },
  "user_info": {
    "username": "your_username",
    "items_sold": 150,
    "rating": 4.9
  },
  "listings": [
    {
      "id": "...",
      "title": "Vintage Nike Hoodie",
      "price": 45.00,
      "description": "...",
      "images": ["https://..."],
      "brand": "Nike",
      "size": "M",
      "condition": "Used - Excellent",
      "sold": false,
      "url": "https://www.depop.com/products/..."
    }
  ],
  "listings_count": 47
}
```

## Questions?

Check the logs in Chrome DevTools:
1. Right-click extension icon → Inspect
2. Check Console tab
3. Look for error messages
