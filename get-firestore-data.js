// Quick script to get Firestore data via Cloud Function
const https = require('https');

const getFunctionUrl = 'https://us-central1-closet-da8f2.cloudfunctions.net/getMarketplaceData';

https.get(getFunctionUrl, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    try {
      const result = JSON.parse(data);
      console.log('Firestore data:');
      console.log(JSON.stringify(result, null, 2));
    } catch (error) {
      console.error('Parse error:', error.message);
      console.log('Raw response:', data);
    }
  });
}).on('error', (err) => {
  console.error('Request error:', err.message);
});
