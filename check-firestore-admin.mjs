import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';

// Initialize Firebase Admin with service account
const serviceAccount = JSON.parse(
  readFileSync('./closet-da8f2-firebase-adminsdk-hpvnc-6c3f4e0dcd.json', 'utf8')
);

const app = initializeApp({
  credential: cert(serviceAccount),
  projectId: 'closet-da8f2'
});

const db = getFirestore(app);

async function checkFirestore() {
  try {
    console.log('🔍 Checking Firestore for Depop sync data...\n');

    // Check marketplaceData collection
    const marketplaceDataRef = db.collection('marketplaceData');
    const snapshot = await marketplaceDataRef.get();

    if (snapshot.empty) {
      console.log('❌ No documents found in marketplaceData collection');
    } else {
      console.log(`✅ Found ${snapshot.size} document(s) in marketplaceData collection:\n`);

      snapshot.forEach(doc => {
        const data = doc.data();
        console.log(`📦 Document ID: ${doc.id}`);
        console.log(`   Username: ${data.username}`);
        console.log(`   Listings: ${data.listings?.length || 0}`);
        console.log(`   Cookies: ${data.cookieCount || Object.keys(data.cookies || {}).length}`);
        console.log(`   Last sync: ${data.lastSync?.toDate?.() || data.syncedAt?.toDate?.() || 'N/A'}`);

        if (data.listings && data.listings.length > 0) {
          console.log(`   First listing: ${data.listings[0].slug || data.listings[0].id}`);
        }
        console.log('');
      });
    }

    // Also check if there are any authSyncCodes
    const syncCodesRef = db.collection('authSyncCodes');
    const syncCodesSnapshot = await syncCodesRef.get();

    console.log(`\n🔐 Auth Sync Codes: ${syncCodesSnapshot.size}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error checking Firestore:', error.message);
    process.exit(1);
  }
}

checkFirestore();
