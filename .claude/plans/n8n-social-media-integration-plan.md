# n8n Social Media Automation Plan

## Problem Statement

**Current Situation:**
- eBay listings have photos stored in Firebase (ebayPhotos field)
- No automated way to share listings to social media
- Manual posting to Instagram, Facebook, TikTok, etc. is time-consuming
- No integration with automation tools like n8n

**User Need:**
- Automatically post eBay listings to Instagram and other social platforms
- Use n8n to orchestrate the automation workflow
- Access all listing images in a format compatible with social media APIs

## Solution: n8n-Ready Social Media Automation API

### Core Concept
Create Firebase Cloud Functions that expose listing data in a format optimized for n8n workflows, enabling automated cross-posting to multiple social platforms.

---

## Architecture Overview

```
┌─────────────────────┐
│  Firebase Cloud     │
│  Function API       │
│                     │
│  • Get Item Images  │
│  • Get Item Data    │
│  • Webhook Handler  │
└──────────┬──────────┘
           │
           ↓
┌─────────────────────┐
│      n8n            │
│  Workflow Engine    │
│                     │
│  • Image Download   │
│  • Caption Gen      │
│  • Platform Router  │
└──────────┬──────────┘
           │
           ├──────────┬──────────┬──────────┬──────────┐
           ↓          ↓          ↓          ↓          ↓
      Instagram   Facebook   TikTok   Pinterest  Twitter/X
```

---

## Phase 1: Image & Data API (1.5 hours)

### 1.1 Cloud Function: `getItemForSocial`

**Purpose:** Return complete item data formatted for social media posting

**Endpoint:** `POST /getItemForSocial`

**Input:**
```typescript
{
  itemId: string;           // Firestore Item ID
  platforms?: string[];     // Optional: ['instagram', 'facebook', 'tiktok']
}
```

**Output:**
```typescript
{
  success: true,
  item: {
    id: string;
    name: string;
    description: string;      // From ebayFullDescription (HTML stripped)
    price: number;            // In dollars
    url: string;              // eBay listing URL

    // Images (all formats)
    images: {
      urls: string[];         // Direct image URLs (Firebase Storage)
      count: number;
      primary: string;        // First image URL

      // Platform-specific formats
      instagram: {
        urls: string[];       // Max 10 images
        aspectRatio: string;  // '1:1', '4:5', '16:9'
      },
      facebook: {
        urls: string[];       // Max 10 images
      },
      tiktok: {
        video?: string;       // Future: video URL
        thumbnail: string;    // Primary image
      },
      pinterest: {
        urls: string[];       // All images
        boardSuggestion: string; // Based on category
      }
    },

    // Metadata for captions
    tags: string[];           // Item tags
    category: string;         // eBay category
    condition: string;        // Item condition
    brand?: string;           // From ebayBrand
    size?: string;            // Item size

    // Social media helpers
    hashtags: string[];       // Auto-generated hashtags
    caption: {
      short: string;          // 125 chars (Twitter/Instagram Stories)
      medium: string;         // 300 chars (Instagram/Facebook)
      long: string;           // 500 chars (Facebook/Pinterest)
    }
  }
}
```

**Implementation:**
- Read item from Firestore
- Parse ebayPhotos array and extract Firebase Storage URLs
- Strip HTML from description
- Generate hashtags based on tags, brand, category
- Format captions for different platforms
- Return platform-optimized data

---

### 1.2 Cloud Function: `getItemImages`

**Purpose:** Download images as base64 or return direct URLs for n8n

**Endpoint:** `POST /getItemImages`

**Input:**
```typescript
{
  itemId: string;
  format?: 'urls' | 'base64';  // Default: 'urls'
  maxImages?: number;           // Default: 10
  resize?: {                    // Optional image resizing
    width: number;
    height: number;
    fit: 'cover' | 'contain';
  }
}
```

**Output (URLs):**
```typescript
{
  success: true,
  images: [
    {
      url: string;              // Firebase Storage URL
      order: number;            // Image order (0-9)
      isPrimary: boolean;
      originalUrl: string;      // Original eBay URL (may expire)
    }
  ],
  count: number
}
```

**Output (Base64):**
```typescript
{
  success: true,
  images: [
    {
      data: string;             // base64 encoded image
      mimeType: string;         // 'image/jpeg', 'image/png'
      order: number;
      size: number;             // Bytes
      dimensions: {
        width: number;
        height: number;
      }
    }
  ],
  count: number
}
```

**Implementation:**
- Fetch item from Firestore
- Extract ebayPhotos array
- If format='urls': Return Firebase Storage URLs directly
- If format='base64': Download images from Storage, convert to base64
- Optional: Use Sharp library for image resizing
- Return sorted by order

---

### 1.3 Cloud Function: `webhook_itemListed`

**Purpose:** Webhook endpoint that n8n can call when item is listed/updated

**Endpoint:** `POST /webhooks/itemListed`

**Trigger:** Firestore trigger on Item collection create/update

**Payload to n8n:**
```typescript
{
  event: 'item.listed' | 'item.updated' | 'item.sold',
  timestamp: string,
  item: {
    id: string,
    name: string,
    price: number,
    ebayUrl: string,
    imageCount: number,
    tags: string[]
  },
  // Direct link to get full data
  apiEndpoint: string  // e.g., "https://us-central1-closet-da8f2.cloudfunctions.net/getItemForSocial"
}
```

**Implementation:**
- Firestore onCreate/onUpdate trigger
- Filter for items with ebayUrl (only eBay-listed items)
- Send webhook POST to configured n8n webhook URL
- Store webhook URL in Firebase config

---

## Phase 2: n8n Workflow Templates (2 hours)

### 2.1 Instagram Auto-Post Workflow

**Trigger:** Webhook from `webhook_itemListed`

**Workflow Steps:**
1. **Webhook Trigger** - Receive item.listed event
2. **HTTP Request** - Call `getItemForSocial` API
3. **Set Variables** - Extract images, caption, hashtags
4. **Download Images** - Fetch images from Firebase URLs
5. **Instagram API** - Post to Instagram
   - Use carousel post for multiple images
   - Add caption with hashtags
   - Tag product location (optional)
6. **Success Notification** - Log success or send notification

**n8n Node Configuration:**
```json
{
  "nodes": [
    {
      "name": "Webhook",
      "type": "n8n-nodes-base.webhook",
      "parameters": {
        "path": "ebay-item-listed",
        "responseMode": "onReceived"
      }
    },
    {
      "name": "Get Item Data",
      "type": "n8n-nodes-base.httpRequest",
      "parameters": {
        "url": "https://us-central1-closet-da8f2.cloudfunctions.net/getItemForSocial",
        "method": "POST",
        "bodyParametersJson": "={{ { \"itemId\": $json.item.id, \"platforms\": [\"instagram\"] } }}"
      }
    },
    {
      "name": "Download Images",
      "type": "n8n-nodes-base.httpRequest",
      "parameters": {
        "url": "={{ $json.item.images.instagram.urls[0] }}",
        "method": "GET",
        "responseFormat": "file"
      }
    },
    {
      "name": "Post to Instagram",
      "type": "n8n-nodes-base.instagram",
      "parameters": {
        "resource": "media",
        "operation": "create",
        "caption": "={{ $json.item.caption.medium }}\n\n{{ $json.item.hashtags.join(' ') }}",
        "mediaType": "carousel",
        "children": "={{ $json.item.images.instagram.urls }}"
      }
    }
  ]
}
```

---

### 2.2 Multi-Platform Cross-Post Workflow

**Platforms:** Instagram, Facebook, Pinterest, Twitter/X

**Workflow:**
1. **Webhook** - Item listed
2. **Get Item Data** - Fetch formatted data
3. **Router** - Split into platform-specific branches
4. **Instagram Branch**:
   - Download images (max 10)
   - Post carousel
   - Use medium caption + hashtags
5. **Facebook Branch**:
   - Download images
   - Post to Facebook Page
   - Use long caption
6. **Pinterest Branch**:
   - Create pin for each image
   - Link to eBay listing
   - Use category-based board
7. **Twitter/X Branch**:
   - Download primary image only (Twitter limit: 4)
   - Use short caption
   - Add link to eBay listing

---

### 2.3 TikTok Product Showcase Workflow (Future)

**Strategy:** Use CapCut API or similar to create video from images

**Workflow:**
1. Get item images
2. Send to CapCut API / video generation service
3. Add music, transitions, text overlay with price
4. Upload to TikTok with product link
5. Use hashtags: #thrift #reseller #ebay

---

## Phase 3: Enhanced Features (1.5 hours)

### 3.1 Hashtag Intelligence

**Auto-generate hashtags based on:**
- Item category (e.g., #hoodie #streetwear)
- Brand (e.g., #nike #nikehoodie)
- Condition (e.g., #vintage #nwt)
- Price range (e.g., #under50 #deals)
- Current trends (fetch from trending hashtags API)

**Implementation:**
```typescript
function generateHashtags(item: Item): string[] {
  const hashtags = ['#reseller', '#thrift', '#ebay'];

  // Category-based
  if (item.tags.includes('Hoodie')) {
    hashtags.push('#hoodie', '#streetwear', '#fashion');
  }

  // Brand
  if (item.brand) {
    hashtags.push(`#${item.brand.toLowerCase().replace(/\s/g, '')}`);
  }

  // Condition
  if (item.ebayCondition === 'New with tags') {
    hashtags.push('#nwt', '#brandnew');
  } else if (item.ebayCondition === 'Used') {
    hashtags.push('#vintage', '#preloved');
  }

  // Price-based
  const price = item.manualPriceCents / 100;
  if (price < 30) hashtags.push('#under30', '#deals');
  else if (price < 50) hashtags.push('#under50');

  return hashtags.slice(0, 30); // Instagram limit
}
```

---

### 3.2 Caption Templates

**Dynamic caption generation:**

```typescript
function generateCaption(item: Item, length: 'short' | 'medium' | 'long'): string {
  const base = `${item.brand || ''} ${item.name} - $${item.price}`;

  if (length === 'short') {
    // Twitter/Instagram Stories (125 chars)
    return `${base}\n🔥 Shop now! ${item.url}`.substring(0, 125);
  }

  if (length === 'medium') {
    // Instagram/Facebook (300 chars)
    return `
${base}

${item.condition} | Size ${item.size || 'N/A'}

${item.description.substring(0, 150)}...

Link in bio! 👆
#reseller #thrift #ebay
    `.substring(0, 300);
  }

  // Long (Facebook/Pinterest)
  return `
${base}

Condition: ${item.condition}
Size: ${item.size || 'N/A'}
Category: ${item.category}

${item.description}

🛒 Shop now: ${item.url}
📦 Fast shipping
💰 Great deals on my eBay store

#thrift #reseller #ebay #${item.brand}
  `;
}
```

---

### 3.3 Scheduling & Rate Limiting

**Problem:** Social platforms have posting limits
- Instagram: 25 posts/day recommended
- Facebook: No hard limit but 50/day recommended
- Pinterest: 30 pins/day max
- Twitter: 2400 tweets/day max

**Solution:** Queue system in n8n

**Implementation:**
- Add `Wait` node with configurable delay (15-30 minutes between posts)
- Use n8n's built-in rate limiter
- Store posting schedule in Firebase
- Skip posting if daily limit reached

---

## Phase 4: Analytics & Tracking (Optional - 1 hour)

### 4.1 Social Media Performance Tracking

**Track in Firestore:**
```typescript
interface SocialPost {
  itemId: string;
  platform: 'instagram' | 'facebook' | 'tiktok' | 'pinterest' | 'twitter';
  postId: string;           // Platform-specific post ID
  postUrl: string;          // Link to post
  postedAt: string;
  caption: string;
  hashtags: string[];

  // Engagement metrics (fetched periodically)
  likes?: number;
  comments?: number;
  shares?: number;
  views?: number;
  clicks?: number;          // Link clicks

  // Conversion tracking
  ebayClicks?: number;      // Clicks to eBay listing
  sold?: boolean;           // Did item sell after posting?
  soldWithin?: number;      // Hours from post to sale
}
```

**Collection:** `SocialPosts`

**Use Case:** Identify which platforms drive most sales

---

### 4.2 A/B Testing Captions

**Test different caption styles:**
- Emoji-heavy vs. minimal
- Long vs. short
- Question-based vs. statement
- Different call-to-actions

**Implementation:**
- Randomly select caption template
- Track performance per template
- Show analytics dashboard

---

## Implementation Priority

### ✅ Phase 1: Core API (MUST HAVE - Start Here)
**Goal:** Enable n8n to fetch item data and images
- `getItemForSocial` function
- `getItemImages` function
- `webhook_itemListed` trigger
- **Time:** 1.5 hours
- **Impact:** Unlocks all social media automation

### ✅ Phase 2: n8n Workflows (HIGH PRIORITY)
**Goal:** Working Instagram + Facebook automation
- Instagram auto-post workflow
- Facebook auto-post workflow
- Basic caption + hashtag generation
- **Time:** 2 hours
- **Impact:** Immediate time savings on manual posting

### ⭐ Phase 3: Multi-Platform (NICE TO HAVE)
**Goal:** Expand to Pinterest, Twitter, TikTok
- Platform-specific workflows
- Advanced hashtag intelligence
- Caption templates
- **Time:** 1.5 hours
- **Impact:** Maximum reach across platforms

### 💡 Phase 4: Analytics (OPTIONAL)
**Goal:** Track what's working
- Performance tracking
- Conversion attribution
- A/B testing
- **Time:** 1 hour
- **Impact:** Data-driven content optimization

**Total Estimated Time:** 4-6 hours (Phases 1-2 required, 3-4 optional)

---

## Technical Requirements

### Firebase Functions Dependencies
```json
{
  "dependencies": {
    "firebase-functions": "^4.0.0",
    "firebase-admin": "^11.0.0",
    "axios": "^1.6.0",           // For downloading images
    "sharp": "^0.33.0"           // Image resizing (optional)
  }
}
```

### n8n Requirements
- n8n instance (self-hosted or cloud)
- Instagram Business API access (requires Facebook Developer account)
- Facebook Page API access
- Pinterest API credentials
- Twitter API credentials (if using Twitter)

### Firebase Storage
- Images already backed up to Firebase Storage
- Set CORS for public image access
- Configure signed URLs with long expiration

---

## Example n8n Workflow JSON

### Instagram Auto-Post (Minimal)
```json
{
  "name": "eBay → Instagram Auto-Post",
  "nodes": [
    {
      "parameters": {
        "path": "ebay-listed",
        "responseMode": "onReceived",
        "options": {}
      },
      "name": "Webhook",
      "type": "n8n-nodes-base.webhook",
      "position": [250, 300]
    },
    {
      "parameters": {
        "url": "=https://us-central1-closet-da8f2.cloudfunctions.net/getItemForSocial",
        "method": "POST",
        "bodyParametersJson": "={{ JSON.stringify({ itemId: $json.item.id, platforms: ['instagram'] }) }}",
        "options": {}
      },
      "name": "Get Item Data",
      "type": "n8n-nodes-base.httpRequest",
      "position": [450, 300]
    },
    {
      "parameters": {
        "resource": "media",
        "operation": "create",
        "mediaType": "carousel",
        "caption": "={{ $json.item.caption.medium }}\n\n{{ $json.item.hashtags.join(' ') }}",
        "children": "={{ $json.item.images.instagram.urls }}"
      },
      "name": "Post to Instagram",
      "type": "n8n-nodes-base.instagram",
      "credentials": {
        "instagramApi": "Instagram Business Account"
      },
      "position": [650, 300]
    }
  ],
  "connections": {
    "Webhook": {
      "main": [[{ "node": "Get Item Data", "type": "main", "index": 0 }]]
    },
    "Get Item Data": {
      "main": [[{ "node": "Post to Instagram", "type": "main", "index": 0 }]]
    }
  }
}
```

---

## Security Considerations

### API Authentication
- Require Firebase Auth token for all API calls
- Validate `userId` matches item owner
- Rate limit: 100 requests/minute per user

### Webhook Security
- Use webhook signing secret
- Verify signature on all incoming webhooks
- Only accept webhooks from n8n IP addresses

### Image Access
- Firebase Storage already has security rules
- Use signed URLs for temporary public access
- Set expiration to 24 hours

---

## Success Metrics

### Phase 1 Success:
- ✅ n8n can fetch item data via API
- ✅ All images accessible and downloadable
- ✅ Webhook triggers on item creation

### Phase 2 Success:
- ✅ Instagram posts automatically when item listed
- ✅ Caption includes price, description, hashtags
- ✅ All images appear in carousel post

### Phase 3 Success:
- ✅ Item posted to 3+ platforms simultaneously
- ✅ Platform-specific formatting applied
- ✅ Hashtags optimized per platform

### Phase 4 Success:
- ✅ Track engagement metrics per platform
- ✅ Identify top-performing posts
- ✅ Conversion rate from social → eBay sale

---

## Next Steps

1. **Start with Phase 1:**
   - Create `getItemForSocial` Cloud Function
   - Create `getItemImages` Cloud Function
   - Set up webhook trigger

2. **Test with Postman:**
   - Verify API responses
   - Check image URLs are accessible
   - Validate caption generation

3. **Set up n8n:**
   - Install n8n (or use n8n.cloud)
   - Configure Instagram API credentials
   - Import workflow template

4. **Deploy & Test:**
   - List test item on eBay
   - Verify webhook fires
   - Check Instagram post appears

5. **Iterate:**
   - Add more platforms
   - Refine captions based on performance
   - Implement analytics tracking
