# Depop Cookie Capture Extension - Simplified Plan

## OVERVIEW

Build a Chrome Extension (Manifest V3) that:
1. ✅ Captures authentication cookies when users log into depop.com
2. ✅ Stores cookies securely in chrome.storage.local
3. ✅ Provides UI to view/test/clear cookies
4. ✅ Enables reuse for automated web requests

**IMPORTANT**: Depop has NO official API. This extension captures **website session cookies** for web automation/scraping.

---

## WHAT WE KNOW (Confirmed via Research)

### Chrome Extension Capabilities ✅
- **Can access httpOnly cookies**: YES (via chrome.cookies API)
- **Can access secure cookies**: YES
- **Works in Manifest V3**: YES (from service workers)
- **Required permissions**: `"cookies"` + `"host_permissions"`

### Depop Authentication
- **No official API**: Confirmed by user
- **Uses website cookies**: For session management
- **Cookie names**: UNKNOWN (needs manual inspection via DevTools)

---

## STEP-BY-STEP BUILD PLAN

### STEP 1: Manual Cookie Inspection (YOU MUST DO THIS FIRST)

Before writing any code, open Chrome DevTools:

1. Go to https://www.depop.com
2. Open DevTools (F12) → **Application** tab → **Cookies**
3. Clear all Depop cookies
4. **Log in** to your Depop account
5. **Document every cookie** that appears:

```
Cookie Name: _________
Value: (first 10 chars): _________
Domain: _________
Path: _________
HttpOnly: YES / NO
Secure: YES / NO
SameSite: _________
Expires: _________
```

**Why this matters**: We need to know which cookies to capture and their attributes.

---

### STEP 2: Create Extension Structure

```
depop-auth-extension/
├── manifest.json
├── background.js          # Service worker
├── popup.html            # Extension popup UI
├── popup.js              # Popup logic
└── styles.css            # UI styling
```

---

### STEP 3: manifest.json

```json
{
  "manifest_version": 3,
  "name": "Depop Auth Cookie Capture",
  "version": "1.0.0",
  "description": "Captures Depop authentication cookies for reuse",

  "permissions": [
    "cookies",
    "storage"
  ],

  "host_permissions": [
    "*://*.depop.com/*"
  ],

  "background": {
    "service_worker": "background.js"
  },

  "action": {
    "default_popup": "popup.html",
    "default_title": "Depop Auth"
  }
}
```

---

### STEP 4: background.js (Service Worker)

```javascript
// Listen for cookie changes on Depop domain
chrome.cookies.onChanged.addListener(async (changeInfo) => {
  const cookie = changeInfo.cookie;

  // Only process Depop cookies
  if (!cookie.domain.includes('depop.com')) return;

  console.log('Depop cookie changed:', cookie.name, changeInfo.removed ? 'REMOVED' : 'SET');

  if (!changeInfo.removed) {
    await storeCookie(cookie);
  }
});

// On extension install, capture existing cookies
chrome.runtime.onInstalled.addListener(async () => {
  console.log('Extension installed, capturing existing Depop cookies...');
  const cookies = await chrome.cookies.getAll({ domain: '.depop.com' });

  for (const cookie of cookies) {
    await storeCookie(cookie);
  }

  console.log(`Captured ${cookies.length} cookies`);
});

// Store cookie in chrome.storage.local
async function storeCookie(cookie) {
  const key = `depop_cookie_${cookie.name}`;

  await chrome.storage.local.set({
    [key]: {
      name: cookie.name,
      value: cookie.value,
      domain: cookie.domain,
      path: cookie.path,
      expirationDate: cookie.expirationDate,
      httpOnly: cookie.httpOnly,
      secure: cookie.secure,
      sameSite: cookie.sameSite,
      captured_at: new Date().toISOString()
    }
  });

  console.log('Stored cookie:', cookie.name);
}

// Message handler for popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getCookies') {
    getCookies().then(sendResponse);
    return true; // Keep channel open for async response
  }

  if (message.action === 'clearCookies') {
    clearStoredCookies().then(sendResponse);
    return true;
  }

  if (message.action === 'testAuth') {
    testAuthentication().then(sendResponse);
    return true;
  }
});

// Get all stored cookies
async function getCookies() {
  const storage = await chrome.storage.local.get(null);
  const cookies = {};

  for (const [key, value] of Object.entries(storage)) {
    if (key.startsWith('depop_cookie_')) {
      cookies[value.name] = value;
    }
  }

  return cookies;
}

// Clear stored cookies
async function clearStoredCookies() {
  const storage = await chrome.storage.local.get(null);
  const keysToRemove = Object.keys(storage).filter(key => key.startsWith('depop_cookie_'));

  await chrome.storage.local.remove(keysToRemove);
  return { cleared: keysToRemove.length };
}

// Test if cookies work for authentication
async function testAuthentication() {
  try {
    // Make a test request to Depop that requires auth
    const response = await fetch('https://www.depop.com/', {
      credentials: 'include' // Include cookies
    });

    const text = await response.text();

    // Check if we're logged in (look for user-specific content)
    // This is a simple check - adjust based on actual Depop HTML
    const isLoggedIn = text.includes('logout') || text.includes('profile');

    return {
      success: true,
      authenticated: isLoggedIn,
      status: response.status
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}
```

---

### STEP 5: popup.html

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div class="container">
    <h1>Depop Auth</h1>

    <div class="status" id="status">
      <span id="statusIcon">⚪</span>
      <span id="statusText">Unknown</span>
    </div>

    <div class="actions">
      <button id="captureBtn">📸 Capture Cookies Now</button>
      <button id="testBtn">🧪 Test Authentication</button>
      <button id="clearBtn">🗑️ Clear Stored Cookies</button>
    </div>

    <div class="cookies-list">
      <h3>Stored Cookies:</h3>
      <div id="cookiesList">Loading...</div>
    </div>

    <div class="info">
      <p><small>Last updated: <span id="lastUpdate">Never</span></small></p>
    </div>
  </div>

  <script src="popup.js"></script>
</body>
</html>
```

---

### STEP 6: popup.js

```javascript
// Update UI when popup opens
document.addEventListener('DOMContentLoaded', async () => {
  await updateUI();

  // Button handlers
  document.getElementById('captureBtn').addEventListener('click', captureCookies);
  document.getElementById('testBtn').addEventListener('click', testAuth);
  document.getElementById('clearBtn').addEventListener('click', clearCookies);
});

// Update UI with current state
async function updateUI() {
  const cookies = await chrome.runtime.sendMessage({ action: 'getCookies' });

  // Update cookie list
  const cookiesList = document.getElementById('cookiesList');
  const cookieCount = Object.keys(cookies).length;

  if (cookieCount === 0) {
    cookiesList.innerHTML = '<p class="empty">No cookies captured yet. Log into Depop!</p>';
    updateStatus('⚪', 'Not logged in');
  } else {
    let html = '<ul>';
    for (const [name, data] of Object.entries(cookies)) {
      const expired = data.expirationDate && (data.expirationDate * 1000 < Date.now());
      html += `
        <li>
          <strong>${name}</strong>
          ${data.httpOnly ? '<span class="badge">HttpOnly</span>' : ''}
          ${data.secure ? '<span class="badge">Secure</span>' : ''}
          ${expired ? '<span class="badge expired">Expired</span>' : ''}
          <br><small>Captured: ${new Date(data.captured_at).toLocaleString()}</small>
        </li>
      `;
    }
    html += '</ul>';
    cookiesList.innerHTML = html;

    updateStatus('🟢', `${cookieCount} cookies stored`);
    document.getElementById('lastUpdate').textContent = new Date().toLocaleString();
  }
}

// Update status indicator
function updateStatus(icon, text) {
  document.getElementById('statusIcon').textContent = icon;
  document.getElementById('statusText').textContent = text;
}

// Capture cookies manually
async function captureCookies() {
  updateStatus('⏳', 'Capturing...');

  const cookies = await chrome.cookies.getAll({ domain: '.depop.com' });

  // Store each cookie
  for (const cookie of cookies) {
    await chrome.storage.local.set({
      [`depop_cookie_${cookie.name}`]: {
        name: cookie.name,
        value: cookie.value,
        domain: cookie.domain,
        path: cookie.path,
        expirationDate: cookie.expirationDate,
        httpOnly: cookie.httpOnly,
        secure: cookie.secure,
        sameSite: cookie.sameSite,
        captured_at: new Date().toISOString()
      }
    });
  }

  updateStatus('✅', `Captured ${cookies.length} cookies`);
  await updateUI();
}

// Test authentication
async function testAuth() {
  updateStatus('⏳', 'Testing...');

  const result = await chrome.runtime.sendMessage({ action: 'testAuth' });

  if (result.success) {
    if (result.authenticated) {
      updateStatus('✅', 'Authenticated!');
    } else {
      updateStatus('❌', 'Not authenticated');
    }
  } else {
    updateStatus('❌', `Error: ${result.error}`);
  }
}

// Clear stored cookies
async function clearCookies() {
  if (!confirm('Clear all stored Depop cookies?')) return;

  updateStatus('⏳', 'Clearing...');

  const result = await chrome.runtime.sendMessage({ action: 'clearCookies' });
  updateStatus('✅', `Cleared ${result.cleared} cookies`);

  await updateUI();
}
```

---

### STEP 7: styles.css

```css
body {
  width: 400px;
  min-height: 300px;
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 14px;
}

.container {
  padding: 20px;
}

h1 {
  margin: 0 0 15px 0;
  font-size: 20px;
  color: #333;
}

.status {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: #f5f5f5;
  border-radius: 8px;
  margin-bottom: 15px;
}

#statusIcon {
  font-size: 20px;
}

#statusText {
  font-weight: 500;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 20px;
}

button {
  padding: 10px 15px;
  border: none;
  border-radius: 6px;
  background: #007bff;
  color: white;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s;
}

button:hover {
  background: #0056b3;
}

#clearBtn {
  background: #dc3545;
}

#clearBtn:hover {
  background: #c82333;
}

.cookies-list {
  border-top: 1px solid #ddd;
  padding-top: 15px;
}

.cookies-list h3 {
  margin: 0 0 10px 0;
  font-size: 16px;
}

.cookies-list ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.cookies-list li {
  padding: 10px;
  background: #f8f9fa;
  border-radius: 6px;
  margin-bottom: 8px;
}

.badge {
  display: inline-block;
  padding: 2px 6px;
  background: #28a745;
  color: white;
  border-radius: 3px;
  font-size: 11px;
  margin-left: 5px;
}

.badge.expired {
  background: #ffc107;
  color: #000;
}

.empty {
  color: #666;
  font-style: italic;
}

.info {
  margin-top: 15px;
  padding-top: 15px;
  border-top: 1px solid #ddd;
  color: #666;
  text-align: center;
}
```

---

## TESTING INSTRUCTIONS

### 1. Load Extension
1. Open Chrome → `chrome://extensions/`
2. Enable "Developer mode" (top right)
3. Click "Load unpacked"
4. Select the `depop-auth-extension/` folder

### 2. Test Cookie Capture
1. Navigate to https://www.depop.com
2. Log in to your account
3. Open the extension popup (click icon)
4. Should see cookies automatically captured
5. Or click "Capture Cookies Now" button

### 3. Verify Storage
1. Go to `chrome://extensions/`
2. Find your extension → click "Details"
3. Scroll down → "Inspect views: service worker"
4. Console should show: `Stored cookie: [name]`
5. Check Application tab → Storage → Local Storage → Extension ID

### 4. Test Authentication
1. Click "Test Authentication" in popup
2. Should show "Authenticated!" if logged in
3. Should show "Not authenticated" if logged out

---

## USING THE COOKIES IN EXTERNAL SCRIPTS

Once cookies are captured, you can use them in Node.js/Python scripts:

### Option 1: Export Cookies Manually

Add to popup.js:
```javascript
async function exportCookies() {
  const cookies = await chrome.runtime.sendMessage({ action: 'getCookies' });
  const json = JSON.stringify(cookies, null, 2);

  // Copy to clipboard
  navigator.clipboard.writeText(json);
  alert('Cookies copied to clipboard!');
}
```

### Option 2: Use chrome.storage API

External scripts can read chrome.storage if they have the extension ID:
```javascript
// In external script (with extension ID)
chrome.storage.local.get(null, (data) => {
  console.log(data);
});
```

### Option 3: Simple HTTP Server (Advanced)

Add a local server to background.js that serves cookies via HTTP:
```javascript
// Requires additional permissions
// Use chrome.declarativeNetRequest or native messaging
```

---

## SECURITY WARNINGS

⚠️ **IMPORTANT**:
1. **Cookies are stored in plaintext** - chrome.storage.local is NOT encrypted
2. **Other extensions can access storage** if they request permission
3. **Malware could steal cookies** from storage
4. **Account could be compromised** if cookies leaked

**Mitigations**:
- Only use on trusted computers
- Clear cookies when done
- Don't share extension folder
- Consider adding encryption layer (advanced)

---

## LEGAL DISCLAIMER

⚠️ Using this extension may violate Depop's Terms of Service.

**Only use for**:
- Personal automation
- Educational purposes
- Testing your own account

**DO NOT**:
- Scrape Depop at scale
- Violate rate limits
- Access other users' accounts
- Redistribute extension publicly

---

## TROUBLESHOOTING

### "No cookies captured"
- Make sure you're logged into Depop
- Check extension has host_permissions for `*://*.depop.com/*`
- Check service worker console for errors

### "Permission denied"
- Verify manifest.json has correct permissions
- Reload extension after changes

### "Cookies not working in requests"
- Check cookies haven't expired
- Verify domain/path attributes match
- Some cookies may be httpOnly (can't set via document.cookie)

---

## NEXT STEPS

After basic extension works:

1. **Add refresh logic** - Auto-refresh when cookies expire
2. **Add encryption** - Encrypt stored cookies
3. **Add export feature** - Export cookies to JSON/CSV
4. **Add import feature** - Import cookies from file
5. **Add bulk actions** - Clear, refresh all at once

---

## QUESTIONS?

Before building, make sure you:
- [ ] Inspected Depop cookies in DevTools
- [ ] Documented cookie names and attributes
- [ ] Understand Chrome Extension permissions
- [ ] Read security warnings
- [ ] Understand legal implications

Ready to start building? Begin with **STEP 1: Manual Cookie Inspection**!
