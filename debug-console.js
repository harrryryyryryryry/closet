// Run this in the browser console to diagnose issues

console.log('🔍 DIAGNOSTIC STARTING...\n');

// Check Firebase connection
try {
  const { getFirestore, collection, getDocs, query, limit } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js');
  const db = getFirestore();

  console.log('✅ Firebase connected');

  // Get sample items
  const itemsRef = collection(db, 'Item');
  const q = query(itemsRef, limit(3));
  const snapshot = await getDocs(q);

  console.log(`\n📦 Found ${snapshot.size} items in Firestore\n`);

  snapshot.forEach((doc, i) => {
    const data = doc.data();
    console.log(`Item ${i + 1}:`);
    console.log('  ID:', doc.id);
    console.log('  Name:', data.name || 'NO NAME');
    console.log('  manualPriceCents:', data.manualPriceCents || 'NOT SET');
    console.log('  sellingPrice:', data.sellingPrice || 'NOT SET');
    console.log('  ebayPrice:', data.ebayPrice || 'NOT SET');
    console.log('  imageUrl:', data.imageUrl ? 'YES' : 'NO');
    console.log('  ebayPhotos:', data.ebayPhotos ? `${data.ebayPhotos.length} photos` : 'NO');
    console.log('  ---');
  });

} catch (error) {
  console.error('❌ Firebase error:', error.message);
}

// Check for errors in window
console.log('\n🔍 Checking for window errors...');
if (window.performance && window.performance.getEntriesByType) {
  const resources = window.performance.getEntriesByType('resource');
  const failed = resources.filter(r => r.responseStatus >= 400);
  if (failed.length > 0) {
    console.log(`❌ ${failed.length} failed resources:`);
    failed.forEach(r => console.log('  -', r.name, '→', r.responseStatus));
  } else {
    console.log('✅ No failed resources detected');
  }
}

console.log('\n✅ DIAGNOSTIC COMPLETE');
