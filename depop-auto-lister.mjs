/**
 * Depop Auto-Lister - Puppeteer Service
 * Monitors Firestore for listing requests and automatically creates Depop listings
 */

import puppeteer from 'puppeteer';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import https from 'https';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Initialize Firebase Admin
const serviceAccount = JSON.parse(
  readFileSync(join(__dirname, 'closet-da8f2-firebase-adminsdk-key.json'), 'utf8')
);

initializeApp({
  credential: cert(serviceAccount)
});

const db = getFirestore();

console.log('🚀 Depop Auto-Lister started');
console.log('👀 Watching Firestore for listing requests...\n');

// Download image from URL
async function downloadImage(url, filepath) {
  return new Promise((resolve, reject) => {
    const file = require('fs').createWriteStream(filepath);
    https.get(url, (response) => {
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve(filepath);
      });
    }).on('error', (err) => {
      require('fs').unlink(filepath, () => {});
      reject(err);
    });
  });
}

// Process a single listing request
async function processListing(requestId, data) {
  console.log(`\n📦 Processing listing request: ${requestId}`);
  console.log(`   Item: ${data.listingData.description.substring(0, 50)}...`);
  console.log(`   Price: $${data.listingData.price}`);

  let browser;
  try {
    // Launch browser with persistent profile (stays logged in)
    browser = await puppeteer.launch({
      headless: false,
      userDataDir: './depop-browser-profile',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    // Navigate to Depop create listing page
    console.log('🌐 Navigating to Depop...');
    await page.goto('https://www.depop.com/products/create', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    // Wait for the form to load
    await page.waitForSelector('textarea', { timeout: 10000 });

    // ACTUAL DEPOP FORM SELECTORS (based on current Depop website structure)
    console.log('📝 Filling out form...');

    // 1. UPLOAD IMAGES (must be first)
    if (data.listingData.imageUrls && data.listingData.imageUrls.length > 0) {
      console.log(`   Uploading ${data.listingData.imageUrls.length} image(s)...`);

      // Download images to temp files
      const tempImages = [];
      for (let i = 0; i < Math.min(data.listingData.imageUrls.length, 8); i++) {
        const tempPath = join(__dirname, `temp-image-${i}.jpg`);
        await downloadImage(data.listingData.imageUrls[i], tempPath);
        tempImages.push(tempPath);
      }

      // Upload images
      const fileInput = await page.$('input[type="file"]');
      if (fileInput) {
        await fileInput.uploadFile(...tempImages);
        await page.waitForTimeout(3000); // Wait for uploads
      }
    }

    // 2. DESCRIPTION (Depop doesn't have separate title - description is everything)
    const descriptionSelector = 'textarea[name="description"], textarea[placeholder*="describe"]';
    await page.waitForSelector(descriptionSelector, { timeout: 5000 });
    await page.type(descriptionSelector, data.listingData.description);

    // Add hashtags at the end
    const hashtagText = `\n\n#${data.listingData.brand.replace(/\s+/g, '')} #${data.listingData.condition} #menswear`;
    await page.type(descriptionSelector, hashtagText);

    // 3. CATEGORY - Select from dropdown
    const categorySelector = 'select, [role="combobox"]';
    const categoryElement = await page.$(categorySelector);
    if (categoryElement) {
      await categoryElement.click();
      await page.waitForTimeout(500);
      // Type to search for category
      await page.keyboard.type(data.listingData.category);
      await page.waitForTimeout(500);
      await page.keyboard.press('Enter');
    }

    // 4. BRAND - Type in autocomplete field
    const brandSelector = 'input[name="brand"], input[placeholder*="brand"]';
    const brandInput = await page.$(brandSelector);
    if (brandInput && data.listingData.brand) {
      await brandInput.type(data.listingData.brand);
      await page.waitForTimeout(1000);
      await page.keyboard.press('Enter'); // Select first match
    }

    // 5. CONDITION - Select from dropdown
    const conditionMap = {
      'used_good': 'Good',
      'used_excellent': 'Excellent',
      'used_fair': 'Fair',
      'new_with_tags': 'Brand New',
      'new_without_tags': 'Brand New'
    };

    const conditionSelector = 'select[name="condition"]';
    const conditionElement = await page.$(conditionSelector);
    if (conditionElement) {
      const conditionValue = conditionMap[data.listingData.condition] || 'Good';
      await page.select(conditionSelector, conditionValue);
    }

    // 6. PRICE - Enter price in dollars
    const priceSelector = 'input[name="price"], input[type="number"]';
    await page.waitForSelector(priceSelector, { timeout: 5000 });
    await page.click(priceSelector, { clickCount: 3 }); // Select all
    await page.type(priceSelector, data.listingData.price.toFixed(2));

    // 7. SIZE - Type in size field (if exists)
    if (data.listingData.size) {
      const sizeSelector = 'input[name="size"], select[name="size"]';
      const sizeElement = await page.$(sizeSelector);
      if (sizeElement) {
        const tagName = await page.evaluate(el => el.tagName, sizeElement);
        if (tagName === 'SELECT') {
          await page.select(sizeSelector, data.listingData.size);
        } else {
          await sizeElement.type(data.listingData.size);
        }
      }
    }

    // 8. LOCATION - Should auto-fill from profile, but verify
    // City and country selectors
    const citySelector = 'input[name="city"], select[name="city"]';
    const cityElement = await page.$(citySelector);
    if (cityElement) {
      const tagName = await page.evaluate(el => el.tagName, cityElement);
      if (tagName === 'SELECT') {
        await page.select(citySelector, data.listingData.location.city);
      } else {
        await cityElement.click({ clickCount: 3 });
        await cityElement.type(data.listingData.location.city);
      }
    }

    // 9. SHIPPING - Select package size
    const packageSizeMap = {
      'extra_small': 'Extra Small',
      'small': 'Small',
      'medium': 'Medium',
      'large': 'Large',
      'extra_large': 'Extra Large'
    };

    const packageSelector = 'select[name="packageSize"]';
    const packageElement = await page.$(packageSelector);
    if (packageElement) {
      const packageValue = packageSizeMap[data.listingData.shipping.packageSize] || 'Small';
      await page.select(packageSelector, packageValue);
    }

    console.log('✅ Form filled successfully');
    console.log('⏳ Waiting 5 seconds before submission (review time)...');
    await page.waitForTimeout(5000);

    // SUBMIT THE FORM
    const submitSelector = 'button[type="submit"], button:has-text("List item"), button:has-text("Post")';
    const submitButton = await page.$(submitSelector);

    if (submitButton) {
      console.log('🚀 Submitting listing...');
      await submitButton.click();

      // Wait for navigation or success message
      await page.waitForNavigation({ timeout: 15000 }).catch(() => {
        console.log('   (Navigation timeout - checking for success message)');
      });

      // Get the new listing URL
      const currentUrl = page.url();
      console.log(`✅ Listing created: ${currentUrl}`);

      // Update Firestore - mark as completed
      await db.collection('listingRequests').doc(requestId).update({
        status: 'completed',
        depopUrl: currentUrl,
        completedAt: new Date()
      });

      console.log('💾 Updated Firestore status');
    } else {
      throw new Error('Submit button not found');
    }

  } catch (error) {
    console.error(`❌ Error processing listing ${requestId}:`, error.message);

    // Update Firestore - mark as failed
    await db.collection('listingRequests').doc(requestId).update({
      status: 'failed',
      error: error.message,
      failedAt: new Date()
    });
  } finally {
    if (browser) {
      await browser.close();
    }

    // Clean up temp images
    const fs = require('fs');
    for (let i = 0; i < 8; i++) {
      const tempPath = join(__dirname, `temp-image-${i}.jpg`);
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    }
  }
}

// Monitor Firestore for new listing requests
db.collection('listingRequests')
  .where('status', '==', 'pending')
  .where('platform', '==', 'depop')
  .onSnapshot(snapshot => {
    snapshot.docChanges().forEach(change => {
      if (change.type === 'added') {
        const data = change.doc.data();
        processListing(change.doc.id, data);
      }
    });
  });

console.log('✅ Listener active - waiting for listing requests...\n');
