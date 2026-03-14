import admin from 'firebase-admin';

// Initialize Firebase Admin
try {
  admin.initializeApp({
    projectId: 'closet-da8f2'
  });
} catch (err) {
  // Already initialized
}

const db = admin.firestore();

try {
  // Get the most recent item with eBay data
  const snapshot = await db.collection('Item')
    .where('ebayListingId', '!=', null)
    .orderBy('ebayListingId')
    .orderBy('createdAt', 'desc')
    .limit(1)
    .get();

  if (snapshot.empty) {
    console.log('❌ No items with eBay data found');
    process.exit(0);
  }

  const doc = snapshot.docs[0];
  const data = doc.data();

  // Get all eBay fields
  const ebayFields = Object.keys(data).filter(k => k.startsWith('ebay'));
  const allFields = Object.keys(data);

  console.log('✅ MOST RECENT IMPORTED ITEM\n');
  console.log(`Document ID: ${doc.id}`);
  console.log(`Title: ${data.title}`);
  console.log(`Status: ${data.status}`);
  console.log(`Created: ${data.createdAt?.toDate?.() || 'N/A'}`);
  console.log(`\nTOTAL FIELDS: ${allFields.length}`);
  console.log(`eBay FIELDS: ${ebayFields.length}\n`);

  // List all eBay fields with sample values
  console.log('=== eBay FIELDS CAPTURED ===\n');
  ebayFields.sort().forEach(field => {
    let value = data[field];
    let display = '';

    if (value === null || value === undefined) {
      display = 'null/undefined';
    } else if (Array.isArray(value)) {
      display = `Array(${value.length})`;
      if (value.length > 0 && value.length <= 3) {
        display += ` - ${JSON.stringify(value).substring(0, 60)}`;
      }
    } else if (typeof value === 'object') {
      const keys = Object.keys(value);
      display = `Object(${keys.length} keys)`;
      if (keys.length <= 5) {
        display += ` - ${keys.join(', ')}`;
      }
    } else if (typeof value === 'string') {
      display = value.length > 50 ? value.substring(0, 50) + '...' : value;
    } else {
      display = String(value);
    }

    console.log(`  ✓ ${field}: ${display}`);
  });

  // Check for specific important fields
  console.log('\n=== KEY FIELD CHECK ===\n');
  const keyFields = [
    'ebayListingId',
    'ebayFullTitle',
    'ebayFullDescription',
    'ebayPhotos',
    'ebayAllImages',
    'ebayItemSpecifics',
    'ebayShippingInfo',
    'ebayReturnPolicy',
    'ebayCondition',
    'ebayPrice',
    'ebayQuantity'
  ];

  keyFields.forEach(field => {
    const hasField = field in data;
    const value = data[field];
    let status = hasField ? '✓' : '✗';
    let info = '';

    if (hasField) {
      if (Array.isArray(value)) {
        info = `Array(${value.length})`;
      } else if (typeof value === 'object' && value !== null) {
        info = `Object(${Object.keys(value).length} keys)`;
      } else if (typeof value === 'string') {
        info = `"${value.substring(0, 30)}${value.length > 30 ? '...' : ''}"`;
      } else {
        info = String(value);
      }
    } else {
      info = 'MISSING';
    }

    console.log(`  ${status} ${field}: ${info}`);
  });

  // Show photo details if present
  if (data.ebayPhotos && Array.isArray(data.ebayPhotos)) {
    console.log('\n=== PHOTO BACKUP DETAILS ===\n');
    console.log(`  Total photos: ${data.ebayPhotos.length}`);
    data.ebayPhotos.slice(0, 3).forEach((photo, i) => {
      console.log(`  Photo ${i + 1}:`);
      console.log(`    eBay URL: ${photo.ebayUrl?.substring(0, 60)}...`);
      console.log(`    Firebase URL: ${photo.firebaseStorageUrl ? 'YES ✓' : 'NO ✗'}`);
      console.log(`    Primary: ${photo.isPrimary ? 'YES' : 'NO'}`);
    });
  }

} catch (err) {
  console.error('Error:', err.message);
  console.error(err.stack);
}

process.exit(0);
