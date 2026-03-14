/**
 * Depop Debug Script
 *
 * Copy this entire script, then:
 * 1. Go to your Depop shop page (https://www.depop.com/@yourusername)
 * 2. Open DevTools (F12)
 * 3. Go to Console tab
 * 4. Paste this script and press Enter
 *
 * This will show you what data is available on the page
 */

console.log('=== DEPOP PAGE DEBUG ===\n');

// Check current URL
console.log('1. Current URL:', window.location.href);
console.log('   Path:', window.location.pathname);

// Check for __NEXT_DATA__
console.log('\n2. Checking __NEXT_DATA__...');
const nextData = document.getElementById('__NEXT_DATA__');
if (nextData) {
  try {
    const data = JSON.parse(nextData.textContent);
    console.log('   ✅ Found __NEXT_DATA__');

    // Check for user data
    const user1 = data?.props?.pageProps?.initialReduxState?.user?.user;
    const user2 = data?.props?.pageProps?.user;
    const user3 = data?.props?.initialReduxState?.user?.user;

    if (user1) console.log('   ✅ User in: props.pageProps.initialReduxState.user.user', user1.username);
    if (user2) console.log('   ✅ User in: props.pageProps.user', user2.username);
    if (user3) console.log('   ✅ User in: props.initialReduxState.user.user', user3.username);

    // Check for products
    const products1 = data?.props?.pageProps?.products;
    const products2 = data?.props?.pageProps?.shop?.products;
    const products3 = data?.props?.pageProps?.initialReduxState?.products?.products;

    if (products1) console.log('   ✅ Found', products1.length, 'products in: props.pageProps.products');
    if (products2) console.log('   ✅ Found', products2.length, 'products in: props.pageProps.shop.products');
    if (products3) console.log('   ✅ Found', products3.length, 'products in: props.pageProps.initialReduxState.products.products');

    // Show full structure
    console.log('\n   Full __NEXT_DATA__ structure:');
    console.log('   - props.pageProps keys:', Object.keys(data?.props?.pageProps || {}));
    if (data?.props?.pageProps?.initialReduxState) {
      console.log('   - initialReduxState keys:', Object.keys(data.props.pageProps.initialReduxState));
    }

  } catch (e) {
    console.error('   ❌ Failed to parse __NEXT_DATA__:', e);
  }
} else {
  console.log('   ❌ No __NEXT_DATA__ found');
}

// Check for product cards in DOM
console.log('\n3. Checking DOM for product cards...');
const testIds = document.querySelectorAll('[data-testid="product-card"]');
console.log('   [data-testid="product-card"]:', testIds.length, 'found');

const articles = document.querySelectorAll('article[class*="product"]');
console.log('   article[class*="product"]:', articles.length, 'found');

const productClasses = document.querySelectorAll('[class*="ProductCard"]');
console.log('   [class*="ProductCard"]:', productClasses.length, 'found');

const productLinks = document.querySelectorAll('a[href*="/products/"]');
console.log('   a[href*="/products/"]:', productLinks.length, 'found');

// Show first product card structure if found
if (testIds.length > 0) {
  console.log('\n   First product card structure:');
  const first = testIds[0];
  console.log('   - Has product-id?', first.getAttribute('data-product-id'));
  console.log('   - Has product-title?', first.querySelector('[data-testid="product-title"]')?.textContent);
  console.log('   - Has product-price?', first.querySelector('[data-testid="product-price"]')?.textContent);
  console.log('   - Has img?', first.querySelector('img')?.src);
  console.log('   - Has link?', first.querySelector('a')?.href);
} else if (productLinks.length > 0) {
  console.log('\n   First product link:');
  const first = productLinks[0];
  const card = first.closest('article, div[class*="product"], div[class*="Product"]');
  if (card) {
    console.log('   - Parent element:', card.tagName, card.className);
    console.log('   - Has img?', card.querySelector('img')?.src);
    console.log('   - Has price?', card.querySelector('[class*="price"], [class*="Price"]')?.textContent);
    console.log('   - Link:', first.href);
  }
}

// Check window objects
console.log('\n4. Checking window objects...');
console.log('   window.__INITIAL_STATE__:', typeof window.__INITIAL_STATE__ !== 'undefined' ? '✅ exists' : '❌ not found');
console.log('   window.__NEXT_DATA__:', typeof window.__NEXT_DATA__ !== 'undefined' ? '✅ exists' : '❌ not found');

// Check meta tags
console.log('\n5. Checking meta tags...');
const metaUser = document.querySelector('meta[property="profile:username"]');
if (metaUser) {
  console.log('   ✅ Found username in meta:', metaUser.content);
} else {
  console.log('   ❌ No username meta tag');
}

console.log('\n=== END DEBUG ===\n');
console.log('Copy all of the above output and send it back so we can fix the extension!');
