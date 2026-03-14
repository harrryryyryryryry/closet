# Depop Import Fix Plan

## Root Cause Analysis

After thorough investigation in plan mode, I've identified the critical issue preventing Depop import from working:

### The Problem: **Collection Path Mismatch**

**Current Flow:**
1. ✅ Extension fetches Depop listings via Puppeteer service
2. ✅ Extension sends data to Cloud Function `syncWebhook` at Firebase
3. ✅ Cloud Function saves to Firestore

**BUT** - The Cloud Function and React app are using **DIFFERENT collection paths**!

### Collection Mismatch Details:

**Cloud Function (`functions/src/index.ts:5188-5197`) saves to:**
- **With sync code**: `users/{userId}/marketplaceData/sync`
- **Without sync code**: `marketplaceData/{username}` (fallback)

**React App (`src/pages/DepopIntegrationPage.tsx:69-72`) reads from:**
- ❌ `depop_syncs` collection (WRONG - this collection is never written to!)

```typescript
// DepopIntegrationPage.tsx - WRONG COLLECTION
const syncQuery = query(
  collection(db, 'depop_syncs'),  // ❌ This collection doesn't exist!
  where('userId', '==', user.id)
);
```

### Why Only Images Show Up

The user sees **only images** because:
1. The DepopIntegrationPage reads from `depop_syncs` collection (which is empty or has old data)
2. If there's any old data, it might have images but no properly formatted listing data
3. The import function tries to import from this empty/incorrect data source

## Solution: Fix Collection Path

### Option 1: Update React App (RECOMMENDED)
Update DepopIntegrationPage to read from the correct collection path where Cloud Function saves data.

**Changes needed:**
1. Update `checkDepopSync()` in DepopIntegrationPage.tsx to read from:
   - `users/{userId}/marketplaceData/sync` (authenticated path)
2. Handle the different data structure (it's nested under `marketplaceData/sync` doc)

### Option 2: Update Cloud Function
Modify syncWebhook to save to `depop_syncs` collection instead.

**Recommendation**: Use **Option 1** because:
- The current Cloud Function structure is more RESTful (nested under user)
- It follows Firebase best practices for user-specific data
- Less risk of breaking other integrations

## Implementation Steps

### Step 1: Update DepopIntegrationPage Collection Path
```typescript
// In checkDepopSync() function
const syncRef = doc(db, 'users', user.id, 'marketplaceData', 'sync');
const syncSnapshot = await getDoc(syncRef);

if (syncSnapshot.exists()) {
  const syncData = syncSnapshot.data();
  setLastSync(syncData.lastSync?.toDate?.()?.toISOString() || null);
  setDepopUsername(syncData.userInfo?.username || null);

  if (syncData.listings) {
    setDepopListings(syncData.listings);
    setStats({
      totalListings: syncData.listings.length,
      importedItems: items.filter((item: any) => item.depopId || item.depopListingId).length,
      activeListings: syncData.listings.filter((l: any) => !l.sold).length,
    });
  }
}
```

### Step 2: Update Import Function
Ensure `importDepopItems` handles the v2 API data structure correctly.

**Current extraction functions look good**, but verify data structure matches v2 API response:
- `listing.title` ✓
- `listing.price` (number or object) ✓
- `listing.images` or `listing.pictures` ✓
- `listing.brand` (string or object) ✓

### Step 3: Test Flow End-to-End
1. Enable Firebase sync in extension settings
2. Generate sync code in React app
3. Enter sync code in extension
4. Fetch listings from extension
5. Verify data appears in `users/{userId}/marketplaceData/sync`
6. Import listings to Item collection
7. Verify imported items display in ClosetView

### Step 4: Add Better Error Handling
- Add console logs to show actual collection path being queried
- Add error messages if no data found
- Show sync status in UI (last sync time, item count)

## Additional Findings

### Firebase Sync Flow
- Extension has **optional** Firebase sync (must be enabled in settings)
- User must generate a sync code from the React app
- Extension sends sync code with data to authenticate the sync
- Without sync code, data is saved to public `marketplaceData/{username}` collection

### Data Structure from v2 API
The extension fetches from Depop v2 API with this endpoint:
```
https://webapi.depop.com/api/v2/shop/{username}/products/
  ?lang=en
  &cursor={cursor}
  &limit=24
  &statusFilter=selling
  &showProductInsights=true
```

This returns listings with:
- `products` array (the listings)
- `meta.end_cursor` (for pagination)
- Each product has nested structures for price, brand, categories, images, etc.

## Files to Modify

1. **src/pages/DepopIntegrationPage.tsx**
   - Update `checkDepopSync()` to use correct collection path
   - Change from `depop_syncs` to `users/{userId}/marketplaceData/sync`

2. **src/services/depop/import.ts** (verify, likely OK)
   - Confirm extraction functions handle v2 API structure
   - Test with real data from extension

3. **Documentation**
   - Update DEPOP_APP_INTEGRATION.md with correct collection paths
   - Document sync code setup process

## Testing Checklist

- [ ] Extension fetches listings successfully
- [ ] Data syncs to Firebase at `users/{userId}/marketplaceData/sync`
- [ ] React app reads data from correct collection
- [ ] Listings preview shows title, price, images, sold status
- [ ] Import button works and creates items in Item collection
- [ ] Imported items display in ClosetView with all metadata
- [ ] Stats update correctly (total, active, imported counts)

## Success Criteria

✅ User can:
1. Fetch Depop listings from extension
2. See all listing details in React app (not just images)
3. Click "Import Listings" button
4. Successfully import items to Item collection
5. View imported items in ClosetView with complete data (title, price, brand, size, etc.)
6. See accurate stats (total listings, active, imported)

## Estimated Impact

- **High Priority**: This completely blocks Depop import functionality
- **Quick Fix**: Only requires updating collection path in DepopIntegrationPage
- **Low Risk**: Change is isolated to one component
- **High Value**: Enables full Depop integration as intended
