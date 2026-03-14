import admin from 'firebase-admin';

admin.initializeApp({ projectId: 'closet-da8f2' });
const db = admin.firestore();

try {
  const snapshot = await db.collection('Item')
    .orderBy('createdAt', 'desc')
    .limit(1)
    .get();

  if (snapshot.empty) {
    console.log('NO ITEMS FOUND');
    process.exit(0);
  }

  const doc = snapshot.docs[0];
  const data = doc.data();
  const allFields = Object.keys(data);
  const ebayFields = allFields.filter(k => k.startsWith('ebay'));

  console.log('\n✅ MOST RECENT ITEM:');
  console.log('ID:', doc.id);
  console.log('Title:', data.title);
  console.log('Status:', data.status);
  console.log('Created:', data.createdAt ? new Date(data.createdAt._seconds * 1000).toISOString() : 'unknown');
  console.log('\n📊 FIELD COUNT:');
  console.log('Total fields:', allFields.length);
  console.log('eBay fields:', ebayFields.length);

  console.log('\n📋 ALL EBAY FIELDS:');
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

  console.log('\n🎯 KEY FIELDS CHECK:');
  console.log('✓ ebayPhotos:', Array.isArray(data.ebayPhotos) ? `${data.ebayPhotos.length} photos` : 'MISSING');
  console.log('✓ ebayItemSpecifics:', data.ebayItemSpecifics ? 'YES' : 'MISSING');
  console.log('✓ ebayFullDescription:', data.ebayFullDescription ? `${data.ebayFullDescription.length} chars` : 'MISSING');
  console.log('✓ ebayShippingInfo:', data.ebayShippingInfo ? 'YES' : 'MISSING');
  console.log('✓ ebayReturnPolicy:', data.ebayReturnPolicy ? 'YES' : 'MISSING');

} catch (err) {
  console.error('Error:', err.message);
}

process.exit(0);
