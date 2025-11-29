const admin = require('firebase-admin');

// Initialize with application default credentials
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

  if (snapshot.empty) {
    console.log('No broken items found!');
    process.exit(0);
  }

  // Delete in batches of 500 (Firestore limit)
  const batchSize = 500;
  let deleted = 0;
  let batch = db.batch();
  let count = 0;

  for (const doc of snapshot.docs) {
    batch.delete(doc.ref);
    count++;

    if (count >= batchSize) {
      await batch.commit();
      deleted += count;
      console.log(`Deleted ${deleted} / ${snapshot.size}`);
      batch = db.batch();
      count = 0;
    }
  }

  // Commit any remaining
  if (count > 0) {
    await batch.commit();
    deleted += count;
  }

  console.log(`\n✅ Done! Deleted ${deleted} broken items total`);
}

deleteBrokenItems()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
