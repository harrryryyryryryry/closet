# Multi-Platform Inventory Tracking Plan

## Problem Statement

**Current Situation:**
- eBay: Fully integrated with API (automatic sync)
- Other platforms (Poshmark, Depop, Mercari, Grailed): Only URL fields exist, no easy tracking
- User has to manually remember which platforms have which items
- No quick way to navigate to listings on other platforms
- When items sell on non-API platforms, unclear which platform sold it
- No visibility into cross-platform inventory status

**User Need:**
- "I need some way to get to the other marketplaces - like a link"
- "Just tracking methods to make it easier to track and manage inventory"

## Solution: Simple Multi-Platform Tracking & Navigation

**Focus:** Track where items are listed, navigate quickly, mark sold per-platform
**NOT building:** Automated listing features, API integrations, bulk operations

### ⚠️ Backward Compatibility Guarantee
**This plan will NOT disrupt existing functionality:**
- ✅ eBay API integration remains untouched - no changes to ebayService.ts
- ✅ All existing Item fields preserved - only ADDING new optional fields
- ✅ Current barcode scanning, check-in, activity logging stays identical
- ✅ Existing sold tracking flow still works - just enhanced with platform selection
- ✅ All new features are additive - no breaking changes to existing code

### Core Features (Simple & Fast)
1. **Visual Platform Indicators:** See at a glance where each item is listed
2. **Quick Navigation Links:** Click badge → Opens listing on that platform
3. **Platform-Aware Sold Tracking:** Mark which platform sold the item
4. **Activity Dashboard:** See sales history per platform

---

## Phase 1: Platform Badges & Quick Links (1.5 hours)

### 1.1 Enhanced Item Display in ClosetView
**Add platform badges to each item card:**
```
┌─────────────────────────────┐
│  [Photo]                    │
│  Nike Hoodie - $45          │
│  ────────────────────────   │
│  Listed on:                 │
│  [eBay]  [Posh]  [Depop]   │  ← Clickable badges
│  ──────────────────────────  │
│  [Edit] [Scan] [More ▼]     │
└─────────────────────────────┘
```

**Badge Behavior:**
- **eBay badge**: Blue, shows sync status icon (✓ synced / ⚠ needs update)
- **Poshmark badge**: Pink, opens Poshmark listing in new tab
- **Depop badge**: Red, opens Depop listing in new tab
- **Mercari badge**: Orange
- **Grailed badge**: Gray
- **+ Add** button: Opens "Add Platform Link" modal

**Implementation:**
- New component: `PlatformBadges.tsx`
- Uses existing `ebayUrl`, `poshmarkUrl`, `depopUrl` fields
- Add `mercariUrl`, `grailedUrl` fields to Item type
- CSS: Platform-specific colors, hover effects

### 1.2 Platform Links in Item Detail Page
When user clicks item or scans QR code:
```
┌──────────────────────────────────────┐
│  Item: Nike Hoodie                   │
│  Price: $45                          │
│  ────────────────────────────────────│
│  MANAGE LISTINGS:                    │
│  ┌──────────────────────────────┐   │
│  │ eBay      [Open ↗] [Sync]    │   │
│  │ Poshmark  [Open ↗] [+ Add]   │   │
│  │ Depop     [Open ↗] [Edit]    │   │
│  │ Mercari   [+ Add Link]       │   │
│  │ Grailed   [+ Add Link]       │   │
│  └──────────────────────────────┘   │
│  ────────────────────────────────────│
│  [Mark Sold on...▼] [Print Label]   │
└──────────────────────────────────────┘
```

**Features:**
- **[Open ↗]**: Opens listing in new browser tab
- **[Sync]**: eBay only - triggers price/status sync
- **[Edit]**: Edit URL or remove listing
- **[+ Add Link]**: Paste URL from clipboard
- **[Mark Sold on...]**: Dropdown to mark which platform sold it

---

## Phase 2: Cross-Platform Sold Tracking (1.5 hours)

### 2.1 Enhanced "Mark as Sold" Flow
**Current:** Scan item → Mark sold with final price
**New:** Scan item → Choose platform → Mark sold with platform tracking

```
┌────────────────────────────────┐
│  Scanned: Nike Hoodie          │
│  Current Price: $45            │
│  ──────────────────────────────│
│  Listed on:                    │
│  [✓] eBay     $45              │
│  [✓] Poshmark $48              │
│  [ ] Depop    (not listed)     │
│  ──────────────────────────────│
│  MARK SOLD:                    │
│  Platform: [Poshmark ▼]        │
│  Sold Price: [$48.00]          │
│  Sold Date: [Today ▼]          │
│  ──────────────────────────────│
│  [✓] Remove from other platforms│
│  ──────────────────────────────│
│  [Confirm Sale]                │
└────────────────────────────────┘
```

**Behavior:**
- Shows all active platform listings
- User selects which platform sold
- Auto-fills price from that platform's listing
- Option to mark as sold on other platforms too
- Logs activity with platform information

### 2.2 Enhanced Activity Log
Track which platform sold each item:
```typescript
interface ActivityLog {
  activityType: 'SOLD';
  metadata: {
    soldPlatform: 'POSHMARK' | 'EBAY' | 'DEPOP' | 'MERCARI' | 'GRAILED';
    soldPrice: number;
    originalPrice: number;
    otherPlatformsActive: string[]; // Platforms it was also listed on
  }
}
```

**Activity Page Display:**
```
RECENT SALES
• Nike Hoodie - Sold on Poshmark for $48 (2 hours ago)
  Also listed on: eBay, Depop
• Jordan Jersey - Sold on eBay for $85 (1 day ago)
• Adidas Pullover - Sold on Depop for $32 (2 days ago)
  Also listed on: Poshmark
```

---

## Phase 3: Platform Management Dashboard (1.5 hours)

### 3.1 Enhanced "Marketplaces" Tab
Replaces generic MarketplacesPage with platform-specific view:

```
MARKETPLACES OVERVIEW

eBay
├─ Connected ✓
├─ Active Listings: 127
├─ Synced: 2 min ago
└─ [Sync Now] [Manage]

Poshmark
├─ Manual tracking (no API)
├─ Active Listings: 45 (via URLs)
├─ Last sold: Nike Hoodie ($48, 2h ago)
└─ [View All]

Depop
├─ Manual tracking (no API)
├─ Active Listings: 18 (via URLs)
├─ Last sold: 2 days ago
└─ [View All]

Mercari
├─ Manual tracking (no API)
├─ Active Listings: 8 (via URLs)
└─ [View All]

Grailed
├─ Manual tracking (no API)
├─ Active Listings: 3 (via URLs)
└─ [View All]
```

### 3.2 Platform-Specific Item Lists
Click "View All" on Poshmark:
```
POSHMARK LISTINGS (45 items)

┌────────────────────────────────────────┐
│ Nike Hoodie - $48                      │
│ [Open on Poshmark ↗] [Edit URL]       │
├────────────────────────────────────────┤
│ Jordan Jersey - $85                    │
│ [Open on Poshmark ↗] [Edit URL]       │
└────────────────────────────────────────┘
```

**Features:**
- Click item name → Opens item detail page
- **[Open on Poshmark ↗]** → Opens listing URL in new tab
- **[Edit URL]** → Update or remove the platform URL

---

## Phase 4: Inventory Analytics (Optional - 1 hour)

### 4.1 Stale Listing Detection
Items listed on multiple platforms for 60+ days:
```
⚠ STALE LISTINGS (3 items)
• Nike Hoodie - Listed 67 days on eBay, Poshmark
  Suggestion: Markdown 10% or remove from slower platforms
  [Review]
```

### 4.2 Platform Performance Tracking
Show which platforms sell faster:
```
PLATFORM STATS (Last 30 days)

eBay: 12 sales, Avg 14 days to sell
Poshmark: 8 sales, Avg 21 days to sell
Depop: 3 sales, Avg 45 days to sell

💡 Your items sell fastest on eBay!
```

---

## Implementation Priority

### ✅ Phase 1: Platform Badges & Quick Links (MUST HAVE)
**Goal:** Visual indicators + one-click navigation to platform listings
- Add platform badges to item cards in ClosetView
- Click badge → Opens listing URL in new tab
- Add platform URL fields to Item type (mercariUrl, grailedUrl, etc.)
- Item detail page shows all platform links
- **Time:** 1.5 hours
- **Impact:** Immediate visibility into cross-platform listings

### ✅ Phase 2: Cross-Platform Sold Tracking (MUST HAVE)
**Goal:** Know which platform sold each item
- Enhanced "Mark as Sold" flow with platform dropdown
- Activity log tracks soldPlatform field
- Activity page shows sales per platform
- **Time:** 1.5 hours
- **Impact:** Clear sales attribution per marketplace

### ⭐ Phase 3: Platform Management Dashboard (HIGH VALUE)
**Goal:** Centralized view of all marketplace activity
- Enhanced Marketplaces tab showing stats per platform
- Platform-specific item lists (filter by poshmarkUrl, depopUrl, etc.)
- Active listing counts per platform
- **Time:** 1.5 hours
- **Impact:** Easy monitoring of cross-platform inventory

### 💡 Phase 4: Inventory Analytics (OPTIONAL)
**Goal:** Identify stale listings and platform performance
- Stale listing detection (60+ days on multiple platforms)
- Platform performance comparison (avg days to sell)
- **Time:** 1 hour
- **Impact:** Data-driven inventory decisions

**Total Estimated Time:** 4.5-5.5 hours (Phases 1-3 required, Phase 4 optional)

---

## Database Schema Changes

### Item Type Additions
```typescript
interface Item {
  // Existing fields...

  // NEW: Platform URLs (expand beyond just ebayUrl)
  mercariUrl?: string;
  grailedUrl?: string;
  facebookUrl?: string;
  offerupUrl?: string;

  // NEW: Platform-specific metadata
  platformListings?: {
    platform: string;
    url: string;
    price: number;
    listedDate: string;
    lastUpdated: string;
  }[];

  // NEW: Sold tracking
  soldPlatform?: 'EBAY' | 'POSHMARK' | 'DEPOP' | 'MERCARI' | 'GRAILED' | 'OTHER';
  soldDate?: string;
  soldPriceCents?: number;
}
```

### ActivityLog Enhancement
```typescript
interface ActivityLog {
  // Existing fields...

  // NEW: Platform tracking for all activities
  platform?: string;

  // NEW: Cross-platform data
  metadata: {
    soldPlatform?: string;
    otherPlatformsActive?: string[];
    platformUrls?: Record<string, string>;
  }
}
```

---

## Success Metrics

### User Experience
- ✅ Click item → See all platforms it's listed on (< 2 seconds)
- ✅ Click platform badge → Opens listing immediately
- ✅ Mark sold → Logs which platform sold it
- ✅ View activity → See platform-specific sales history

### Inventory Management
- ✅ Know which items are on which platforms at a glance
- ✅ Quick navigation to manage listings on any platform
- ✅ Track cross-platform performance (which platform sells fastest)
- ✅ Prevent double-selling by marking sold on all platforms

### Workflow Improvement
- **Before:** "Where did I list this item?" (manual search on 3+ platforms)
- **After:** Click badge → Go directly to listing

- **Before:** Mark sold, unclear which platform
- **After:** Select platform, auto-tracks, removes from others

---

## Technical Implementation Notes

### Platform Badge Component
```typescript
interface PlatformBadge {
  platform: 'ebay' | 'poshmark' | 'depop' | 'mercari' | 'grailed';
  url?: string;
  status: 'active' | 'synced' | 'needs_update' | 'not_listed';
  onClick: () => void; // Opens URL in new tab
}
```

### Quick Link Generation
```typescript
const PLATFORM_BASE_URLS = {
  ebay: 'https://www.ebay.com/itm/',
  poshmark: 'https://poshmark.com/listing/',
  depop: 'https://www.depop.com/products/',
  mercari: 'https://www.mercari.com/us/item/',
  grailed: 'https://www.grailed.com/listings/',
};

function openPlatformListing(item: Item, platform: string) {
  const url = item[`${platform}Url`];
  if (url) {
    window.open(url, '_blank');
  }
}
```

### Smart URL Detection
When user pastes a URL:
```typescript
function detectPlatform(url: string): string {
  if (url.includes('ebay.com')) return 'ebay';
  if (url.includes('poshmark.com')) return 'poshmark';
  if (url.includes('depop.com')) return 'depop';
  if (url.includes('mercari.com')) return 'mercari';
  if (url.includes('grailed.com')) return 'grailed';
  return 'other';
}
```

---

## Alternative: Browser Extension Approach

### Concept
Chrome extension that:
1. Detects when user is on Poshmark/Depop/Mercari listing page
2. Shows "Link to Closet App" button
3. Scans page for listing URL and price
4. One-click saves back to Firebase

**Benefits:**
- No manual URL paste
- Auto-detects price changes
- Could scrape sold status

**Complexity:** Medium (3-4 hours additional)

---

## Next Steps

1. **Review this plan** - Confirm approach aligns with needs
2. **Prioritize phases** - Which phase provides most immediate value?
3. **Start with Phase 1** - Quick wins with platform badges
4. **Iterate based on usage** - See which platforms get used most
5. **Consider extension** - If manual linking becomes tedious

**Recommended Start:** Phase 1 + Phase 3 (Visual indicators + Sold tracking) = 4 hours, maximum impact.
