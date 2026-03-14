import https from 'https';

const SENTRY_TOKEN = 'YOUR_SENTRY_TOKEN_HERE';
const ORG_SLUG = 'harrys123-rh';
const PROJECT_SLUG = 'vite-react';
const ISSUE_ID = '7088648185';

const options = {
  hostname: 'sentry.io',
  path: `/api/0/projects/${ORG_SLUG}/${PROJECT_SLUG}/issues/${ISSUE_ID}/`,
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${SENTRY_TOKEN}`,
    'Content-Type': 'application/json'
  }
};

console.log('Fetching issue details...\n');

const req = https.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    if (data) {
      try {
        const issue = JSON.parse(data);
        console.log('📋 ISSUE DETAILS:\n');
        console.log(`Title: ${issue.title}`);
        console.log(`ID: ${issue.id}`);
        console.log(`Status: ${issue.status}`);
        console.log(`Level: ${issue.level}`);
        console.log(`Count: ${issue.count}`);
        console.log(`First seen: ${new Date(issue.firstSeen).toLocaleString()}`);
        console.log(`Last seen: ${new Date(issue.lastSeen).toLocaleString()}`);
        console.log(`Culprit: ${issue.culprit}`);
        console.log(`\nMetadata:`, JSON.stringify(issue.metadata, null, 2));

        // Get latest event
        fetchLatestEvent(ORG_SLUG, PROJECT_SLUG, ISSUE_ID);
      } catch (e) {
        console.error('Parse error:', e.message);
        console.log('Raw:', data.substring(0, 500));
      }
    }
  });
});

req.on('error', (e) => console.error('Request failed:', e.message));
req.end();

function fetchLatestEvent(orgSlug, projectSlug, issueId) {
  const eventOptions = {
    hostname: 'sentry.io',
    path: `/api/0/projects/${orgSlug}/${projectSlug}/issues/${issueId}/events/latest/`,
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${SENTRY_TOKEN}`,
      'Content-Type': 'application/json'
    }
  };

  console.log('\n📊 LATEST EVENT:\n');

  const eventReq = https.request(eventOptions, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      if (data) {
        try {
          const event = JSON.parse(data);
          console.log(`Event ID: ${event.id}`);
          console.log(`Message: ${event.message}`);
          console.log(`Platform: ${event.platform}`);
          console.log(`Environment: ${event.environment || 'N/A'}`);
          console.log(`User: ${event.user ? JSON.stringify(event.user) : 'N/A'}`);

          if (event.exception && event.exception.values) {
            console.log('\n🔴 EXCEPTION:\n');
            event.exception.values.forEach((exc, i) => {
              console.log(`${i + 1}. ${exc.type}: ${exc.value}`);
              if (exc.stacktrace && exc.stacktrace.frames) {
                console.log('\n  Stack Trace:');
                exc.stacktrace.frames.slice(-5).forEach(frame => {
                  console.log(`    ${frame.filename}:${frame.lineno} in ${frame.function}`);
                  if (frame.context_line) {
                    console.log(`      > ${frame.context_line.trim()}`);
                  }
                });
              }
            });
          }

          if (event.breadcrumbs && event.breadcrumbs.values) {
            console.log('\n🍞 BREADCRUMBS:\n');
            event.breadcrumbs.values.slice(-5).forEach((bc, i) => {
              console.log(`  ${i + 1}. [${bc.level}] ${bc.category}: ${bc.message || JSON.stringify(bc.data)}`);
            });
          }

          if (event.request) {
            console.log('\n🌐 REQUEST:\n');
            console.log(`  URL: ${event.request.url}`);
            console.log(`  Method: ${event.request.method}`);
            if (event.request.headers) {
              console.log(`  Headers:`, Object.keys(event.request.headers).join(', '));
            }
          }

        } catch (e) {
          console.error('Parse error:', e.message);
        }
      }
    });
  });

  eventReq.on('error', (e) => console.error('Event request failed:', e.message));
  eventReq.end();
}
