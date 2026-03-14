# AI Companion Deployment Guide

## What Was Built

✅ **Complete AI Integration with Anthropic Claude**

### 1. Firebase Function (`aiAssistant`)
- **Location**: `functions/src/ai-assistant.ts`
- **Model**: Claude 3.5 Sonnet (latest)
- **Features**:
  - ✅ Tool calling (function calling)
  - ✅ Conversation history
  - ✅ Real-time inventory search
  - ✅ Price calculation
  - ✅ Item filtering by brand, category, age, price

### 2. Frontend Service
- **Location**: `src/services/aiService.ts`
- **Features**:
  - ✅ Calls Firebase Function securely
  - ✅ Maintains conversation history
  - ✅ Type-safe

### 3. UI Integration
- **Location**: `src/components/ClosetView.tsx`
- **Features**:
  - ✅ Chat interface in sidebar
  - ✅ Multi-select checkboxes on items
  - ✅ Bulk action bar
  - ✅ Real-time AI responses
  - ✅ Loading states

## Available AI Tools

The AI can use these tools to help you:

### 1. `find_items`
Find items matching filters:
- Brand (e.g., "Nike", "Adidas")
- Category (Hoodie, Jersey, Polo, etc.)
- Days old (min/max)
- Price range
- Status (Active, Inactive, SOLD)
- Has eBay data

**Example**: "Find my Nike hoodies" → AI calls `find_items({brand: "Nike", category: "Hoodie"})`

### 2. `get_item_details`
Get full details about specific items

**Example**: After finding items, AI can show you details

### 3. `calculate_price_changes`
Calculate new prices for bulk changes:
- Percentage or fixed amount
- Increase or decrease

**Example**: "Lower prices on my jerseys by 20%" → AI calculates all changes and shows preview

## Deployment Steps

### Option 1: Deploy with Environment Variable (Local Development)

1. **API key is already in `functions/.env`** ✅

2. **Test locally**:
```bash
cd functions
npm run serve
```

3. **In another terminal, test the frontend**:
```bash
npm run dev
```

### Option 2: Deploy to Production

1. **Set API key as Firebase environment config**:
```bash
firebase functions:config:set anthropic.api_key="YOUR_ANTHROPIC_API_KEY_HERE"
```

2. **Deploy functions**:
```bash
firebase deploy --only functions:aiAssistant
```

3. **Deploy frontend** (if using Firebase Hosting):
```bash
npm run build
firebase deploy --only hosting
```

### Option 3: Use Firebase Secrets (Most Secure)

1. **Create secret from file**:
```bash
echo "YOUR_ANTHROPIC_API_KEY_HERE" | firebase functions:secrets:set ANTHROPIC_API_KEY
```

2. **Update `functions/src/ai-assistant.ts`** to use secrets:
```typescript
const getAnthropicClient = () => {
  const apiKey = process.env.ANTHROPIC_API_KEY; // Will read from secret
  if (!apiKey) {
    throw new Error('Anthropic API key not configured');
  }
  return new Anthropic({ apiKey });
};
```

3. **Deploy**:
```bash
firebase deploy --only functions:aiAssistant
```

## How to Use

1. **Open your Inventory page** (Closet page)

2. **Click the 🤖 AI button** in the header

3. **Try these commands**:
   - "Find my Nike items"
   - "Show items over 30 days old"
   - "Find hoodies under $50"
   - "Calculate 20% price drop on all jerseys"
   - "Show me items with eBay data"
   - "Find inactive listings"

4. **The AI will**:
   - Search your inventory
   - Show you what it found
   - Provide actionable responses
   - Calculate price changes

## Example Conversations

```
User: "Find my Nike items"
AI: "I found 7 Nike items in your inventory:
     - Nike Air Max Hoodie ($120)
     - Nike Dri-FIT Jersey ($45)
     ... (5 more)

     Would you like me to help you with these items?"
```

```
User: "Lower prices on jerseys by 20%"
AI: "I found 12 jerseys. Here are the proposed price changes:

     Item                  Current → New      Change
     Lakers #24           $80 → $64          -$16
     Bulls #23            $75 → $60          -$15
     ...

     Total savings: $180

     Ready to apply these changes?"
```

## What's Next?

To make the AI actually **execute actions** (not just show results):

1. **Add action handlers** in `ClosetView.tsx`:
   - Auto-select items when AI finds them
   - Apply price changes when user confirms
   - Trigger bulk relist when requested

2. **Enhance AI with more tools**:
   - `select_items` - Auto-select items in UI
   - `relist_items` - Actually call eBay API
   - `update_prices` - Save price changes to Firestore

3. **Add confirmation dialogs** for destructive actions

## Security Notes

✅ **API key is secure**:
- NOT in client-side code
- Only in Firebase Functions (server-side)
- In `.gitignore` (won't be committed)

✅ **Authentication required**:
- Only signed-in users can use AI
- User can only access their own items

✅ **Rate limiting**:
- Consider adding rate limits in the function
- Monitor usage in Anthropic dashboard

## Costs

- **Anthropic Pricing**: ~$3 per million input tokens, ~$15 per million output tokens
- **Typical conversation**: 500-2000 tokens (~$0.01-$0.05 per query)
- **Monthly estimate**: $10-50 depending on usage

## Troubleshooting

### "Anthropic API key not configured"
- Check `.env` file exists in `functions/` directory
- OR set via `firebase functions:config:set`
- OR use Firebase Secrets

### "User must be authenticated"
- Make sure user is signed in
- Check `useAuthStore` has valid user

### "Permission denied"
- Firebase rules may be blocking
- Check Firestore security rules allow read/write for authenticated users

### AI gives generic responses
- Check conversation history is being passed
- Verify tools are defined correctly
- Look at Firebase Functions logs: `firebase functions:log`

## Files Modified/Created

### Created:
- `functions/src/ai-assistant.ts` - Main AI function
- `src/services/aiService.ts` - Frontend service
- `functions/.env` - API key (local dev)

### Modified:
- `functions/src/index.ts` - Export aiAssistant
- `src/components/ClosetView.tsx` - UI integration
- `src/components/ClosetHanger.tsx` - Selection checkbox
- `functions/.gitignore` - Ignore .env

---

**🎉 AI Companion is ready to use!**
