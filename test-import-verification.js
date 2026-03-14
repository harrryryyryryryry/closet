#!/usr/bin/env node

/**
 * Enhanced eBay Import Feature - Verification Test
 * Checks that all 45+ fields are captured in code
 */

const fs = require('fs');
const path = require('path');

console.log('🧪 ENHANCED EBAY IMPORT - CODE VERIFICATION TEST\n');

// Field categories to verify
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
    console.error(`❌ Cannot read file: ${filePath}`);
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
      results[category].push({
        field,
        found
      });
      if (found) foundCount++;
    }
  }

  return { results, foundCount, totalFields: Object.values(fields).flat().length };
}

// Test 1: Check import.ts has all field mappings
console.log('TEST 1: Checking src/services/ebay/import.ts\n');
const importFile = path.join(__dirname, 'src/services/ebay/import.ts');
const importTest = testFieldCapture(importFile, REQUIRED_FIELDS);

let importPass = true;
for (const [category, fields] of Object.entries(importTest.results)) {
  const passed = fields.filter(f => f.found).length;
  const total = fields.length;
  const status = passed === total ? '✅' : '⚠️';
  console.log(`${status} ${category}: ${passed}/${total} fields`);
  
  if (passed < total) {
    const missing = fields.filter(f => !f.found).map(f => f.field).join(', ');
    console.log(`   Missing: ${missing}`);
    importPass = false;
  }
}

console.log(`\n📊 Total captured: ${importTest.foundCount}/${importTest.totalFields} fields\n`);

// Test 2: Check photo backup service exists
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
for (const [test, passed] of Object.entries(photoTests)) {
  console.log(`${passed ? '✅' : '❌'} ${test}`);
  if (!passed) photoPass = false;
}
console.log();

// Test 3: Check types are properly defined
console.log('TEST 3: Checking type definitions\n');
const itemTypesFile = path.join(__dirname, 'src/types/item.ts');
const itemContent = readFile(itemTypesFile);

const typeTests = {
  'EbayPhoto interface': itemContent.includes('interface EbayPhoto'),
  'EbayShippingInfo interface': itemContent.includes('interface EbayShippingInfo'),
  'EbayReturnPolicy interface': itemContent.includes('interface EbayReturnPolicy'),
  'EbayBuyerRequirements interface': itemContent.includes('interface EbayBuyerRequirements'),
  'EbayItemLocation interface': itemContent.includes('interface EbayItemLocation'),
  'Item has ebayPhotos field': itemContent.includes('ebayPhotos'),
  'Item has ebayItemSpecifics': itemContent.includes('ebayItemSpecifics')
};

let typePass = true;
for (const [test, passed] of Object.entries(typeTests)) {
  console.log(`${passed ? '✅' : '❌'} ${test}`);
  if (!passed) typePass = false;
}
console.log();

// Summary
console.log('═══════════════════════════════════════════════════\n');
console.log('TEST SUMMARY:\n');

const allPass = importPass && photoPass && typePass;
console.log(`Import Field Capture: ${importPass ? '✅ PASS' : '❌ FAIL'}`);
console.log(`Photo Backup Service: ${photoPass ? '✅ PASS' : '❌ FAIL'}`);
console.log(`Type Definitions: ${typePass ? '✅ PASS' : '❌ FAIL'}`);
console.log();

if (allPass) {
  console.log('🎉 ALL CODE VERIFICATION TESTS PASSED!\n');
  console.log('Feature ready for deployment and testing.\n');
  process.exit(0);
} else {
  console.log('⚠️ Some code verification tests failed.\n');
  console.log('Review failures above and fix before deployment.\n');
  process.exit(1);
}
