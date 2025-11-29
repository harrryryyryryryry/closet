#!/usr/bin/env node

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// Initialize Firebase Admin
admin.initializeApp({
  projectId: 'closet-da8f2'
});

const db = admin.firestore();

async function deleteBrokenItems() {
  console.log('🗑️  Deleting broken items with empty titles...\n');

  try {
    // Query for all items with empty titles
    console.log('📊 Querying items with empty titles...');
    const snapshot = await db.collection('Item')
      .where('title', '==', '')
      .get();

    console.log(`✅ Found ${snapshot.size} broken items to delete\n`);

    if (snapshot.empty) {
      console.log('✨ No broken items found!');
      process.exit(0);
    }

    // Delete in batches of 500
    const batchSize = 500;
    let deleted = 0;
    let batch = db.batch();
    let count = 0;

    console.log('🔄 Deleting in batches of 500...\n');

    for (const doc of snapshot.docs) {
      batch.delete(doc.ref);
      count++;

      if (count >= batchSize) {
        await batch.commit();
        deleted += count;
        const progress = Math.round((deleted / snapshot.size) * 100);
        console.log(`   ✓ Deleted ${deleted}/${snapshot.size} items (${progress}%)`);
        batch = db.batch();
        count = 0;
      }
    }

    // Commit remaining
    if (count > 0) {
      await batch.commit();
      deleted += count;
    }

    console.log(`\n✨ Done! Deleted ${deleted} broken items total`);
    process.exit(0);

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

deleteBrokenItems();
