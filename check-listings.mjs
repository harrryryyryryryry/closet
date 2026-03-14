import https from 'https';

const FIREBASE_PROJECT_ID = 'closet-da8f2';
const FIRESTORE_API = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

console.log('Checking listingRequests...\n');

https.get(`${FIRESTORE_API}/listingRequests`, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    try {
      const result = JSON.parse(data);

      if (!result.documents) {
        console.log('No listing requests found');
        return;
      }

      console.log(`Found ${result.documents.length} listing request(s):\n`);

      result.documents.forEach(doc => {
        const id = doc.name.split('/').pop();
        const status = doc.fields.status?.stringValue;
        const platform = doc.fields.platform?.stringValue;
        const userId = doc.fields.userId?.stringValue;
        const error = doc.fields.error?.stringValue;
        const description = doc.fields.listingData?.mapValue?.fields?.description?.stringValue;

        console.log(`ID: ${id}`);
        console.log(`Status: ${status}`);
        console.log(`Platform: ${platform}`);
        console.log(`UserId: ${userId}`);
        console.log(`Description: ${description?.substring(0, 50)}...`);
        if (error) console.log(`Error: ${error}`);
        console.log('---');
      });
    } catch (err) {
      console.error('Error:', err.message);
      console.log('Raw response:', data.substring(0, 500));
    }
  });
}).on('error', (err) => {
  console.error('Request error:', err.message);
});
