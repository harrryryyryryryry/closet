import https from 'https';

const SENTRY_TOKEN = 'YOUR_SENTRY_TOKEN_HERE';
const ORG_SLUG = 'harrys123-rh';
const PROJECT_SLUG = 'vite-react';

console.log('🔍 Checking for Chrome Extension errors in Sentry...\n');

const options = {
  hostname: 'sentry.io',
  path: `/api/0/projects/${ORG_SLUG}/${PROJECT_SLUG}/issues/?query=tags[source]:depop-extension`,
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${SENTRY_TOKEN}`,
    'Content-Type': 'application/json'
  }
};

const req = https.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log(`Status: ${res.statusCode}\n`);

    if (data && data.length > 0) {
      try {
        const issues = JSON.parse(data);

        if (issues.length === 0) {
          console.log('❌ No extension errors found yet.');
          console.log('\nTo generate test errors:');
          console.log('1. Reload the extension in Chrome');
          console.log('2. Open the extension popup');
          console.log('3. Check DevTools console for Sentry messages');
          console.log('4. Run this script again in 10-20 seconds');
        } else {
          console.log(`✅ Found ${issues.length} extension issues:\n`);

          issues.forEach((issue, i) => {
            console.log(`${i + 1}. [${issue.id}] ${issue.title}`);
            console.log(`   Environment: ${issue.metadata?.value || 'N/A'}`);
            console.log(`   Component: ${issue.tags?.component || 'N/A'}`);
            console.log(`   Count: ${issue.count} | Level: ${issue.level}`);
            console.log(`   First seen: ${new Date(issue.firstSeen).toLocaleString()}`);
            console.log(`   Last seen: ${new Date(issue.lastSeen).toLocaleString()}`);
            console.log('');
          });
        }
      } catch (e) {
        console.error('Parse error:', e.message);
        console.log('Raw response (first 500 chars):', data.substring(0, 500));
      }
    } else {
      console.log('❌ Empty response from Sentry');
    }
  });
});

req.on('error', (e) => console.error('Request failed:', e.message));
req.end();
