---
name: poshmark-sync
description: Extract active listings from a Poshmark seller closet and return them as structured JSON
---

You are extracting product listings from a Poshmark seller's closet.

Steps:
1. Navigate to https://poshmark.com/closet/{username}
2. Wait for networkidle.
3. Scroll down slowly twice (pause 2 seconds between each scroll) to trigger lazy-loading of listing tiles.
4. Take a snapshot of the page to see all loaded listing tiles.
5. For each listing tile extract:
   - title (the listing name/title text)
   - price (the current price shown — check for a discounted price first, then original)
   - originalPrice (the crossed-out original price if a discount is shown, otherwise same as price)
   - imageUrl (the primary product image URL)
   - listingUrl (the full URL to the listing page — click or hover to get it, or construct from the href)
   - sold (boolean — true if there is a "SOLD" overlay or badge on the tile)
   - size (size text if visible on the tile)

6. Add a 1-2 second natural delay between scrolls and before extracting.

Return a JSON array. Each element should have:
{
  "id": "string (use the listing URL path segment as ID, e.g. 'listing-name-12345')",
  "title": "string",
  "price": number (dollars as float, e.g. 29.99),
  "originalPrice": number (dollars as float),
  "imageUrl": "string or null",
  "listingUrl": "string",
  "sold": boolean,
  "size": "string or null"
}

Return only the JSON array, no extra text.
