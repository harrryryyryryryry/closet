---
name: depop-sync
description: Extract product listings from a Depop seller shop page and return them as structured JSON
---

You are extracting product listings from a Depop seller's shop page.

Steps:
1. Navigate to https://www.depop.com/{username}/
2. Wait for the page to fully load (networkidle).
3. First try to extract the `__NEXT_DATA__` script tag — it contains all listing data as pre-loaded JSON. Look for `<script id="__NEXT_DATA__">` and parse the JSON inside it. The products are typically at `props.pageProps.shop.products` or a similar path.
4. For each product extract:
   - id (listing ID string)
   - title (from title field or first line of description)
   - price (number in cents — check pricing.discounted_price.amount, pricing.original_price.amount, or price.priceAmount)
   - imageUrl (largest available — check pictures[0]["960"] or pictures[0]["640"] or preview["640"])
   - slug (used to build URL: https://www.depop.com/products/{slug}/)
   - sold (boolean — true if sold:true or status is "SOLD")
   - size (from sizes[0] or size field)
   - condition

5. If `__NEXT_DATA__` is not available or fails to parse, take a snapshot of the page and extract visible product card elements — each card has a title, price, and image.

6. Add a 1-2 second delay before extracting to avoid rate limiting.

Return a JSON array. Each element should have:
{
  "id": "string",
  "title": "string",
  "price": number (in cents),
  "imageUrl": "string or null",
  "slug": "string",
  "url": "string",
  "sold": boolean,
  "size": "string or null",
  "condition": "string or null"
}

Return only the JSON array, no extra text.
