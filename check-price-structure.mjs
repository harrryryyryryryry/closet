import https from 'https';

console.log('Fetching marketplace data...\n');

const url = 'https://us-central1-closet-da8f2.cloudfunctions.net/getMarketplaceData?username=harrisonkennedy';

https.get(url, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      const listings = json.listings || [];

      console.log(`Found ${listings.length} listings\n`);

      if (listings.length > 0) {
        const first = listings[0];
        console.log('=== FIRST LISTING ===');
        console.log('ID:', first.id);
        console.log('Desc:', (first.title || first.description || '').substring(0, 60));
        console.log('\n=== PRICING OBJECT ===');
        console.log(JSON.stringify(first.pricing, null, 2));
        console.log('\n=== PRICE FIELD ===');
        console.log(JSON.stringify(first.price, null, 2));
        console.log('\n=== ALL KEYS ===');
        console.log(Object.keys(first).join(', '));

        // Extract price using current logic
        let extractedPrice = 0;
        if (first.pricing) {
          const priceObj = first.pricing.discounted_price || first.pricing.original_price;
          if (priceObj?.amount) {
            extractedPrice = priceObj.amount / 100;
          }
        } else if (typeof first.price === 'number') {
          extractedPrice = first.price;
        } else if (first.price?.price_amount) {
          extractedPrice = first.price.price_amount / 100;
        }

        console.log('\n=== EXTRACTED PRICE ===');
        console.log(`$${extractedPrice.toFixed(2)}`);
      }
    } catch (err) {
      console.error('Error:', err.message);
      console.log('Raw data:', data.substring(0, 500));
    }
  });
}).on('error', (err) => {
  console.error('Request error:', err.message);
});
