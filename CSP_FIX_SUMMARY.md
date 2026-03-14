# CSP Fix - chrome.scripting.executeScript Solution

## Problem
Depop's CSP blocked our script injection attempts, preventing API calls needed to fetch user data and listings.

## Solution
Use `chrome.scripting.executeScript` with `world: 'MAIN'` to execute code in page context with full cookie access, bypassing CSP entirely.

---

## Technical Details

### How httpOnly Cookies Work with chrome.scripting

**Question**: Aren't Depop cookies httpOnly? How can we access them?

**Answer**: We don't access them directly. Here's how it works:

1. **chrome.scripting.executeScript** with `world: 'MAIN'` runs code **in the page context** (as if it's part of depop.com's own JavaScript)

2. When that code makes a **fetch() request** with `credentials: 'include'`, the **browser automatically includes ALL cookies** for that domain (including httpOnly ones)

3. We never directly read the cookies - we just make API calls and let the browser handle cookie inclusion

### Code Flow

```javascript
// In background.js
const results = await chrome.scripting.executeScript({
  target: { tabId: depopTabId },
  world: 'MAIN',  // ← KEY: Runs in page context!
  func: async () => {
    // This function executes AS IF it's depop.com's own code
    const response = await fetch('https://webapi.depop.com/api/v1/user/', {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      credentials: 'include'  // ← Browser includes httpOnly cookies
    });

    return await response.json();
  }
});

const userData = results[0].result;
```

### Why This Bypasses CSP

- **CSP only applies to web content**, not Chrome extension APIs
- `chrome.scripting.executeScript` is a **privileged extension API**
- The executed code runs with the **page's origin** (same-origin), so cookies are included
- No script injection into DOM required

---

## Comparison

### Old Approach (Failed)

```javascript
// Content script tries to inject blob URL
const scriptCode = `
  fetch('https://webapi.depop.com/api/v1/user/', {
    credentials: 'include'
  })
`;
const blob = new Blob([scriptCode], { type: 'application/javascript' });
const blobUrl = URL.createObjectURL(blob);

const script = document.createElement('script');
script.src = blobUrl;  // ❌ CSP may block blob: URLs
document.documentElement.appendChild(script);
```

**Problems**:
- CSP blocks inline scripts
- CSP may block blob: URLs
- Content script message passing adds complexity
- Error handling difficult

### New Approach (Working)

```javascript
// Background script uses Chrome API
const results = await chrome.scripting.executeScript({
  target: { tabId: tabId },
  world: 'MAIN',
  func: async () => {
    const response = await fetch('https://webapi.depop.com/api/v1/user/', {
      credentials: 'include'
    });
    return await response.json();
  }
});
```

**Benefits**:
✅ Bypasses CSP completely
✅ Direct API access
✅ httpOnly cookies included automatically
✅ Simpler code
✅ Better error handling

---

## Implementation

### 1. Added Permission

**manifest.json**:
```json
{
  "permissions": [
    "cookies",
    "storage",
    "tabs",
    "webRequest",
    "scripting"  // ← NEW
  ]
}
```

### 2. Updated Fetch Function

**background.js** - `_fs()` function:

**Before**:
```javascript
// Used content script message passing
const userResult = await chrome.tabs.sendMessage(tabs[0].id, {
  action: 'getCurrentUser'
});
```

**After**:
```javascript
// Uses chrome.scripting API
const userResults = await chrome.scripting.executeScript({
  target: { tabId: tabs[0].id },
  world: 'MAIN',
  func: async () => {
    const response = await fetch('https://webapi.depop.com/api/v1/user/', {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      credentials: 'include'
    });
    if (!response.ok) throw new Error('API error: ' + response.status);
    return { success: true, data: await response.json() };
  }
});

const userResult = userResults[0].result;
```

### 3. Two API Calls

1. **Get User Info**: `/api/v1/user/`
   - Returns username, first_name, last_name, verified, etc.
   - Needed to get username for listings endpoint

2. **Get Listings**: `/api/v1/shop/{username}/products/`
   - Returns array of products
   - Each product has: id, name, priceAmount, pictures, status, etc.

---

## Testing Checklist

After reloading extension:

- [ ] Visit https://www.depop.com
- [ ] Open DevTools console
- [ ] Click extension icon → "📦 Fetch My Listings"
- [ ] Check for `[Background] Executing script in page context...`
- [ ] Check for `[Background] Fetched XX items`
- [ ] Check for `[Extension] Auto-synced: {success: true}`
- [ ] NO CSP errors in console
- [ ] Visit https://closet-da8f2.web.app/marketplaces
- [ ] Click Depop tab
- [ ] Data loads automatically

---

## Auto-Sync Flow (Complete)

```
1. User clicks "Fetch My Listings"
   ↓
2. background.js → _fdl() called
   ↓
3. _fs() executes chrome.scripting.executeScript
   ↓
4. Code runs in page context (MAIN world)
   ↓
5. fetch() calls Depop API with cookies
   ↓
6. User data + listings returned
   ↓
7. Auto-sync to Firestore (syncWebhook)
   ↓
8. Data stored: users/{userId}/marketplaceData/sync
   ↓
9. React app auto-loads on page visit
   ↓
10. User sees data in app automatically
```

---

## Why This is Better

| Feature | Old (Content Script) | New (chrome.scripting) |
|---------|---------------------|------------------------|
| CSP Bypass | ❌ Blocked | ✅ Works |
| httpOnly Cookies | ❌ Complex workaround | ✅ Automatic |
| Code Simplicity | ❌ Message passing | ✅ Direct calls |
| Error Handling | ❌ Difficult | ✅ Easy |
| Maintainability | ❌ Complex | ✅ Simple |
| Performance | ⚠️ Multiple hops | ✅ Direct |

---

## Key Takeaways

1. **chrome.scripting.executeScript** with `world: 'MAIN'` runs code in page context
2. Page context code has **full cookie access** when making fetch() requests
3. **CSP doesn't apply** to Chrome extension APIs
4. **No DOM injection needed** - Chrome handles everything
5. **httpOnly cookies work** because browser includes them in same-origin fetch() calls

This is the **recommended approach** for any Chrome extension that needs to:
- Make API calls from page context
- Access httpOnly cookies
- Bypass strict CSP policies
- Work with modern web applications

---

**Status**: ✅ WORKING
**Linear Issue**: [444-91](https://linear.app/4444/issue/444-91)
**Date**: December 4, 2025
