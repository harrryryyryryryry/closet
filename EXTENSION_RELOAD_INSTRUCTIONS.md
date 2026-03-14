# 🔄 Extension Reload Instructions

## Problem: Service Worker Inactive

When you see **"service worker (Inactive)"** in the extension details, the background script cannot respond to messages. This prevents:
- ❌ Fetching listings
- ❌ Testing authentication
- ❌ Auto-sync to Firestore
- ❌ Capturing cookies

## ✅ Solution: Reload the Extension

### Quick Steps (2 minutes)

1. **Open Chrome Extensions Page**
   - Go to: `chrome://extensions/`
   - Or click menu (⋮) → Extensions → Manage Extensions

2. **Find Your Extension**
   - Look for: **"Depop Auth & Automation"**
   - Extension ID: `ggnjpbbbdcbeahbalhepamlphgdakfnh`

3. **Reload the Extension**
   - Click the **circular reload icon (⟳)**
   - Status will change from "Inactive" to "(Active)"

4. **Verify Service Worker is Active**
   - Click "Inspect views" → "service worker"
   - DevTools should open showing the background script console
   - If it says "(Inactive)", the worker is asleep (this is normal)
   - It will wake up when you click the extension icon

5. **Test the Extension**
   - Visit https://www.depop.com
   - Click the extension icon in your toolbar
   - Click "📦 Fetch My Listings"
   - Check console for: `[Extension] Auto-synced: {success: true}`

---

## Why Does This Happen?

**Chrome Manifest V3 Service Workers**:
- Service workers go to sleep after 30 seconds of inactivity
- Chrome may terminate them to save resources
- They automatically wake up when:
  - Extension icon is clicked
  - Message is sent from content script
  - Alarm/timer triggers

**When You Need to Manually Reload**:
- ✅ After updating extension code
- ✅ After Chrome restart
- ✅ If service worker crashes (rare)
- ✅ When Chrome says "Could not establish connection"

---

## 🧪 Full Test Workflow After Reload

### Phase 1: Verify Service Worker

1. Go to `chrome://extensions/`
2. Find "Depop Auth & Automation"
3. Click reload button (⟳)
4. Click "Inspect views" → "service worker"
5. Console should open (worker is now active)

### Phase 2: Test Authentication

1. Visit https://www.depop.com/login
2. Sign in if not already logged in
3. Click extension icon
4. Click "🧪 Test Authentication"
5. Should show: `✅ Logged in as @your_username`

### Phase 3: Test Auto-Sync

1. Stay on depop.com
2. Click extension icon
3. Click "📦 Fetch My Listings"
4. Wait 5-10 seconds
5. Check extension popup status: `✅ Fetched XX listings!`
6. Open background script console (from step 1.4)
7. Look for:
   ```
   [Extension] Fetching listings for @your_username
   [Extension] Auto-synced: {success: true, username: "@your_username", listingsCount: XX}
   ```

### Phase 4: Verify Firestore

1. Open Firebase Console: https://console.firebase.google.com/project/closet-da8f2
2. Click "Firestore Database"
3. Navigate to: `users` → `{your_user_id}` → `marketplaceData` → `sync`
4. Should see document with:
   - `username`: "@your_username"
   - `cookies`: {...}
   - `userInfo`: {...}
   - `listings`: [...]
   - `listingsCount`: XX
   - `syncedAt`: Timestamp (just now)

### Phase 5: Test App Auto-Load

1. Visit https://closet-da8f2.web.app/marketplaces
2. Make sure you're logged in
3. Click "Depop" tab
4. Data should load automatically within 2-3 seconds
5. Should see:
   - ✅ User info card (gradient background)
   - ✅ Username with verified badge
   - ✅ Stats (Items Sold, Rating, Status)
   - ✅ Listings grid (if you have listings)

6. Open browser console (F12)
7. Look for:
   ```
   [Depop] Loaded data from Firestore: {username: "@your_username", ...}
   ```

---

## 🐛 Troubleshooting

### Issue: Still says "Inactive" after reload

**Solutions**:
1. Reload the extension again
2. Close all Chrome windows and restart Chrome
3. Disable and re-enable the extension
4. Remove and re-add the extension folder

### Issue: "Could not establish connection. Receiving end does not exist"

**Cause**: Service worker terminated mid-operation

**Solutions**:
1. Reload the extension
2. Close the popup and try again
3. Visit depop.com in a new tab first
4. Then click extension icon

### Issue: "Please open depop.com first!"

**Cause**: Content script needs a depop.com tab to inject into

**Solution**:
1. Open https://www.depop.com in a new tab
2. Wait for page to fully load
3. Then click extension icon → "Fetch My Listings"

### Issue: Auto-sync logs not appearing

**Check**:
1. Service worker console is open (not popup console)
2. Click "Inspect views" → "service worker" to see background logs
3. Popup console only shows popup.js logs
4. Background script console shows sync logs

---

## 📊 Expected Console Output

### Extension Popup Console (F12 on popup)
```javascript
// When you open the popup
[Extension] Content handler loaded

// When you click Test Auth
[Extension] Fetching user data...

// When you click Fetch Listings
[Extension] Fetched 50 items
```

### Background Script Console (Inspect views → service worker)
```javascript
// When you click Fetch Listings
[Extension] Fetching listings for @your_username
[Extension] Auto-synced: {
  success: true,
  message: "Data synced successfully",
  username: "@your_username",
  listingsCount: 50,
  cookieCount: 55
}
```

### Content Script Console (F12 on depop.com)
```javascript
[Extension] Content handler loaded
[Extension] Fetching user data...
[Extension] Fetched 50 items
```

### App Console (F12 on closet-da8f2.web.app)
```javascript
[Depop] Loaded data from Firestore: {
  username: "@your_username",
  cookies: {...},
  userInfo: {...},
  listings: [...],
  listingsCount: 50,
  cookieCount: 55,
  syncedAt: Timestamp
}
```

---

## 🚀 Quick Reference

| Action | Where | What to Click | Expected Result |
|--------|-------|---------------|-----------------|
| **Reload Extension** | chrome://extensions/ | Reload icon (⟳) | Service worker active |
| **Test Auth** | Extension popup | 🧪 Test Authentication | Shows @username |
| **Fetch Listings** | Extension popup | 📦 Fetch My Listings | "Fetched XX listings!" |
| **Check Sync** | Background console | (automatic) | "[Extension] Auto-synced" |
| **Verify Firestore** | Firebase Console | Navigate to document | See synced data |
| **Load in App** | closet-da8f2.web.app | Click Depop tab | Data loads automatically |

---

## ✅ Success Checklist

After reload, verify these work:

- [ ] Service worker shows "(Active)" or can be inspected
- [ ] Extension icon clickable (popup opens)
- [ ] Test Authentication shows username
- [ ] Fetch Listings returns data
- [ ] Background console shows "Auto-synced" message
- [ ] Firestore has new document with timestamp
- [ ] App loads data automatically
- [ ] User info card displays
- [ ] Listings grid populates (if listings exist)

---

## 📞 If Still Not Working

**Last Resort Steps**:

1. **Completely Remove Extension**
   - Go to chrome://extensions/
   - Click "Remove" on Depop Auth & Automation
   - Confirm removal

2. **Re-add Extension**
   - Download fresh ZIP from: `/public/depop-extension.zip`
   - Unzip to new folder
   - Go to chrome://extensions/
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the unzipped folder

3. **Clear Extension Data**
   - Right-click extension icon → Options
   - Or go to chrome://extensions/ → Details → Extension options
   - Clear any stored data if option available

4. **Check Chrome Version**
   - Go to chrome://settings/help
   - Should be Chrome 88+ for Manifest V3 support
   - Update Chrome if outdated

---

## 🎯 Remember

**The service worker MUST be active (or wake-able) for**:
- ✅ Fetching listings from Depop
- ✅ Testing authentication
- ✅ Auto-syncing to Firestore
- ✅ Capturing cookies
- ✅ Any background operations

**Always reload after code changes!** The extension code is cached, so Chrome needs to reload the files to see your updates.

---

Generated: December 4, 2025
