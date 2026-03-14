import https from 'https';

const FIREBASE_PROJECT_ID = 'closet-da8f2';
const FIRESTORE_API = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

const listingId = 'Zu5vUH5RXoYalGmfFj9C';

const updateData = {
  fields: {
    status: { stringValue: 'pending' }
  }
};

const url = `${FIRESTORE_API}/listingRequests/${listingId}?updateMask.fieldPaths=status&updateMask.fieldPaths=error`;

const dataStr = JSON.stringify(updateData);

const req = https.request(url, {
  method: 'PATCH',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': dataStr.length
  }
}, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log('✅ Reset listing to pending');
  });
});

req.on('error', (err) => console.error('Error:', err.message));
req.write(dataStr);
req.end();
