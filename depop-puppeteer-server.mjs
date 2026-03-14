/**
 * HTTP Server wrapping the Puppeteer service
 * The Chrome extension can call this server to scrape Depop
 *
 * Usage:
 *   node depop-puppeteer-server.mjs [--port=3030]
 *
 * API:
 *   POST /scrape
 *   Body: { username: string, cookies?: Cookie[], headless?: boolean }
 *   Returns: { success: boolean, listings?: DepopListing[], error?: string }
 */

import http from 'http';
import { fetchDepopListings } from './depop-puppeteer-service.mjs';
import fs from 'fs';

const PORT = process.argv.find(a => a.includes('--port'))?.split('=')[1] || 3030;

const server = http.createServer(async (req, res) => {
  // Enable CORS for Chrome extension
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // Health check
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', service: 'depop-puppeteer' }));
    return;
  }

  // Scrape endpoint
  if (req.method === 'POST' && req.url === '/scrape') {
    let body = '';

    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', async () => {
      try {
        const { username, cookies, headless = true } = JSON.parse(body);

        if (!username) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'username is required' }));
          return;
        }

        console.log(`\n🔍 [Server] Scrape request for @${username}`);
        console.log(`   Cookies: ${cookies ? cookies.length : 0}`);
        console.log(`   Headless: ${headless}\n`);

        // Save cookies to temp file if provided
        let cookiesFile = null;
        if (cookies && cookies.length > 0) {
          cookiesFile = `./temp-cookies-${Date.now()}.json`;
          fs.writeFileSync(cookiesFile, JSON.stringify(cookies));
        }

        // Call the Puppeteer scraper
        try {
          const listings = await fetchDepopListings(username, {
            headless,
            cookiesFile,
            captchaKey: null,
            captchaService: 'anticaptcha'
          });

          // Clean up temp file
          if (cookiesFile) {
            fs.unlinkSync(cookiesFile);
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            listings,
            count: listings.length,
            username
          }));

          console.log(`✅ [Server] Scraped ${listings.length} listings for @${username}\n`);

        } catch (scrapeError) {
          // Clean up temp file
          if (cookiesFile && fs.existsSync(cookiesFile)) {
            fs.unlinkSync(cookiesFile);
          }

          console.error(`❌ [Server] Scrape failed:`, scrapeError.message);

          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: scrapeError.message
          }));
        }

      } catch (error) {
        console.error('[Server] Request error:', error.message);
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: error.message }));
      }
    });

    return;
  }

  // 404 for other routes
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🚀 Depop Puppeteer HTTP Server');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📡 Listening on http://localhost:${PORT}`);
  console.log(`\nEndpoints:`);
  console.log(`  GET  /health  - Health check`);
  console.log(`  POST /scrape  - Scrape Depop listings`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  console.log('Waiting for requests...\n');
});
