# Depop Integration Quickstart

Get the Depop extension running in under 2 minutes.

## Immediate Next Steps

1. **Load the extension**: Open `chrome://extensions/` → Enable Developer Mode (top-right) → Click "Load unpacked" → Select `depop-auth-extension` folder
2. **Verify installation**: Extension icon appears in toolbar, no errors shown on chrome://extensions/
3. **Configure Firebase**: Add your Firebase credentials to `depop-auth-extension/firebase-config.js`
4. **Log into Depop**: Visit depop.com and log in with your account
5. **Check the popup**: Click the extension icon to verify cookies were captured

## Extension Reload

After making code changes, reload the extension:

1. Go to `chrome://extensions/`
2. Find "Depop Auth & Automation"
3. Click the refresh icon in bottom-right
4. Close and reopen the Depop website tab

## 5-Step Test Workflow

1. **Click extension icon** on depop.com toolbar
2. **View popup** - Should show "Cookies captured: X items"
3. **Toggle auto-sync** - Enable Firebase sync in extension options
4. **Check Firebase** - Verify cookies appear in Firestore under `/depop_sessions`
5. **Export cookies** - Click "Copy to Clipboard" to verify JSON format

## Expected Output

Success looks like:

- Extension popup shows cookie count (e.g., "Cookies captured: 32 items")
- Firebase console shows new document in `/depop_sessions` collection
- Copied JSON contains: `access_token`, `user_id`, `external_id`
- No JavaScript errors in Chrome DevTools

## Troubleshooting

**Extension not showing in toolbar**
- Verify Developer Mode is enabled on chrome://extensions/
- Check for errors next to the extension
- Delete and reload the extension folder

**Cookies not capturing**
- Must be logged into depop.com
- Check DevTools Console for JavaScript errors
- Verify content-script.js loaded (DevTools → Sources → Content scripts)

**Firebase sync failing**
- Verify credentials in `firebase-config.js`
- Check Firebase rules allow write access
- Verify network connectivity to firebaseio.com

---

**Need help?** Check `depop-auth-extension/README.md` for detailed documentation.
