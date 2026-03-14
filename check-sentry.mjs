import https from 'https';

const SENTRY_TOKEN = 'YOUR_SENTRY_TOKEN_HERE';
const ORG_SLUG = 'mickey-kearney';  // Use actual org slug
const PROJECT_SLUG = 'javascript-react';  // Use actual project slug

// First, let's get the org info
const orgOptions = {
  hostname: 'sentry.io',
  path: '/api/0/organizations/',
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${SENTRY_TOKEN}`,
    'Content-Type': 'application/json'
  }
};

console.log('Fetching organizations...\n');

const orgReq = https.request(orgOptions, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log(`Org Status Code: ${res.statusCode}`);
    if (data) {
      try {
        const orgs = JSON.parse(data);
        console.log('Organizations:', JSON.stringify(orgs, null, 2));

        if (orgs.length > 0) {
          const org = orgs[0];
          console.log(`\nUsing org: ${org.slug}`);

          // Now get projects for this org
          fetchProjects(org.slug);
        }
      } catch (e) {
        console.error('Parse error:', e.message);
      }
    }
  });
});

orgReq.on('error', (e) => console.error('Org request failed:', e.message));
orgReq.end();

function fetchProjects(orgSlug) {
  const projOptions = {
    hostname: 'sentry.io',
    path: `/api/0/organizations/${orgSlug}/projects/`,
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${SENTRY_TOKEN}`,
      'Content-Type': 'application/json'
    }
  };

  const projReq = https.request(projOptions, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      console.log(`Projects Status Code: ${res.statusCode}`);
      if (data) {
        try {
          const projects = JSON.parse(data);
          console.log('\nProjects:');
          projects.forEach(p => console.log(`  - ${p.slug} (${p.name})`));

          if (projects.length > 0) {
            fetchIssues(orgSlug, projects[0].slug);
          }
        } catch (e) {
          console.error('Parse error:', e.message);
        }
      }
    });
  });

  projReq.on('error', (e) => console.error('Project request failed:', e.message));
  projReq.end();
}

function fetchIssues(orgSlug, projectSlug) {
  const options = {
    hostname: 'sentry.io',
    path: `/api/0/projects/${orgSlug}/${projectSlug}/issues/?query=is:unresolved`,
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${SENTRY_TOKEN}`,
      'Content-Type': 'application/json'
    }
  };

  const req = https.request(options, (res) => {
  console.log(`Status Code: ${res.statusCode}`);
  console.log('Headers:', res.headers);

  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log('Response length:', data.length);
    if (!data || data.length === 0) {
      console.log('Empty response received');
      return;
    }

    try {
      const issues = JSON.parse(data);
      console.log(`\n📊 Found ${issues.length} unresolved issues:\n`);

      issues.forEach((issue, i) => {
        console.log(`${i + 1}. [${issue.id}] ${issue.title}`);
        console.log(`   Count: ${issue.count} | First seen: ${new Date(issue.firstSeen).toLocaleString()}`);
        console.log(`   Last seen: ${new Date(issue.lastSeen).toLocaleString()}`);
        console.log(`   Level: ${issue.level} | Status: ${issue.status}`);
        if (issue.culprit) console.log(`   Culprit: ${issue.culprit}`);
        console.log('');
      });
    } catch (e) {
      console.error('Error parsing response:', e.message);
      console.log('Raw response:', data);
    }
  });
});

  req.on('error', (e) => {
    console.error('Request failed:', e.message);
  });

  req.end();
}
