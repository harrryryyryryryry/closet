/**
 * Standalone Puppeteer Service for Depop Scraping
 * Can be run directly or called from the extension
 *
 * Usage:
 *   node depop-puppeteer-service.mjs <username> [--headless=false] [--captcha-key=YOUR_KEY]
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

// Add stealth plugin
puppeteer.use(StealthPlugin());

// Parse command line arguments
const args = process.argv.slice(2);
const username = args[0] || 'harrisonkennedy';
const headless = args.find(a => a.includes('--headless'))?.split('=')[1] !== 'false';
const captchaKey = args.find(a => a.includes('--captcha-key'))?.split('=')[1];
const captchaService = args.find(a => a.includes('--captcha-service'))?.split('=')[1] || 'anticaptcha';
const cookiesFile = args.find(a => a.includes('--cookies'))?.split('=')[1];

console.log('🚀 Depop Puppeteer Service');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log(`Username: @${username}`);
console.log(`Headless: ${headless}`);
console.log(`Captcha Service: ${captchaService}`);
console.log(`Cookies: ${cookiesFile || 'none'}`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

async function fetchDepopListings(username, options = {}) {
  // Merge CLI args with function options
  const config = {
    headless: options.headless !== undefined ? options.headless : headless,
    cookiesFile: options.cookiesFile || cookiesFile,
    captchaKey: options.captchaKey || captchaKey,
    captchaService: options.captchaService || captchaService
  };

  let browser;

  try {
    // Launch browser with stealth mode
    console.log('[1/6] Launching stealth browser...');
    browser = await puppeteer.launch({
      headless: config.headless,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--window-size=1920,1080',
        '--disable-blink-features=AutomationControlled',
        '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      ],
      ignoreDefaultArgs: ['--enable-automation'],
    });

    const page = await browser.newPage();

    // Set viewport
    await page.setViewport({ width: 1920, height: 1080 });

    // Extra stealth measures
    console.log('[2/6] Applying anti-detection measures...');

    await page.evaluateOnNewDocument(() => {
      // Override the navigator.webdriver property
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
      });

      // Override permissions
      const originalQuery = window.navigator.permissions.query;
      window.navigator.permissions.query = (parameters) => (
        parameters.name === 'notifications' ?
          Promise.resolve({ state: Notification.permission }) :
          originalQuery(parameters)
      );

      // Mock plugins
      Object.defineProperty(navigator, 'plugins', {
        get: () => [1, 2, 3, 4, 5],
      });

      // Mock languages
      Object.defineProperty(navigator, 'languages', {
        get: () => ['en-US', 'en'],
      });
    });

    // Set extra headers
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'none',
      'Sec-Fetch-User': '?1',
      'Upgrade-Insecure-Requests': '1',
      'sec-ch-ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Windows"',
    });

    // Load cookies if provided
    if (config.cookiesFile) {
      try {
        const fs = await import('fs');
        const cookiesJson = fs.readFileSync(config.cookiesFile, 'utf8');
        const cookies = JSON.parse(cookiesJson);
        console.log(`[2.5/6] Loading ${cookies.length} cookies from session...`);
        await page.setCookie(...cookies);
      } catch (error) {
        console.warn(`⚠️  Failed to load cookies: ${error.message}`);
      }
    }

    // Navigate to profile
    console.log(`[3/6] Navigating to https://www.depop.com/${username}...`);
    const response = await page.goto(`https://www.depop.com/${username}`, {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    console.log(`[3/6] Response status: ${response?.status()}`);

    // Random delay to appear human
    await randomDelay(1000, 2000);

    // Check for captcha
    console.log('[4/6] Checking for captcha...');
    const hasCaptcha = await detectCaptcha(page);

    if (hasCaptcha) {
      console.log('⚠️  Captcha detected!');

      if (!config.captchaKey) {
        console.error('❌ Captcha API key not provided. Use --captcha-key=YOUR_KEY');
        console.log('💡 Taking screenshot and waiting 30s for manual solve...');
        await page.screenshot({ path: 'depop-captcha.png' });
        await page.waitForTimeout(30000);
      } else {
        console.log('🔧 Solving captcha with', config.captchaService, '...');
        await solveCaptcha(page, config.captchaKey, config.captchaService);
      }
    } else {
      console.log('✅ No captcha detected');
    }

    // Scroll to load all products
    console.log('[5/6] Scrolling to load all products...');
    await scrollToLoadAll(page);

    // Extract listings
    console.log('[6/6] Extracting listings...');
    const listings = await extractListings(page);

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`✅ SUCCESS: Found ${listings.length} listings`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Display results
    listings.forEach((listing, i) => {
      console.log(`${i + 1}. ${listing.title}`);
      console.log(`   Price: $${listing.price.toFixed(2)}`);
      console.log(`   Sold: ${listing.sold ? 'YES' : 'NO'}`);
      console.log(`   URL: ${listing.url}`);
      console.log('');
    });

    // Save to file
    const fs = await import('fs');
    const filename = `depop-${username}-${Date.now()}.json`;
    fs.writeFileSync(filename, JSON.stringify(listings, null, 2));
    console.log(`\n💾 Saved to ${filename}`);

    return listings;

  } catch (error) {
    console.error('\n❌ ERROR:', error.message);

    if (browser) {
      const pages = await browser.pages();
      if (pages[0]) {
        await pages[0].screenshot({ path: 'depop-error.png' });
        console.log('📸 Error screenshot saved to depop-error.png');
      }
    }

    throw error;
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

async function detectCaptcha(page) {
  const captchaSelectors = [
    '.g-recaptcha',
    '.h-captcha',
    'iframe[src*="recaptcha"]',
    'iframe[src*="hcaptcha"]',
    '[data-sitekey]',
    '[data-turnstile-sitekey]'
  ];

  for (const selector of captchaSelectors) {
    const element = await page.$(selector);
    if (element) {
      return true;
    }
  }

  return false;
}

async function solveCaptcha(page, apiKey, service) {
  // Extract captcha info
  const captchaInfo = await page.evaluate(() => {
    const recaptchaDiv = document.querySelector('.g-recaptcha, [data-sitekey]');
    if (recaptchaDiv) {
      return {
        type: 'recaptcha',
        sitekey: recaptchaDiv.getAttribute('data-sitekey'),
        url: window.location.href
      };
    }

    const hcaptchaDiv = document.querySelector('.h-captcha');
    if (hcaptchaDiv) {
      return {
        type: 'hcaptcha',
        sitekey: hcaptchaDiv.getAttribute('data-sitekey'),
        url: window.location.href
      };
    }

    return null;
  });

  if (!captchaInfo) {
    console.log('❌ Could not extract captcha info');
    return;
  }

  // Solve captcha
  let solution;
  if (service === 'anticaptcha') {
    solution = await solveWithAnticaptcha(captchaInfo, apiKey);
  } else if (service === '2captcha') {
    solution = await solveWith2Captcha(captchaInfo, apiKey);
  } else if (service === 'capsolver') {
    solution = await solveWithCapsolver(captchaInfo, apiKey);
  }

  if (!solution) {
    throw new Error('Failed to solve captcha');
  }

  // Submit solution
  await page.evaluate((sol, type) => {
    if (type === 'recaptcha') {
      const textarea = document.querySelector('#g-recaptcha-response');
      if (textarea) {
        textarea.value = sol;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else if (type === 'hcaptcha') {
      const textarea = document.querySelector('[name="h-captcha-response"]');
      if (textarea) {
        textarea.value = sol;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  }, solution, captchaInfo.type);

  console.log('✅ Captcha solution submitted');
  await page.waitForTimeout(2000);
}

async function solveWithAnticaptcha(captchaInfo, apiKey) {
  const endpoint = 'https://api.anti-captcha.com';

  const createResponse = await fetch(`${endpoint}/createTask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientKey: apiKey,
      task: {
        type: captchaInfo.type === 'recaptcha' ? 'RecaptchaV2TaskProxyless' : 'HCaptchaTaskProxyless',
        websiteURL: captchaInfo.url,
        websiteKey: captchaInfo.sitekey
      }
    })
  });

  const createResult = await createResponse.json();
  if (createResult.errorId > 0) throw new Error(createResult.errorDescription);

  const taskId = createResult.taskId;

  // Poll for result
  for (let i = 0; i < 60; i++) {
    await randomDelay(2000, 3000);

    const response = await fetch(`${endpoint}/getTaskResult`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientKey: apiKey, taskId })
    });

    const result = await response.json();
    if (result.errorId > 0) throw new Error(result.errorDescription);
    if (result.status === 'ready') {
      return result.solution.gRecaptchaResponse || result.solution.token;
    }
  }

  throw new Error('Captcha timeout');
}

async function solveWith2Captcha(captchaInfo, apiKey) {
  // Similar implementation
  console.log('2Captcha solving not yet implemented');
  return null;
}

async function solveWithCapsolver(captchaInfo, apiKey) {
  // Similar implementation
  console.log('CapSolver solving not yet implemented');
  return null;
}

async function scrollToLoadAll(page) {
  let previousHeight = 0;
  let currentHeight = await page.evaluate(() => document.body.scrollHeight);

  while (currentHeight > previousHeight) {
    previousHeight = currentHeight;

    // Scroll in steps (human-like)
    for (let i = 0; i < 3; i++) {
      await page.evaluate((step) => {
        window.scrollBy(0, window.innerHeight / 3 * (step + 1));
      }, i);
      await randomDelay(300, 800);
    }

    await randomDelay(1000, 2000);
    currentHeight = await page.evaluate(() => document.body.scrollHeight);

    // Safety limit
    if (currentHeight / 1000 > 20) break;
  }
}

async function extractListings(page) {
  // First, let's debug what's on the page
  const debugInfo = await page.evaluate(() => {
    const nextDataEl = document.getElementById('__NEXT_DATA__');

    return {
      hasNextData: !!nextDataEl,
      nextDataContent: nextDataEl ? nextDataEl.textContent.substring(0, 500) : null,
      pageTitle: document.title,
      bodyText: document.body.textContent.substring(0, 200)
    };
  });

  console.log('\n🔍 DEBUG INFO:');
  console.log('Has __NEXT_DATA__:', debugInfo.hasNextData);
  console.log('Page title:', debugInfo.pageTitle);
  console.log('Body preview:', debugInfo.bodyText);
  if (debugInfo.nextDataContent) {
    console.log('__NEXT_DATA__ preview:', debugInfo.nextDataContent);
  }

  // Save page HTML for debugging
  const html = await page.content();
  const fs = await import('fs');
  fs.writeFileSync('depop-debug-page.html', html);
  console.log('💾 Saved page HTML to depop-debug-page.html\n');

  return await page.evaluate(() => {
    const nextDataEl = document.getElementById('__NEXT_DATA__');
    if (!nextDataEl) {
      console.log('❌ No __NEXT_DATA__ element found');
      return [];
    }

    try {
      const data = JSON.parse(nextDataEl.textContent);

      console.log('📦 Data keys:', Object.keys(data));
      console.log('📦 Props keys:', data.props ? Object.keys(data.props) : 'no props');
      console.log('📦 PageProps keys:', data.props?.pageProps ? Object.keys(data.props.pageProps) : 'no pageProps');

      let products = data?.props?.pageProps?.products ||
                    data?.props?.pageProps?.shop?.products ||
                    data?.props?.pageProps?.initialReduxState?.products?.products ||
                    Object.values(data?.props?.pageProps?.initialReduxState?.entities?.products || {});

      if (!Array.isArray(products)) {
        console.log('❌ Products is not an array:', typeof products);
        return [];
      }

      console.log(`✅ Found ${products.length} products`);

      return products.map(p => ({
        id: p.id || p.slug,
        title: p.name || p.title || p.description,
        price: p.price?.priceAmount || p.price || 0,
        description: p.description,
        images: p.pictures?.map(pic => pic.url || pic) || [],
        brand: p.brandName || p.brand,
        size: p.size,
        condition: p.condition,
        category: p.categories?.[0] || p.category,
        sold: p.sold || p.status === 'sold',
        url: `https://www.depop.com/products/${p.slug || p.id}`
      }));

    } catch (e) {
      console.error('Failed to parse __NEXT_DATA__:', e.message);
      return [];
    }
  });
}

function randomDelay(min, max) {
  const delay = Math.floor(Math.random() * (max - min + 1)) + min;
  return new Promise(resolve => setTimeout(resolve, delay));
}

// Run if called directly
import { fileURLToPath } from 'url';
import { resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const isMainModule = process.argv[1] && resolve(process.argv[1]) === __filename;

if (isMainModule) {
  fetchDepopListings(username)
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

export { fetchDepopListings };
