// Browser console diagnostic script
// Copy and paste this into your browser console while on the app

(async function debugItems() {
  console.log('🔍 CHECKING ITEM DATA...\n');

  // Get Firestore instance
  const { getFirestore, collection, query, limit, getDocs } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js');
  const db = getFirestore();

  // Query first 5 items
  const itemsRef = collection(db, 'Item');
  const q = query(itemsRef, limit(5));
  const snapshot = await getDocs(q);

  snapshot.forEach((doc, index) => {
    const data = doc.data();
    console.log(`\n📦 Item ${index + 1}: ${data.name || 'Unnamed'}`);
    console.log('─────────────────────────────');

    // Check price fields
    console.log('💰 PRICES:');
    console.log('  manualPriceCents:', data.manualPriceCents !== undefined ? `$${(data.manualPriceCents / 100).toFixed(2)}` : '❌ NOT SET');
    console.log('  sellingPrice:', data.sellingPrice !== undefined ? `$${data.sellingPrice.toFixed(2)}` : '❌ NOT SET');
    console.log('  ebayPrice:', data.ebayPrice !== undefined ? `$${(data.ebayPrice / 100).toFixed(2)}` : '❌ NOT SET');

    // Check image fields
    console.log('\n🖼️ IMAGES:');
    console.log('  imageUrl:', data.imageUrl ? '✅ ' + data.imageUrl.substring(0, 50) + '...' : '❌ NOT SET');
    console.log('  ebayPhotos:', data.ebayPhotos ? `✅ ${data.ebayPhotos.length} photos` : '❌ NOT SET');
    console.log('  ebayPrimaryImage:', data.ebayPrimaryImage ? '✅ ' + data.ebayPrimaryImage.substring(0, 50) + '...' : '❌ NOT SET');

    // Check what the display logic would show
    let displayPrice = 0;
    if (data.manualPriceCents > 0) displayPrice = data.manualPriceCents / 100;
    else if (data.sellingPrice > 0) displayPrice = data.sellingPrice;
    else if (data.ebayPrice > 0) displayPrice = data.ebayPrice / 100;

    console.log('\n✨ WOULD DISPLAY:');
    console.log('  Price:', displayPrice > 0 ? `$${displayPrice.toFixed(2)}` : '❌ $0.00');

    let hasImage = !!(data.imageUrl || (data.ebayPhotos && data.ebayPhotos.length > 0) || data.ebayPrimaryImage);
    console.log('  Image:', hasImage ? '✅ YES' : '❌ NO IMAGE');
  });

  console.log('\n\n✅ Diagnostic complete!');
  console.log('If prices show $0 or images are missing, the data needs to be fixed in Firestore.');
})();
