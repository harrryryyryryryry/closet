import https from 'https';

const FIREBASE_PROJECT_ID = 'closet-da8f2';
const FIRESTORE_API = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

console.log('Checking Firestore for Depop listings data...\n');

https.get(`${FIRESTORE_API}/marketplaceData`, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    try {
      const result = JSON.parse(data);

      if (!result.documents) {
        console.log('❌ No marketplaceData found in Firestore');
        return;
      }

      console.log(`✅ Found ${result.documents.length} marketplace document(s):\n`);

      result.documents.forEach(doc => {
        const username = doc.name.split('/').pop();
        const hasListings = doc.fields && doc.fields.listings;
        const listingCount = hasListings ?
          doc.fields.listings.arrayValue?.values?.length || 0 : 0;

        // Check if there's pricing data in first listing
        let hasPricing = false;
        if (listingCount > 0) {
          const firstListing = doc.fields.listings.arrayValue.values[0];
          hasPricing = !!firstListing.mapValue?.fields?.pricing;
        }

        console.log(`Username: ${username}`);
        console.log(`Listings saved: ${hasListings ? 'Yes' : 'No'}`);
        console.log(`Listing count: ${listingCount}`);
        console.log(`Has pricing data: ${hasPricing}`);
        console.log('---');
      });
    } catch (err) {
      console.error('Parse error:', err.message);
      console.log('\nRaw response:', data.substring(0, 500));
    }
  });
}).on('error', (err) => {
  console.error('Request error:', err.message);
});
