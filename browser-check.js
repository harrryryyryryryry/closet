// Copy and paste this into browser console at https://closet-da8f2.web.app
// Press F12 -> Console tab -> Paste this code

(async () => {
  const db = firebase.firestore();

  const snapshot = await db.collection('Item')
    .orderBy('createdAt', 'desc')
    .limit(1)
    .get();

  if (snapshot.empty) {
    console.log('❌ NO ITEMS FOUND');
    return;
  }

  const doc = snapshot.docs[0];
  const data = doc.data();
  const allFields = Object.keys(data);
  const ebayFields = allFields.filter(k => k.startsWith('ebay'));

  console.log('\n✅ MOST RECENT ITEM:');
  console.log('ID:', doc.id);
  console.log('Title:', data.title);
  console.log('Status:', data.status);
  console.log('Created:', data.createdAt ? data.createdAt.toDate().toISOString() : 'unknown');

  console.log('\n📊 FIELD COUNT:');
  console.log('Total fields:', allFields.length);
  console.log('eBay fields:', ebayFields.length);

  console.log('\n📋 ALL EBAY FIELDS (' + ebayFields.length + '):');
  ebayFields.sort().forEach(f => {
    const value = data[f];
    let display = '';
    if (Array.isArray(value)) {
      display = `[${value.length} items]`;
    } else if (typeof value === 'object' && value !== null) {
      display = '{object}';
    } else if (typeof value === 'string' && value.length > 50) {
      display = value.substring(0, 50) + '...';
    } else {
      display = String(value);
    }
    console.log(`  ${f}: ${display}`);
  });

  console.log('\n🎯 KEY FIELDS:');
  console.log('✓ ebayPhotos:', Array.isArray(data.ebayPhotos) ? `${data.ebayPhotos.length} photos` : '❌ MISSING');
  console.log('✓ ebayItemSpecifics:', data.ebayItemSpecifics ? '✅ YES' : '❌ MISSING');
  console.log('✓ ebayFullDescription:', data.ebayFullDescription ? `✅ ${data.ebayFullDescription.length} chars` : '❌ MISSING');
  console.log('✓ ebayShippingInfo:', data.ebayShippingInfo ? '✅ YES' : '❌ MISSING');
  console.log('✓ ebayReturnPolicy:', data.ebayReturnPolicy ? '✅ YES' : '❌ MISSING');

  console.log('\n📦 COMPLETE DATA:');
  console.log(data);
})();
