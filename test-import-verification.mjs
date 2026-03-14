import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('🧪 ENHANCED EBAY IMPORT - CODE VERIFICATION TEST\n');

const REQUIRED_FIELDS = {
  IDENTITY: ['ebayListingId', 'ebayItemId', 'ebaySku'],
  BASIC_INFO: ['ebayFullTitle', 'ebayFullDescription', 'ebayCondition', 'ebayConditionID', 'ebaySubtitle'],
  PRICING: ['ebayPrice', 'ebayCurrency', 'ebayQuantity', 'ebayQuantitySold'],
  PHOTOS: ['ebayPhotos', 'ebayAllImages', 'ebayPrimaryImage'],
  SPECIFICS: ['ebayItemSpecifics'],
  CATEGORY: ['ebayCategoryID', 'ebayCategoryName'],
  SHIPPING: ['ebayShippingInfo'],
  RETURNS: ['ebayReturnPolicy'],
  LOCATION: ['ebayItemLocation'],
  PRODUCT_IDS: ['ebayUPC', 'ebayEAN', 'ebayISBN', 'ebayMPN', 'ebayBrand', 'ebayManufacturer'],
  BEST_OFFER: ['ebayBestOfferEnabled', 'ebayAutoAcceptPrice', 'ebayAutoDeclinePrice'],
  AUCTION: ['ebayReservePrice', 'ebayHasReservePrice'],
  METADATA: ['ebaySellerNotes', 'ebayListingStatus'],
  ENGAGEMENT: ['ebayWatchCount', 'ebayHitCount'],
  PAYMENTS: ['ebayPaymentMethods'],
  REQUIREMENTS: ['ebayBuyerRequirements']
};

function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    console.error(`Cannot read file: ${filePath}`);
    process.exit(1);
  }
}

function testFieldCapture(filePath, fields) {
  const content = readFile(filePath);
  const results = {};
  let foundCount = 0;

  for (const [category, fieldList] of Object.entries(fields)) {
    results[category] = [];
    for (const field of fieldList) {
      const found = content.includes(field);
      results[category].push({ field, found });
      if (found) foundCount++;
    }
  }

  return { results, foundCount, totalFields: Object.values(fields).flat().length };
}

// TEST 1
console.log('TEST 1: Checking src/services/ebay/import.ts\n');
const importFile = path.join(__dirname, 'src/services/ebay/import.ts');
const importTest = testFieldCapture(importFile, REQUIRED_FIELDS);

let importPass = true;
for (const [category, fields] of Object.entries(importTest.results)) {
  const passedCount = fields.filter(f => f.found).length;
  const total = fields.length;
  const status = passedCount === total ? '✅' : '⚠️';
  console.log(`${status} ${category}: ${passedCount}/${total}`);

  if (passedCount < total) {
    const missing = fields.filter(f => !f.found).map(f => f.field).join(', ');
    console.log(`   Missing: ${missing}`);
    importPass = false;
  }
}

console.log(`\nTotal fields captured: ${importTest.foundCount}/${importTest.totalFields}\n`);

// TEST 2
console.log('TEST 2: Checking photo backup service\n');
const photoServiceFile = path.join(__dirname, 'functions/src/photo-service.ts');
const photoContent = readFile(photoServiceFile);

const photoTests = {
  'downloadAndBackupPhotos function': photoContent.includes('downloadAndBackupPhotos'),
  'Firebase Storage upload': photoContent.includes('bucket.file'),
  'Signed URL generation': photoContent.includes('getSignedUrl'),
  'Photo metadata storage': photoContent.includes('metadata'),
  'Error handling': photoContent.includes('catch')
};

let photoPass = true;
for (const [testName, testResult] of Object.entries(photoTests)) {
  console.log(`${testResult ? '✅' : '❌'} ${testName}`);
  if (!testResult) photoPass = false;
}
console.log();

// TEST 3
console.log('TEST 3: Checking type definitions\n');
const itemTypesFile = path.join(__dirname, 'src/types/item.ts');
const itemContent = readFile(itemTypesFile);

const typeTests = {
  'EbayPhoto interface': itemContent.includes('interface EbayPhoto'),
  'EbayShippingInfo interface': itemContent.includes('interface EbayShippingInfo'),
  'EbayReturnPolicy interface': itemContent.includes('interface EbayReturnPolicy'),
  'EbayBuyerRequirements': itemContent.includes('interface EbayBuyerRequirements'),
  'EbayItemLocation interface': itemContent.includes('interface EbayItemLocation'),
  'Item has ebayPhotos field': itemContent.includes('ebayPhotos'),
  'Item has itemSpecifics': itemContent.includes('ebayItemSpecifics')
};

let typePass = true;
for (const [testName, testResult] of Object.entries(typeTests)) {
  console.log(`${testResult ? '✅' : '❌'} ${testName}`);
  if (!testResult) typePass = false;
}
console.log();

// SUMMARY
console.log('═══════════════════════════════════════════════════\n');
console.log('TEST SUMMARY:\n');

const allPass = importPass && photoPass && typePass;
console.log(`Import Fields: ${importPass ? '✅ PASS' : '❌ FAIL'}`);
console.log(`Photo Service: ${photoPass ? '✅ PASS' : '❌ FAIL'}`);
console.log(`Type Definitions: ${typePass ? '✅ PASS' : '❌ FAIL'}`);
console.log();

if (allPass) {
  console.log('🎉 CODE VERIFICATION PASSED!\n');
  process.exit(0);
} else {
  console.log('⚠️ Some tests failed.\n');
  process.exit(1);
}
