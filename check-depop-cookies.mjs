import https from 'https';

const FIREBASE_PROJECT_ID = 'closet-da8f2';
const FIRESTORE_API = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

console.log('Checking Depop cookies in Firestore...\n');

https.get(`${FIRESTORE_API}/depop_cookies`, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    try {
      const result = JSON.parse(data);

      if (!result.documents) {
        console.log('❌ No Depop cookies found in Firestore');
        console.log('\n📋 To connect Depop:');
        console.log('   1. Make sure the Depop Chrome extension is installed');
        console.log('   2. Go to the Depop Integration page in your app');
        console.log('   3. Click "Download Extension" if not already installed');
        console.log('   4. Visit depop.com and log in');
        console.log('   5. The extension will automatically save your cookies');
        return;
      }

      console.log(`✅ Found ${result.documents.length} cookie document(s):\n`);

      result.documents.forEach(doc => {
        const userId = doc.name.split('/').pop();
        const hasCookies = doc.fields && doc.fields.cookies;
        const cookieCount = hasCookies ?
          doc.fields.cookies.arrayValue?.values?.length || 0 : 0;

        console.log(`User ID: ${userId}`);
        console.log(`Cookies saved: ${hasCookies ? 'Yes' : 'No'}`);
        console.log(`Cookie count: ${cookieCount}`);
        console.log('---');
      });
    } catch (err) {
      console.error('Parse error:', err.message);
      console.log('\nRaw response:', data.substring(0, 200));
    }
  });
}).on('error', (err) => {
  console.error('Request error:', err.message);
});
