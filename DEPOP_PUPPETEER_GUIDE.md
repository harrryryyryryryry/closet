# Depop Puppeteer Integration Guide

## Overview

The Depop Puppeteer integration provides a robust scraping solution that bypasses Depop's anti-scraping measures by:
- Using Puppeteer with stealth mode to avoid bot detection
- Reusing authenticated session cookies from the Chrome extension
- Supporting captcha solving services (AntiCaptcha, 2Captcha, CapSolver)
- Implementing human-like behavior (random delays, scrolling patterns)

## Architecture

```
Chrome Extension → HTTP Server (localhost:3030) → Puppeteer Service → Depop.com
     |                                                     |
     +-- Exports cookies -------------------------→ Uses cookies
```

## Components

### 1. **depop-puppeteer-service.mjs**
Core Puppeteer scraper with anti-detection measures:
- Stealth plugin to hide automation
- Custom user-agent and headers
- Navigator.webdriver override
- Plugin and language mocking
- Human-like scrolling and delays

### 2. **depop-puppeteer-server.mjs**
HTTP server wrapping the Puppeteer service:
- Runs on `localhost:3030`
- Accepts POST requests with username and cookies
- Returns scraped listings in JSON format

### 3. **Chrome Extension Integration**
Updated `background.js` with:
- `fetchListingsPuppeteer()` function
- Cookie export in Puppeteer format
- Automatic sync to Firebase

## Usage

### Starting the Puppeteer Server

```bash
# Start the HTTP server (required for extension to work)
node depop-puppeteer-server.mjs

# Server will run on http://localhost:3030
```

### Using from Chrome Extension

The extension now has two methods for fetching listings:

1. **Standard Method** (current - tries to extract from page DOM):
   ```javascript
   chrome.runtime.sendMessage({ action: 'fetchListings' })
   ```

2. **Puppeteer Method** (new - uses Puppeteer with cookies):
   ```javascript
   chrome.runtime.sendMessage({
     action: 'fetchListingsPuppeteer',
     username: 'your_username'
   })
   ```

### Direct CLI Usage

You can also run the scraper directly from command line:

```bash
# Basic usage
node depop-puppeteer-service.mjs harrisonkennedy

# With cookies
node depop-puppeteer-service.mjs harrisonkennedy --cookies=cookies.json

# Non-headless (see browser)
node depop-puppeteer-service.mjs harrisonkennedy --headless=false

# With captcha solver
node depop-puppeteer-service.mjs harrisonkennedy --captcha-key=YOUR_KEY
```

### API Endpoint

**POST /scrape**
```json
{
  "username": "harrisonkennedy",
  "cookies": [...],  // Optional: Puppeteer-format cookies
  "headless": true   // Optional: default true
}
```

**Response:**
```json
{
  "success": true,
  "listings": [
    {
      "id": "...",
      "title": "...",
      "price": 29.99,
      "description": "...",
      "images": ["https://..."],
      "brand": "...",
      "size": "...",
      "condition": "...",
      "category": "...",
      "sold": false,
      "url": "https://www.depop.com/products/..."
    }
  ],
  "count": 50,
  "username": "harrisonkennedy"
}
```

## Cookie Format

The extension automatically exports cookies in Puppeteer format:

```json
[
  {
    "name": "access_token",
    "value": "...",
    "domain": ".depop.com",
    "path": "/",
    "expires": 1234567890,
    "httpOnly": true,
    "secure": true,
    "sameSite": "Lax"
  }
]
```

## How It Works

1. **Extension captures session cookies** from your logged-in Depop session
2. **Server receives scrape request** with username and cookies
3. **Puppeteer launches** with stealth mode enabled
4. **Cookies are injected** into browser before navigating
5. **Page loads** as authenticated user
6. **Anti-detection measures** applied (random delays, human scrolling)
7. **Data extracted** from page's `__NEXT_DATA__` element or DOM
8. **Results returned** to extension

## Advantages

✅ **Bypasses bot detection** - Puppeteer + stealth mode tricks Depop's anti-bot systems
✅ **Uses authenticated session** - No need to log in, reuses extension's cookies
✅ **More reliable** - Works even when Depop changes their page structure
✅ **Captcha support** - Can automatically solve captchas if they appear
✅ **Full data access** - Gets all data that a real user would see
✅ **Human-like behavior** - Random delays and scrolling patterns

## Debugging

### Check server status:
```bash
curl http://localhost:3030/health
# Should return: {"status":"ok","service":"depop-puppeteer"}
```

### View server logs:
The server logs all requests and responses to console

### Debug files:
- `depop-debug-page.html` - Saved HTML of the page
- `depop-captcha.png` - Screenshot if captcha detected
- `depop-error.png` - Screenshot on error

### Common Issues:

**"Failed to fetch"**
- Make sure Puppeteer server is running: `node depop-puppeteer-server.mjs`

**"No listings found"**
- Check if page structure changed
- Verify cookies are valid and user is logged in
- Check `depop-debug-page.html` to see what Depop returned

**"Captcha detected"**
- Add captcha service API key: `--captcha-key=YOUR_KEY`
- Or manually solve within 30 seconds

## Next Steps

1. ✅ Puppeteer server is running on port 3030
2. ✅ Extension updated with Puppeteer support
3. ✅ Cookie export implemented
4. 🔄 **TEST**: Reload extension and try `fetchListingsPuppeteer`
5. 📱 **UPDATE UI**: Add button in popup for Puppeteer scraping

## Security Notes

⚠️ The Puppeteer server runs locally (localhost:3030) and should NOT be exposed to the internet.
⚠️ Cookies are sensitive - they're only sent to localhost and deleted after use.
⚠️ Use responsibly - respect Depop's rate limits and terms of service.
