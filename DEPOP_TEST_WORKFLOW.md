# Depop Extension Test Workflow

## Testing Checklist

### Phase 1: Extension Installation ✓
- [x] Extension files updated with fetch listings functionality
- [x] content-script.js has API call handlers
- [x] background.js has fetchListings action
- [x] popup.js has "Fetch My Listings" button
- [x] popup.html updated with new button
- [x] Extension packaged to public/depop-extension.zip

### Phase 2: React App Updates ✓
- [x] Added importFromExtension() function
- [x] Import button in Step 3 of connection flow
- [x] Import button in Quick Actions when connected
- [x] State management for listings display
- [x] User info card with gradient design
- [x] Listings grid for imported products

### Phase 3: Deployment ✓
- [x] Functions built successfully
- [x] React app built successfully
- [x] Firebase hosting deployed: https://closet-da8f2.web.app
- [x] All 60 Cloud Functions updated

## Manual Test Steps

### Test 1: Extension Load & Cookie Capture

1. Open Chrome: `chrome://extensions/`
2. Load/Reload "Depop Auth & Automation"
3. Go to https://www.depop.com/login/
4. Sign in with your Depop account
5. Click extension icon
6. Click "📸 Capture Cookies Now"

**Expected Result**:
- Status shows "✅ Captured XX cookies"
- Cookie count should be 50+
- Cookies list shows items with names like `access_token`, `user_id`, etc.

### Test 2: User Authentication

1. With cookies captured, click "🧪 Test Authentication"
2. Wait 2-3 seconds for API response

**Expected Result**:
```
Status: ✅ Logged in as @your_username
Display shows:
- Username: @your_username
- Name: Your First Last
- Items Sold: XX
- Rating: X.X
- ✅ Verified Account (if applicable)
```

### Test 3: Fetch Listings

1. Click "📦 Fetch My Listings"
2. Extension should call `/shop/{username}/products/`
3. Wait 5-10 seconds (depends on listing count)

**Expected Result**:
```
Status: ✅ Fetched XX listings!
Display shows:
- Shop: @your_username
- Message: "Click Export to Clipboard to copy all data"
```

**Console Check** (F12):
```javascript
[Background] Fetching listings for @your_username
[Background] Fetched 50 listings
```

### Test 4: Export Data

1. Click "📋 Export to Clipboard"
2. Should copy JSON to clipboard instantly

**Expected Result**:
```
Status: ✅ Copied cookies + user info to clipboard!
```

**Verify Clipboard** (paste into text editor):
```json
{
  "exported_at": "2025-12-04T...",
  "cookie_count": 55,
  "cookies": {
    "depop_cookie_access_token": {
      "name": "access_token",
      "value": "...",
      "domain": ".depop.com",
      "httpOnly": true,
      "secure": true
    }
  },
  "user_info": {
    "username": "...",
    "first_name": "...",
    "last_name": "...",
    "items_sold": 123,
    "reviews_rating": 4.9,
    "verified": true
  },
  "listings": [
    {
      "id": "...",
      "slug": "...",
      "name": "Product Title",
      "priceAmount": "45.00",
      "pictures": [...],
      "status": "AVAILABLE"
    }
  ],
  "listings_count": 50
}
```

### Test 5: Import to App

1. Go to https://closet-da8f2.web.app/marketplaces
2. Click "Depop" tab
3. Scroll to Step 3
4. Click "📥 Import from Clipboard" (green button)

**Expected Result**:
- Toast notification: "✅ Data imported successfully!"
- Description shows: "Imported 55 cookies, user info, 50 listings"
- Page refreshes to show connected state

### Test 6: Verify Connected State

After import, the page should show:

**User Info Card** (top):
```
Gradient pink-to-purple card showing:
- Profile icon
- @your_username with verified badge
- Your First Last name
- Three stat boxes:
  - Items Sold: XX
  - Rating: ⭐ X.X
  - Status: ✓ Active
- Refresh button in top right
```

**Quick Actions** (below):
```
Grid of buttons:
1. 📥 Import from Extension (green)
2. 🔄 Refresh Connection (gray)
3. 📦 Fetch Listings (blue)
4. 🌐 Create Listing (pink)
5. 🔄 Refresh User Info (gray)
6. 🌐 View Shop (purple)
7. 🚪 Disconnect (red)
```

**Listings Grid** (if listings imported):
```
Grid layout showing each product:
- Product image
- Title
- Price
- Status (Active/Sold)
- Brand
- Size
```

## API Call Verification

### Check Network Tab

1. Open DevTools (F12)
2. Go to Network tab
3. Filter: "webapi.depop.com"
4. Click "Fetch My Listings"

**You should see**:
```
Request URL: https://webapi.depop.com/api/v1/shop/{username}/products/
Request Method: GET
Status Code: 200 OK
Response Headers:
  - content-type: application/json
Request Headers:
  - Cookie: access_token=...; user_id=...
  - Accept: application/json
```

### Check Console Logs

**Extension Console** (chrome://extensions/ → Details → Service Worker):
```
[Background] Fetching listings for @username
[Background] Synced to Firebase: {...}
[Background] Fetched 50 listings
```

**Content Script Console** (on depop.com page):
```
[Depop Extension] Content script loaded
[Depop Extension] Getting user info via page injection...
[Depop Extension] Extracted 50 listings
```

## Troubleshooting Tests

### Issue: "No cookies to export"
**Fix**:
1. Go to depop.com
2. Check you're logged in (see your profile in top right)
3. Click "Capture Cookies Now" again
4. Check cookie count > 0

### Issue: "403 Forbidden" on API calls
**Fix**:
1. Log out of Depop completely
2. Log back in
3. Capture cookies fresh
4. Try Test Auth again

### Issue: "Timeout" on fetch listings
**Fix**:
1. Make sure you're on depop.com domain
2. Open depop.com in new tab first
3. Try fetching again
4. Check console for errors

### Issue: Import button not working
**Fix**:
1. Make sure data is in clipboard (paste to notepad first)
2. Check JSON is valid
3. Open browser console for error messages
4. Try exporting from extension again

## Success Criteria

✅ Extension loads without errors
✅ Cookies captured successfully (50+ items)
✅ Test Auth shows your username and profile
✅ Fetch Listings returns 10+ items
✅ Export creates valid JSON with all sections
✅ Import shows success toast
✅ User info card displays in app
✅ Listings array populated
✅ No console errors

## Performance Benchmarks

- Cookie Capture: < 1 second
- Test Auth: 2-3 seconds
- Fetch Listings: 5-10 seconds (depends on count)
- Export: < 1 second
- Import: < 1 second
- Page Render: < 2 seconds

## Known Limitations

1. **Firebase Sync Disabled**: Due to Manifest V3 CSP restrictions, all data stored locally only
2. **Manual Export/Import**: Must use clipboard workflow instead of automatic sync
3. **Single Account**: Extension only works with one logged-in Depop account at a time
4. **Session Lifetime**: Cookies expire after Depop's session timeout (usually 30 days)

## Next Steps After Testing

Once all tests pass:

1. **Regular Usage**:
   - Leave extension installed
   - It auto-captures cookies when you visit Depop
   - Export weekly to keep app in sync

2. **Cross-Platform Workflow**:
   - Import Depop listings to Virtual Closet
   - Use as source of truth for inventory
   - Cross-list to eBay, Poshmark, Mercari

3. **Automation Ideas**:
   - Auto-refresh listings weekly
   - Track price changes
   - Monitor sold items
   - Calculate total inventory value

---

**Test Status**: Ready for Manual Testing
- Extension: ✅ Built & Packaged
- App: ✅ Deployed
- Docs: ✅ Written
- Ready: ✅ GO!

**Test on**: https://closet-da8f2.web.app/marketplaces
