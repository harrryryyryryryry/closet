import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyC0QbMJP_67cAGVdJ3xQPDqLXKTKeL3_sY",
  authDomain: "closet-da8f2.firebaseapp.com",
  projectId: "closet-da8f2",
  storageBucket: "closet-da8f2.firebasestorage.app",
  messagingSenderId: "264342930476",
  appId: "1:264342930476:web:88f45adf7ef0c8d24fa0c5"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkDepopSync() {
  try {
    console.log('🔍 Checking Firestore for Depop sync data...\n');

    const docRef = doc(db, 'marketplaceData', 'harrisonkennedy');
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      console.log('✅ Document found!');
      console.log('Username:', data.username);
      console.log('Listings count:', data.listings?.length || 0);
      console.log('Cookies count:', data.cookies ? Object.keys(data.cookies).length : 0);
      console.log('Last synced:', data.lastSync || data.syncedAt);

      if (data.listings && data.listings.length > 0) {
        const firstListing = data.listings[0];
        console.log('\n📦 First listing FULL DATA:');
        console.log(JSON.stringify(firstListing, null, 2));

        console.log('\n💰 PRICE STRUCTURE:');
        console.log('  Price object:', JSON.stringify(firstListing.price, null, 2));

        console.log('\n🖼️ IMAGE STRUCTURE:');
        console.log('  preview:', firstListing.preview);
        console.log('  pictures count:', firstListing.pictures?.length || 0);
        console.log('  images count:', firstListing.images?.length || 0);

        if (firstListing.pictures && firstListing.pictures[0]) {
          console.log('\n  First picture object:');
          console.log(JSON.stringify(firstListing.pictures[0], null, 2));
        }
      }

      console.log('\n✅ Depop sync data exists in Firestore!');
    } else {
      console.log('❌ No document found at marketplaceData/harrisonkennedy');
      console.log('The sync may not have completed successfully.');
    }
  } catch (error) {
    console.error('❌ Error checking Firestore:', error.message);
  }

  process.exit(0);
}

checkDepopSync();
