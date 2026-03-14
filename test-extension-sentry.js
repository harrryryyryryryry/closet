/**
 * Manual test to trigger Sentry error from extension
 *
 * Instructions:
 * 1. Install the updated extension
 * 2. Open extension popup
 * 3. Open DevTools console
 * 4. Paste this code to trigger a test error:
 */

// Test 1: Trigger a direct error
console.error(new Error('[TEST] This is a test error from the extension'));

// Test 2: Trigger an unhandled exception
setTimeout(() => {
  throw new Error('[TEST] Unhandled test exception');
}, 100);

// Test 3: Send a custom message
if (typeof Sentry !== 'undefined') {
  Sentry.captureMessage('[TEST] Manual Sentry test from extension', 'warning');
  console.log('✅ Test messages sent to Sentry');
} else {
  console.error('❌ Sentry not available');
}
