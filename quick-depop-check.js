// Quick Depop Diagnostic - Paste this in console (F12) on any Depop profile page

(function() {
  console.clear();
  console.log('=== QUICK DEPOP CHECK ===\n');

  // Check __NEXT_DATA__
  const nextData = document.getElementById('__NEXT_DATA__');
  if (nextData) {
    const data = JSON.parse(nextData.textContent);
    console.log('1. __NEXT_DATA__ structure:');
    console.log('   props.pageProps keys:', Object.keys(data?.props?.pageProps || {}));

    // Check all possible product locations
    const p1 = data?.props?.pageProps?.products;
    const p2 = data?.props?.pageProps?.shop?.products;
    const p3 = data?.props?.pageProps?.initialReduxState?.products?.products;

    if (p1) console.log('   ✅ Found', p1.length, 'products at: props.pageProps.products');
    if (p2) console.log('   ✅ Found', p2.length, 'products at: props.pageProps.shop.products');
    if (p3) console.log('   ✅ Found', p3.length, 'products at: props.pageProps.initialReduxState.products.products');

    if (!p1 && !p2 && !p3) {
      console.log('   ❌ No products found in __NEXT_DATA__');
      console.log('   Full pageProps:', data?.props?.pageProps);
    }
  } else {
    console.log('1. ❌ No __NEXT_DATA__ found');
  }

  // Check DOM
  console.log('\n2. DOM selectors:');
  console.log('   [data-testid="product-card"]:', document.querySelectorAll('[data-testid="product-card"]').length);
  console.log('   article[class*="product"]:', document.querySelectorAll('article[class*="product"]').length);
  console.log('   [class*="ProductCard"]:', document.querySelectorAll('[class*="ProductCard"]').length);
  console.log('   a[href*="/products/"]:', document.querySelectorAll('a[href*="/products/"]').length);

  // Find any product-related elements
  console.log('\n3. Looking for product elements...');
  const articles = document.querySelectorAll('article');
  console.log('   Total <article> tags:', articles.length);

  if (articles.length > 0) {
    console.log('   First article classes:', articles[0].className);
  }

  // Check for product links
  const productLinks = document.querySelectorAll('a[href*="/products/"]');
  if (productLinks.length > 0) {
    console.log('   ✅ Found', productLinks.length, 'product links');
    console.log('   First link:', productLinks[0].href);

    const parent = productLinks[0].closest('article, div, li');
    if (parent) {
      console.log('   Parent element:', parent.tagName, parent.className);
    }
  }

  console.log('\n=== END CHECK ===');
  console.log('Copy all output above and send to developer');
})();
