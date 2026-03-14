# 🤖 Depop Auto-Listing Guide

## Quick Setup (3 Steps)

### 1. Update the Extension
1. Download latest extension: https://closet-da8f2.web.app/depop-extension.zip
2. Unzip the file
3. Go to `chrome://extensions`
4. Find "Depop Auth & Automation" → Click **Reload** button (🔄)

### 2. Set Your User ID
1. Click the extension icon in Chrome
2. In the blue "Auto-Listing Setup" section at the top:
   - Paste your Firebase User ID
   - Click "Save User ID"
   - You should see "✅ User ID saved!"

**To get your User ID:**
- Go to your app at https://closet-da8f2.web.app
- Open browser console (F12)
- Type: `firebase.auth().currentUser.uid`
- Copy the result

### 3. Test It!
1. In your app, go to **Inventory**
2. Select an eBay item
3. Click **"List to Depop"** bulk action
4. Wait up to 30 seconds
5. A new tab should auto-open with the form filled!

---

## How It Works

### Automatic Mode
- Extension checks Firestore every 30 seconds
- When it finds pending listings for your user ID:
  1. Opens a new tab to Depop create page
  2. Auto-fills description and price
  3. Shows purple banner at top
  4. You review and submit manually
  5. Click "Mark as Complete" when done

### Manual Testing
If you want to test without waiting:
1. Go to `chrome://extensions`
2. Click "service worker" under the extension
3. In the console, run: `checkPendingListings()`
4. Watch the logs to see what's happening

---

## Debugging

### Check Extension Logs
1. Go to `chrome://extensions`
2. Find "Depop Auth & Automation"
3. Click "service worker" (blue link)
4. Look for logs like:
   ```
   [Background] ⏰ Checking for pending listings...
   [Background] 👤 Checking listings for userId: abc123
   [Background] 📦 Found 2 total listings in Firestore
   [Background] 🔍 Filtered: 1 pending Depop listings for user abc123
   [Background] 🚀 Found 1 pending listing(s)! Opening tab...
   ```

### Common Issues

**❌ "No userId set"**
- Solution: Open extension popup → Set your User ID

**❌ "No pending listings"**
- Solution: Go to app → Queue some items with "List to Depop"

**❌ "Filtered: 0 pending Depop listings"**
- Your userId doesn't match the queued items
- Check console logs to see what userId the extension is using
- Make sure you queued items while logged into the same account

**❌ Price shows $0.20 instead of $20**
- This is fixed in the latest deploy
- Refresh your app (Ctrl+R)
- Queue new items
- Check browser console for logs like:
  ```
  [ListToDepop] Item "...": sellingPrice=2000, ebayPrice=undefined, finalPrice=$20
  ```

---

## Price Debugging

If prices are still wrong, check the console when queuing:

```javascript
// In your app's browser console after clicking "List to Depop"
// You should see:
[ListToDepop] Item "Vintage Green Bay Packers...": sellingPrice=2000, ebayPrice=undefined, finalPrice=$20
```

If `sellingPrice` shows `20` instead of `2000`, the eBay import isn't working correctly.

---

## Success!

When working correctly, you'll see:
1. Item queued with toast notification
2. Within 30 seconds, new tab opens
3. Form is pre-filled with purple banner
4. You upload images, review, and submit
5. Click "Mark as Complete"
6. Next item auto-opens!

---

## Need Help?

1. Check extension logs (`chrome://extensions` → "service worker")
2. Check app logs (browser console F12)
3. Look for error messages in red
