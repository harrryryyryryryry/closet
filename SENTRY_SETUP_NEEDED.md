# Sentry Access Setup Required

I've integrated Sentry error tracking into:
- ✅ React app (main.tsx)
- ✅ Chrome extension (background.js, popup)

But to **read** Sentry issues programmatically, I need an auth token.

## Quick Setup:

1. Go to: https://sentry.io/settings/account/api/auth-tokens/
2. Click "Create New Token"
3. Scopes needed:
   - `org:read`
   - `project:read`
   - `event:read`
4. Copy the token

## Then either:

**Option A:** Give me the token directly
**Option B:** I'll create a `.env` file to store it

Once I have the token, I can:
- Query recent errors in real-time
- Show you stack traces
- Filter by extension vs app
- Track error frequency
- Auto-create Linear issues from Sentry errors

## Current Status:
- Errors ARE being captured and sent to Sentry
- I just can't READ them without API access
