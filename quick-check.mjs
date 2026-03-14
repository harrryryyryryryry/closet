import admin from 'firebase-admin';
admin.initializeApp({ projectId: 'closet-da8f2' });
const db = admin.firestore();
const snapshot = await db.collection('Item').orderBy('createdAt', 'desc').limit(1).get();
if (snapshot.empty) { console.log('NO ITEMS'); process.exit(0); }
const doc = snapshot.docs[0];
const data = doc.data();
const ebayFields = Object.keys(data).filter(k => k.startsWith('ebay'));
console.log('RECENT ITEM:');
console.log('Title:', data.title);
console.log('Status:', data.status);
console.log('Total fields:', Object.keys(data).length);
console.log('eBay fields:', ebayFields.length);
console.log('eBay fields:', ebayFields);
console.log('Has ebayPhotos:', data.ebayPhotos ? data.ebayPhotos.length : 0);
console.log('Has ebayItemSpecifics:', !!data.ebayItemSpecifics);
console.log('Has ebayFullDescription:', !!data.ebayFullDescription);
process.exit(0);
