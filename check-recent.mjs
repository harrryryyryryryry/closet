import admin from 'firebase-admin';
admin.initializeApp({ projectId: 'closet-da8f2' });
const db = admin.firestore();

const snapshot = await db.collection('Item')
  .where('user_uuid', '==', '5wcAqKZyNNhlUIALqYWv0FSeZyN2')
  .orderBy('createdAt', 'desc')
  .limit(3)
  .get();

if (snapshot.empty) {
  console.log('No items');
  process.exit(0);
}

snapshot.forEach((doc, i) => {
  const data = doc.data();
  const ebayFields = Object.keys(data).filter(k => k.startsWith('ebay'));
  const created = data.createdAt ? new Date(data.createdAt._seconds * 1000).toISOString() : 'unknown';

  console.log(`\n${i+1}. ${doc.id}`);
  console.log(`   Title: ${data.title}`);
  console.log(`   Created: ${created}`);
  console.log(`   eBay fields: ${ebayFields.length}`);
  console.log(`   Description: ${data.ebayFullDescription ? data.ebayFullDescription.length + ' chars' : 'EMPTY'}`);
  console.log(`   Item Specifics: ${Object.keys(data.ebayItemSpecifics || {}).length} keys`);
  console.log(`   Photos: ${(data.ebayPhotos || []).length} backed up`);
});

process.exit(0);
