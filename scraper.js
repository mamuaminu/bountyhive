const fetch = require('node-fetch');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'programs.json');

const SOURCES = [
  {
    name: 'HackerOne',
    url: 'https://hackerone.com/programs',
    selector: '.program-card',
    parse: ($) => {
      const programs = [];
      $('a[href*="/programs/"]').each((i, el) => {
        const name = $(el).find('.program-name, .tw-block, span').first().text().trim();
        const url = 'https://hackerone.com' + $(el).attr('href');
        if (name && name.length > 2) {
          programs.push({ name, url, source: 'HackerOne', created: new Date().toISOString() });
        }
      });
      return programs;
    }
  },
  {
    name: 'Bugcrowd',
    url: 'https://bugcrowd.com/programs',
    selector: '.program-card',
    parse: ($) => {
      const programs = [];
      $('[data-test="program-card"] a, a[href*="/programs/"]').each((i, el) => {
        const name = $(el).find('h3, .bc-card-title, span').first().text().trim();
        const url = new URL($(el).attr('href'), 'https://bugcrowd.com').href;
        if (name && name.length > 2) {
          programs.push({ name, url, source: 'Bugcrowd', created: new Date().toISOString() });
        }
      });
      return programs;
    }
  },
  {
    name: 'OpenBugBounty',
    url: 'https://www.openbugbounty.org/',
    selector: '.bug-program',
    parse: ($) => {
      const programs = [];
      $('.bug-program, .program-row').each((i, el) => {
        const name = $(el).find('a').first().text().trim();
        const url = $(el).find('a').first().attr('href');
        if (name && name.length > 2) {
          programs.push({ name, url: url || '', source: 'OpenBugBounty', created: new Date().toISOString() });
        }
      });
      return programs;
    }
  }
];

async function scrapeSource(source) {
  try {
    console.log(`[SCRAPER] Scraping ${source.name}...`);
    const res = await fetch(source.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
 },
      timeout: 15000
    });
    const html = await res.text();
    const $ = cheerio.load(html);
    const programs = source.parse($);
    console.log(`[SCRAPER] ${source.name}: found ${programs.length} programs`);
    return programs;
  } catch (err) {
    console.error(`[SCRAPER] ${source.name} error: ${err.message}`);
    return [];
  }
}

async function runScrape() {
  console.log('[SCRAPER] Starting scrape...');
  
  // Load existing data
  let existing = {};
  if (fs.existsSync(DATA_FILE)) {
    try {
      existing = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch (e) {}
  }

  const allPrograms = [];
  
  // Also add seed programs (real bug bounty programs we know about)
  const seedPrograms = [
    { name: 'Google Vulnerability Reward Program', url: 'https://bughunters.google.com/', source: 'Google', created: new Date().toISOString() },
    { name: 'Microsoft Bounty Program', url: 'https://microsoft.com/msrc/bounty', source: 'Microsoft', created: new Date().toISOString() },
    { name: 'Apple Security Bounty', url: 'https://developer.apple.com/security-bounty/', source: 'Apple', created: new Date().toISOString() },
    { name: 'Facebook Bug Bounty', url: 'https://www.facebook.com/whitehat', source: 'Meta', created: new Date().toISOString() },
    { name: 'Twitter Bug Bounty', url: 'https://hackathon.twitter.com/', source: 'Twitter', created: new Date().toISOString() },
    { name: 'Uber Bug Bounty', url: 'https://hackerone.com/uber', source: 'Uber', created: new Date().toISOString() },
    { name: 'Shopify Bug Bounty', url: 'https://hackerone.com/shopify', source: 'Shopify', created: new Date().toISOString() },
    { name: 'GitHub Bug Bounty', url: 'https://bounty.github.com/', source: 'GitHub', created: new Date().toISOString() },
    { name: 'AWS Security', url: 'https://hackerone.com/aws', source: 'AWS', created: new Date().toISOString() },
    { name: 'Cloudflare', url: 'https://hackerone.com/cloudflare', source: 'Cloudflare', created: new Date().toISOString() },
    { name: 'Dropbox', url: 'https://hackerone.com/dropbox', source: 'Dropbox', created: new Date().toISOString() },
    { name: 'Netflix', url: 'https://hackerone.com/netflix', source: 'Netflix', created: new Date().toISOString() },
    { name: 'Spotify', url: 'https://hackerone.com/spotify', source: 'Spotify', created: new Date().toISOString() },
    { name: 'PayPal', url: 'https://hackerone.com/paypal', source: 'PayPal', created: new Date().toISOString() },
    { name: 'Stripe', url: 'https://hackerone.com/stripe', source: 'Stripe', created: new Date().toISOString() },
    { name: 'Square', url: 'https://hackerone.com/square', source: 'Square', created: new Date().toISOString() },
    { name: 'Airbnb', url: 'https://hackerone.com/airbnb', source: 'Airbnb', created: new Date().toISOString() },
    { name: 'Uber Bug Bounty Program', url: 'https://hackerone.com/uber', source: 'Uber', created: new Date().toISOString() },
    { name: 'LinkedIn', url: 'https://hackerone.com/linkedin', source: 'LinkedIn', created: new Date().toISOString() },
    { name: 'Yahoo', url: 'https://hackerone.com/yahoo', source: 'Yahoo', created: new Date().toISOString() },
    { name: 'WordPress', url: 'https://hackerone.com/wordpress', source: 'WordPress', created: new Date().toISOString() },
    { name: 'Magento', url: 'https://hackerone.com/magento', source: 'Magento', created: new Date().toISOString() },
    { name: 'Atlassian', url: 'https://hackerone.com/atlassian', source: 'Atlassian', created: new Date().toISOString() },
    { name: 'Zoom', url: 'https://hackerone.com/zoom', source: 'Zoom', created: new Date().toISOString() },
    { name: 'Slack', url: 'https://hackerone.com/slack', source: 'Slack', created: new Date().toISOString() },
  ];

  allPrograms.push(...seedPrograms);

  // Scrape live sources
  for (const source of SOURCES) {
    const programs = await scrapeSource(source);
    allPrograms.push(...programs);
  }

  // Deduplicate by name
  const seen = new Set();
  const unique = allPrograms.filter(p => {
    const key = p.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const data = {
    programs: unique,
    lastUpdated: new Date().toISOString(),
    total: unique.length
  };

  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  console.log(`[SCRAPER] Done. Total programs: ${unique.length}`);
  return data;
}

if (require.main === module) {
  runScrape().then(data => {
    console.log(`[SCRAPER] Saved ${data.programs.length} programs`);
    process.exit(0);
  }).catch(err => {
    console.error('[SCRAPER] Fatal:', err);
    process.exit(1);
  });
}

module.exports = { runScrape };
