/**
 * Depop Auto-Lister - Simple Version (No Admin SDK Required)
 * Checks Firestore via REST API and lists items
 */

import puppeteer from 'puppeteer';
import https from 'https';
import { readFileSync, createWriteStream, existsSync, unlinkSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const FIREBASE_PROJECT_ID = 'closet-da8f2';
const FIRESTORE_API = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

console.log('🚀 Depop Auto-Lister (Simple Mode) started');
console.log('👀 Checking Firestore for pending listing requests...\n');

// Fetch Depop cookies from Firestore
async function getDepopCookies(userId) {
  return new Promise((resolve, reject) => {
    const url = `${FIRESTORE_API}/depop_cookies/${userId}`;

    https.get(url, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const result = JSON.parse(data);

          if (!result.fields || !result.fields.cookies) {
            console.log('   ⚠️  No saved cookies found');
            resolve([]);
            return;
          }

          // Parse cookies from Firestore format
          const cookiesArray = result.fields.cookies.arrayValue.values.map(cookieValue => {
            const fields = cookieValue.mapValue.fields;
            return {
              name: fields.name?.stringValue,
              value: fields.value?.stringValue,
              domain: fields.domain?.stringValue || '.depop.com',
              path: fields.path?.stringValue || '/',
              httpOnly: fields.httpOnly?.booleanValue || false,
              secure: fields.secure?.booleanValue || true,
              sameSite: fields.sameSite?.stringValue || 'Lax'
            };
          });

          console.log(`   ✅ Loaded ${cookiesArray.length} cookies from Firestore`);
          resolve(cookiesArray);
        } catch (error) {
          console.log('   ⚠️  Error parsing cookies:', error.message);
          resolve([]);
        }
      });
    }).on('error', (error) => {
      console.log('   ⚠️  Error fetching cookies:', error.message);
      resolve([]);
    });
  });
}

// Delete expired Depop cookies from Firestore
async function deleteDepopCookies(userId) {
  return new Promise((resolve, reject) => {
    const url = `${FIRESTORE_API}/depop_cookies/${userId}`;

    const req = https.request(url, {
      method: 'DELETE'
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log('   🗑️  Deleted expired cookies from Firestore');
        resolve();
      });
    });

    req.on('error', (error) => {
      console.log('   ⚠️  Error deleting cookies:', error.message);
      resolve();
    });

    req.end();
  });
}

// Fetch pending listing requests from Firestore REST API
async function getPendingListings() {
  return new Promise((resolve, reject) => {
    const url = `${FIRESTORE_API}/listingRequests`;

    https.get(url, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const result = JSON.parse(data);

          if (!result.documents) {
            resolve([]);
            return;
          }

          // Filter for pending Depop listings
          const pending = result.documents
            .map(doc => {
              const fields = doc.fields;
              const id = doc.name.split('/').pop();

              return {
                id,
                userId: fields.userId?.stringValue,
                itemId: fields.itemId?.stringValue,
                status: fields.status?.stringValue,
                platform: fields.platform?.stringValue,
                listingData: {
                  description: fields.listingData?.mapValue?.fields?.description?.stringValue || '',
                  price: parseFloat(fields.listingData?.mapValue?.fields?.price?.doubleValue || fields.listingData?.mapValue?.fields?.price?.integerValue || 0),
                  category: fields.listingData?.mapValue?.fields?.category?.stringValue || 'menswear',
                  brand: fields.listingData?.mapValue?.fields?.brand?.stringValue || '',
                  condition: fields.listingData?.mapValue?.fields?.condition?.stringValue || 'used_good',
                  size: fields.listingData?.mapValue?.fields?.size?.stringValue || '',
                  imageUrls: fields.listingData?.mapValue?.fields?.imageUrls?.arrayValue?.values?.map(v => v.stringValue) || [],
                }
              };
            })
            .filter(item => item.status === 'pending' && item.platform === 'depop');

          resolve(pending);
        } catch (error) {
          reject(error);
        }
      });
    }).on('error', reject);
  });
}

// Download image from URL
function downloadImage(url, filepath) {
  return new Promise((resolve, reject) => {
    const file = createWriteStream(filepath);
    https.get(url, (response) => {
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve(filepath);
      });
    }).on('error', (err) => {
      unlinkSync(filepath);
      reject(err);
    });
  });
}

// Update listing status in Firestore
async function updateListingStatus(requestId, status, depopUrl = null, error = null) {
  const updateData = {
    fields: {
      status: { stringValue: status }
    }
  };

  if (depopUrl) {
    updateData.fields.depopUrl = { stringValue: depopUrl };
  }

  if (error) {
    updateData.fields.error = { stringValue: error };
  }

  const url = `${FIRESTORE_API}/listingRequests/${requestId}?updateMask.fieldPaths=status${depopUrl ? '&updateMask.fieldPaths=depopUrl' : ''}${error ? '&updateMask.fieldPaths=error' : ''}`;

  return new Promise((resolve, reject) => {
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
      res.on('end', () => resolve(JSON.parse(data)));
    });

    req.on('error', reject);
    req.write(dataStr);
    req.end();
  });
}

// Process a single listing
async function processListing(requestId, data) {
  console.log(`\n📦 Processing listing: ${requestId}`);
  console.log(`   Description: ${data.listingData.description.substring(0, 50)}...`);
  console.log(`   Price: $${data.listingData.price}`);

  let browser;
  const tempImages = [];

  try {
    browser = await puppeteer.launch({
      headless: false,
      userDataDir: './depop-browser-profile',
      args: ['--no-sandbox']
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    // Load cookies from Firestore
    console.log('🍪 Loading Depop cookies...');
    const cookies = await getDepopCookies(data.userId);

    if (cookies.length > 0) {
      await page.setCookie(...cookies);
      console.log('   ✅ Cookies loaded');
    }

    console.log('🌐 Navigating to Depop...');
    await page.goto('https://www.depop.com/products/create', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    // Wait a bit for persistent profile cookies to load
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Wait for form (this will naturally detect if we're on login page)
    try {
      await page.waitForSelector('textarea', { timeout: 15000 });
      console.log('✅ Logged in successfully');
    } catch (error) {
      // Check if we're on login page
      const currentUrl = page.url();
      const isLoginPage = await page.evaluate(() => {
        return document.body.innerText.includes('Log in') ||
               document.body.innerText.includes('Sign up') ||
               !!document.querySelector('input[type="password"]');
      });

      if (currentUrl.includes('/login') || currentUrl.includes('/signup') || isLoginPage) {
        console.log('❌ Not logged in - please log into Depop in the browser');
        console.log('   The browser will stay open. After logging in, press ENTER to continue...');

        // Wait for user to log in
        await new Promise((resolve) => {
          process.stdin.once('data', () => resolve());
        });

        // Navigate again after login
        await page.goto('https://www.depop.com/products/create', {
          waitUntil: 'networkidle2',
          timeout: 30000
        });

        await page.waitForSelector('textarea', { timeout: 10000 });
      } else {
        throw error; // Re-throw if it's a different error
      }
    }

    console.log('📝 Filling form...');

    // 1. UPLOAD IMAGES
    if (data.listingData.imageUrls && data.listingData.imageUrls.length > 0) {
      console.log(`   Uploading ${data.listingData.imageUrls.length} image(s)...`);

      for (let i = 0; i < Math.min(data.listingData.imageUrls.length, 8); i++) {
        const tempPath = join(__dirname, `temp-depop-${i}.jpg`);
        await downloadImage(data.listingData.imageUrls[i], tempPath);
        tempImages.push(tempPath);
      }

      const fileInput = await page.$('input[type="file"]');
      if (fileInput) {
        await fileInput.uploadFile(...tempImages);
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
    }

    // 2. DESCRIPTION
    await page.type('textarea', data.listingData.description);
    await page.type('textarea', `\n\n#${data.listingData.brand.replace(/\s+/g, '')} #${data.listingData.condition}`);

    // 3. PRICE
    const priceInput = await page.$('input[type="number"]');
    if (priceInput) {
      await priceInput.click({ clickCount: 3 });
      await priceInput.type(data.listingData.price.toFixed(2));
    }

    console.log('✅ Form filled');
    console.log('⏳ Review the form and press ENTER to submit...');

    // Wait for user to press Enter in console
    await new Promise((resolve) => {
      process.stdin.once('data', () => resolve());
    });

    // SUBMIT
    const submitButton = await page.$('button[type="submit"]');
    if (submitButton) {
      console.log('🚀 Submitting...');
      await submitButton.click();
      await page.waitForNavigation({ timeout: 15000 }).catch(() => {});

      const currentUrl = page.url();
      console.log(`✅ Created: ${currentUrl}`);

      await updateListingStatus(requestId, 'completed', currentUrl);
      console.log('💾 Status updated');
    }

  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
    await updateListingStatus(requestId, 'failed', null, error.message);
  } finally {
    if (browser) await browser.close();

    // Cleanup temp files
    tempImages.forEach(path => {
      if (existsSync(path)) unlinkSync(path);
    });
  }
}

// Main execution
async function main() {
  try {
    const pendingListings = await getPendingListings();

    if (pendingListings.length === 0) {
      console.log('📭 No pending listings found.');
      console.log('   Go to your app and queue some items first!');
      return;
    }

    console.log(`\n✅ Found ${pendingListings.length} pending listing(s)\n`);

    for (const listing of pendingListings) {
      await processListing(listing.id, listing);
    }

    console.log('\n✅ All done!');
  } catch (error) {
    console.error('❌ Fatal error:', error);
  }
}

main();
