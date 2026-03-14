import https from 'https';

const SENTRY_TOKEN = 'YOUR_SENTRY_TOKEN_HERE';
const ORG_SLUG = 'harrys123-rh';
const PROJECT_SLUG = 'vite-react';

console.log('🔍 Fetching ALL Sentry errors (last 24 hours)...\n');

const options = {
  hostname: 'sentry.io',
  path: `/api/0/projects/${ORG_SLUG}/${PROJECT_SLUG}/issues/?query=`,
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
    if (data && data.length > 0) {
      try {
        const issues = JSON.parse(data);
        console.log(`📊 Found ${issues.length} total issues:\n`);

        issues.forEach((issue, i) => {
          console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
          console.log(`${i + 1}. Issue ID: ${issue.id}`);
          console.log(`   Title: ${issue.title}`);
          console.log(`   Status: ${issue.status}`);
          console.log(`   Level: ${issue.level}`);
          console.log(`   Count: ${issue.count} occurrences`);
          console.log(`   First seen: ${new Date(issue.firstSeen).toLocaleString()}`);
          console.log(`   Last seen: ${new Date(issue.lastSeen).toLocaleString()}`);

          if (issue.culprit) {
            console.log(`   Culprit: ${issue.culprit}`);
          }

          // Show tags
          if (issue.tags && issue.tags.length > 0) {
            const tags = issue.tags.map(t => `${t.key}=${t.value}`).join(', ');
            console.log(`   Tags: ${tags}`);
          }

          // Show environment
          if (issue.metadata && issue.metadata.value) {
            console.log(`   Environment: ${issue.metadata.value}`);
          }

          console.log('');
        });

        console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

        // Summary
        const errorCount = issues.filter(i => i.level === 'error').length;
        const warningCount = issues.filter(i => i.level === 'warning').length;
        const infoCount = issues.filter(i => i.level === 'info').length;

        console.log('SUMMARY:');
        console.log(`  Errors: ${errorCount}`);
        console.log(`  Warnings: ${warningCount}`);
        console.log(`  Info: ${infoCount}`);
        console.log(`  Total: ${issues.length}`);

      } catch (e) {
        console.error('Parse error:', e.message);
      }
    }
  });
});

req.on('error', (e) => console.error('Request failed:', e.message));
req.end();
