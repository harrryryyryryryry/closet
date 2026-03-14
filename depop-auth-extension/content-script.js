/**
 * Depop Content Script - Message Forwarder
 * Listens for messages from page context and forwards to background script
 */

console.log('[Depop Content Script] Loaded on:', window.location.href);

// Store captured listings
let capturedListings = [];
let capturedUsername = null;

// Extract username from URL
function extractUsernameFromUrl() {
  const path = window.location.pathname;
  const match = path.match(/^\/([^\/]+)/);
  if (match && match[1]) {
    const username = match[1];
    if (['products', 'search', 'about', 'help', 'login', 'signup'].includes(username)) {
      return null;
    }
    return username;
  }
  return null;
}

// Listen for messages from the injected page script
window.addEventListener('message', (event) => {
  if (event.source !== window) return;

  if (event.data.type === 'DEPOP_PRODUCTS_CAPTURED') {
    const { url, products } = event.data;

    console.log('[Depop Content Script] Received products from page:', products.length);
    console.log('[Depop Content Script] First product:', products[0]);

    // Extract username from URL (try both v2 and v3)
    if (!capturedUsername) {
      const urlMatch = url.match(/\/shop\/([^\/\?]+)/);
      if (urlMatch) {
        capturedUsername = urlMatch[1];
        console.log('[Depop Content Script] Extracted username:', capturedUsername);
      }
    }

    // Append products (handle pagination)
    capturedListings = capturedListings.concat(products);

    console.log('[Depop Content Script] Total captured:', capturedListings.length);

    // Forward to background script
    console.log('[Depop Content Script] Sending to background script...');
    chrome.runtime.sendMessage({
      type: 'DEPOP_LISTINGS_CAPTURED',
      username: capturedUsername,
      listings: products,
      totalCaptured: capturedListings.length
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('[Depop Content Script] Message send error:', chrome.runtime.lastError);
      } else {
        console.log('[Depop Content Script] Background response:', response);
      }
    });
  }
});

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'GET_CAPTURED_LISTINGS') {
    const username = capturedUsername || extractUsernameFromUrl();
    sendResponse({
      success: true,
      listings: capturedListings,
      username: username,
      count: capturedListings.length
    });
  } else if (message.action === 'CLEAR_CAPTURED_LISTINGS') {
    capturedListings = [];
    capturedUsername = null;
    sendResponse({ success: true });
  }
  return true;
});

console.log('[Depop Content Script] Message forwarder ready');

// ====================
// AUTO-FILL LISTING FORM
// ====================

async function autoFillListingForm() {
  // Check if we're on the create listing page
  if (!window.location.pathname.includes('/products/create')) {
    return;
  }

  console.log('[Content Script] On create listing page - checking for pending listing...');

  // Get tab ID from background
  const tabId = await new Promise((resolve) => {
    chrome.runtime.sendMessage({ action: 'GET_TAB_ID' }, (response) => {
      resolve(response?.tabId);
    });
  });

  if (!tabId) {
    console.log('[Content Script] Could not get tab ID');
    return;
  }

  // Check if there's a pending listing for this tab
  const storageKey = `pending_listing_${tabId}`;
  const result = await chrome.storage.local.get([storageKey]);
  const listing = result[storageKey];

  if (!listing) {
    console.log('[Content Script] No pending listing for this tab');
    return;
  }

  console.log('[Content Script] Found pending listing:', listing.id);
  console.log('[Content Script] Listing data:', listing.listingData);

  // Wait for form to load
  await new Promise(resolve => setTimeout(resolve, 2000));

  try {
    // 1. Fill description
    const descriptionField = document.querySelector('textarea');
    if (descriptionField) {
      descriptionField.value = listing.listingData.description;
      descriptionField.dispatchEvent(new Event('input', { bubbles: true }));
      console.log('[Content Script] ✅ Filled description');
    }

    // 2. Fill price
    const priceInput = document.querySelector('input[type="number"]');
    if (priceInput) {
      priceInput.value = listing.listingData.price.toFixed(2);
      priceInput.dispatchEvent(new Event('input', { bubbles: true }));
      console.log('[Content Script] ✅ Filled price: $' + listing.listingData.price);
    }

    // 3. Show notification banner
    showNotificationBanner(listing);

    console.log('[Content Script] ✅ Form auto-filled! Review and submit when ready.');
  } catch (error) {
    console.error('[Content Script] Error auto-filling form:', error);
  }
}

// Show notification banner
function showNotificationBanner(listing) {
  const banner = document.createElement('div');
  banner.id = 'depop-autofill-banner';
  banner.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    padding: 15px 20px;
    text-align: center;
    z-index: 999999;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    box-shadow: 0 2px 10px rgba(0,0,0,0.2);
  `;

  banner.innerHTML = `
    <div style="max-width: 800px; margin: 0 auto;">
      <strong style="font-size: 16px;">🤖 Auto-Filled Listing</strong>
      <p style="margin: 5px 0 0 0; font-size: 14px; opacity: 0.9;">
        Description and price have been filled. Review and submit when ready.
      </p>
      <button id="mark-complete-btn" style="
        margin-top: 10px;
        padding: 8px 20px;
        background: white;
        color: #667eea;
        border: none;
        border-radius: 5px;
        font-weight: 600;
        cursor: pointer;
        font-size: 14px;
      ">Mark as Complete</button>
    </div>
  `;

  document.body.insertBefore(banner, document.body.firstChild);

  // Add click handler for complete button
  document.getElementById('mark-complete-btn').addEventListener('click', async () => {
    await markListingComplete(listing.id);
    banner.remove();
  });
}

// Mark listing as completed in Firestore
async function markListingComplete(listingId) {
  const FIREBASE_PROJECT_ID = 'closet-da8f2';
  const FIRESTORE_API = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

  try {
    const updateData = {
      fields: {
        status: { stringValue: 'completed' },
        depopUrl: { stringValue: window.location.href }
      }
    };

    const url = `${FIRESTORE_API}/listingRequests/${listingId}?updateMask.fieldPaths=status&updateMask.fieldPaths=depopUrl`;

    await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updateData)
    });

    console.log('[Content Script] ✅ Marked listing as completed');

    // Show success message
    const successBanner = document.createElement('div');
    successBanner.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #10b981;
      color: white;
      padding: 15px 20px;
      border-radius: 8px;
      z-index: 999999;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      box-shadow: 0 4px 15px rgba(0,0,0,0.2);
    `;
    successBanner.textContent = '✅ Listing marked as complete!';
    document.body.appendChild(successBanner);

    setTimeout(() => successBanner.remove(), 3000);
  } catch (error) {
    console.error('[Content Script] Error marking complete:', error);
  }
}

// Run auto-fill when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoFillListingForm);
} else {
  autoFillListingForm();
}

// Also listen for background messages to trigger auto-fill
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'AUTO_FILL_LISTING') {
    autoFillListingForm();
    sendResponse({ success: true });
  }
  return true;
});
