/**
 * Cleanup script to delete broken items (empty titles) from Firestore
 * Run with: node scripts/cleanup-broken-items.js
 */

const admin = require('firebase-admin');

// Initialize Firebase Admin with application default credentials
admin.initializeApp({
  projectId: 'closet-da8f2'
});

const db = admin.firestore();

async function deleteBrokenItems() {
  console.log('Querying for items with empty titles...');

  const snapshot = await db.collection('Item')
    .where('title', '==', '')
    .get();

  console.log(`Found ${snapshot.size} broken items to delete`);

  if (snapshot.size === 0) {
    console.log('No broken items found!');
    return;
  }

  let batch = db.batch();
  let count = 0;
  let batchCount = 0;

  for (const doc of snapshot.docs) {
    batch.delete(doc.ref);
    count++;
    batchCount++;

    // Firestore batch limit is 500
    if (batchCount >= 500) {
      console.log(`Committing batch... (${count} items deleted so far)`);
      await batch.commit();
      batch = db.batch();
      batchCount = 0;
    }
  }

  // Commit remaining
  if (batchCount > 0) {
    await batch.commit();
  }

  console.log(`\n✅ Successfully deleted ${count} broken items!`);
}

deleteBrokenItems()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
