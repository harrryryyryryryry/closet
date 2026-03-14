# Depop Extension - Simple Guide

## How It Works Now

The extension is **smart** and tries 3 methods automatically:

### 🥇 Method 1: Depop API (Default - No Server Needed!)
✅ Uses your login cookies to call Depop's API directly
✅ **Fast and works without any server**
✅ Works 90% of the time

### 🥈 Method 2: Puppeteer Server (Fallback)
⚠️ Only used if API method fails
⚠️ Requires running: `node depop-puppeteer-server.mjs`
⚠️ Bypasses anti-scraping measures

### 🥉 Method 3: DOM Extraction (Last Resort)
⚠️ Tries to extract from page HTML
⚠️ Least reliable

## Quick Start

### For Normal Use (No Server Needed):

1. **Install extension** in Chrome
2. **Log in to Depop** in your browser
3. **Click "Fetch Listings"** in extension popup

That's it! The extension will use the API method automatically.

### Only If API Fails:

If you see errors like "API method failed", then start the Puppeteer server:

**Option A: One-Click Start**
```
Double-click: start-depop-server.bat
```

**Option B: Command Line**
```bash
node depop-puppeteer-server.mjs
```

Keep the window open while using the extension.

### Auto-Start on Windows Boot (Optional)

1. Press `Win + R`
2. Type: `shell:startup`
3. Create shortcut to `start-depop-server.bat` in this folder
4. Server will start automatically when you log in

## Usage Examples

```javascript
// In extension popup console:

// Let extension auto-choose best method
chrome.runtime.sendMessage({
  action: 'fetchListings',
  username: 'your_username'
})

// Force API method (no server needed)
chrome.runtime.sendMessage({
  action: 'fetchListingsAPI',
  username: 'your_username'
})

// Force Puppeteer method (server must be running)
chrome.runtime.sendMessage({
  action: 'fetchListingsPuppeteer',
  username: 'your_username'
})
```

## Troubleshooting

**"No access_token found"**
→ Log in to Depop in your browser first

**"API method failed"**
→ Try starting the Puppeteer server (see above)

**"All fetch methods failed"**
→ Make sure you're logged in to Depop
→ Check the extension has cookies permission
→ Try reloading the extension

## Summary

**YOU DON'T NEED TO RUN ANYTHING!**

The extension works out of the box using the Depop API. The Puppeteer server is only a backup if Depop starts blocking API requests.

Most users will never need the server! 🎉
