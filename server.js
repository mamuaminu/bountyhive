const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'programs.json');
const SUBSCRIBERS_FILE = path.join(__dirname, 'subscribers.json');
const ALERTS_FILE = path.join(__dirname, 'alerts.json');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── DATA HELPERS ───────────────────────────────────────────────
function loadData() {
  if (!fs.existsSync(DATA_FILE)) return { programs: [], lastUpdated: null, total: 0 };
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function loadSubscribers() {
  if (!fs.existsSync(SUBSCRIBERS_FILE)) return [];
  return JSON.parse(fs.readFileSync(SUBSCRIBERS_FILE, 'utf8'));
}

function saveSubscribers(subs) {
  fs.writeFileSync(SUBSCRIBERS_FILE, JSON.stringify(subs, null, 2));
}

function loadAlerts() {
  if (!fs.existsSync(ALERTS_FILE)) return [];
  return JSON.parse(fs.readFileSync(ALERTS_FILE, 'utf8'));
}

function saveAlerts(alerts) {
  fs.writeFileSync(ALERTS_FILE, JSON.stringify(alerts, null, 2));
}

// ─── API ROUTES ────────────────────────────────────────────────

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// List all programs (with pagination)
app.get('/api/programs', (req, res) => {
  const data = loadData();
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const source = req.query.source;
  const search = req.query.search;

  let programs = data.programs || [];
  
  if (source) {
    programs = programs.filter(p => p.source.toLowerCase() === source.toLowerCase());
  }
  
  if (search) {
    const q = search.toLowerCase();
    programs = programs.filter(p => 
      p.name.toLowerCase().includes(q) || 
      (p.source && p.source.toLowerCase().includes(q))
    );
  }

  const total = programs.length;
  const start = (page - 1) * limit;
  const paginated = programs.slice(start, start + limit);

  res.json({
    programs: paginated,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    lastUpdated: data.lastUpdated
  });
});

// Get sources breakdown
app.get('/api/sources', (req, res) => {
  const data = loadData();
  const sources = {};
  for (const p of (data.programs || [])) {
    sources[p.source] = (sources[p.source] || 0) + 1;
  }
  res.json(sources);
});

// Subscribe for alerts
app.post('/api/subscribe', (req, res) => {
  const { email, tier = 'free' } = req.body;
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email required' });
  }
  
  const subs = loadSubscribers();
  const existing = subs.find(s => s.email === email);
  if (existing) {
    return res.json({ message: 'Already subscribed', tier: existing.tier });
  }
  
  const sub = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    email,
    tier,
    created: new Date().toISOString(),
    active: true
  };
 subs.push(sub);
  saveSubscribers(subs);
  
  res.json({ 
    message: 'Subscribed successfully', 
    subscriberId: sub.id,
    tier,
    nextSteps: tier === 'free' 
      ? 'Upgrade to PRO for instant email alerts when new programs are listed' 
      : 'You will receive alerts for new bug bounty programs'
  });
});

// Get subscriber info
app.get('/api/subscribe/:email', (req, res) => {
  const subs = loadSubscribers();
  const sub = subs.find(s => s.email === req.params.email);
  if (!sub) return res.status(404).json({ error: 'Not found' });
  res.json({ email: sub.email, tier: sub.tier, created: sub.created });
});

// Check for new programs since last check (for polling clients)
app.get('/api/new', (req, res) => {
  const { since } = req.query;
  const data = loadData();
  if (!since) return res.status(400).json({ error: 'since timestamp required' });
  
  const sinceDate = new Date(since);
  const newProgs = (data.programs || []).filter(p => new Date(p.created) > sinceDate);
  
  res.json({ 
    count: newProgs.length, 
    programs: newProgs,
    since
  });
});

// Trigger scrape manually
app.post('/api/scrape', (req, res) => {
  const { key } = req.query;
  if (key !== process.env.SCRAPE_KEY && !process.env.SCRAPE_KEY) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  
  res.json({ message: 'Scraping started...' });
  
  const scrape = spawn('node', ['scraper.js'], { cwd: __dirname });
  scrape.stdout.on('data', d => process.stdout.write(d));
  scrape.stderr.on('data', d => process.stderr.write(d));
  scrape.on('close', code => {
    console.log(`[SERVER] Scrape finished with code ${code}`);
  });
});

// Get pricing info
app.get('/api/pricing', (req, res) => {
  res.json({
    tiers: [
      {
        name: 'Free',
        price: 0,
        features: [
          'Browse all bug bounty programs',
          'Search and filter by source',
          '20 searches per day',
          'Weekly digest email'
        ]
      },
      {
        name: 'PRO',
        price: 9,
        period: 'month',
        features: [
          'Everything in Free',
          'Instant email alerts for new programs',
          'Unlimited searches',
          'Slack/Discord webhook notifications',
          'API access',
          'Priority support'
        ]
      },
      {
        name: 'TEAM',
        price: 29,
        period: 'month',
        features: [
          'Everything in PRO',
          'Up to 5 team members',
          'Program watchlist',
          'Custom filters',
          'Export to CSV',
          'White-label reports'
        ]
      }
    ]
  });
});

// Upgrade subscriber
app.post('/api/upgrade', (req, res) => {
  const { email, tier } = req.body;
  const subs = loadSubscribers();
  const sub = subs.find(s => s.email === email);
  if (!sub) return res.status(404).json({ error: 'Subscriber not found' });
  sub.tier = tier || 'pro';
  saveSubscribers(subs);
  res.json({ message: 'Upgraded', subscriber: sub });
});

// ─── FRONTEND ───────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>BountyHive — Bug Bounty Program Aggregator</title>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0a0a0f; color: #e0e0e0; min-height: 100vh; }
.hero { background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); padding: 60px 20px; text-align: center; border-bottom: 1px solid #1e3a5f; }
.hero h1 { font-size: 2.5em; color: #00d4ff; margin-bottom: 10px; }
.hero p { color: #888; font-size: 1.1em; max-width: 600px; margin: 0 auto 30px; }
.hero .stats { display: flex; justify-content: center; gap: 40px; margin-top: 30px; }
.hero .stat { text-align: center; }
.hero .stat .num { font-size: 2em; font-weight: bold; color: #00d4ff; }
.hero .stat .label { color: #666; font-size: 0.85em; }
.container { max-width: 1200px; margin: 0 auto; padding: 30px 20px; }
.toolbar { display: flex; gap: 10px; margin-bottom: 20px; flex-wrap: wrap; align-items: center; }
.search-box { flex: 1; min-width: 200px; }
.search-box input { width: 100%; padding: 12px 16px; background: #111; border: 1px solid #222; border-radius: 8px; color: #fff; font-size: 1em; }
.search-box input:focus { outline: none; border-color: #00d4ff; }
select { padding: 12px 16px; background: #111; border: 1px solid #222; border-radius: 8px; color: #fff; font-size: 1em; cursor: pointer; }
.btn { padding: 12px 24px; border: none; border-radius: 8px; font-size: 1em; cursor: pointer; font-weight: 600; transition: all 0.2s; }
.btn-primary { background: #00d4ff; color: #000; }
.btn-primary:hover { background: #00bce6; }
.btn-secondary { background: #1e3a5f; color: #00d4ff; }
.programs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
.program-card { background: #111; border: 1px solid #1a1a2e; border-radius: 12px; padding: 20px; transition: all 0.2s; }
.program-card:hover { border-color: #00d4ff; transform: translateY(-2px); }
.program-card .source { font-size: 0.75em; color: #00d4ff; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
.program-card h3 { font-size: 1.1em; margin-bottom: 10px; color: #fff; }
.program-card a { color: #00d4ff; text-decoration: none; font-size: 0.9em; }
.program-card a:hover { text-decoration: underline; }
.subscribe-section { background: #111; border: 1px solid #1e3a5f; border-radius: 12px; padding: 30px; margin-top: 40px; text-align: center; }
.subscribe-section h2 { margin-bottom: 10px; }
.subscribe-section p { color: #666; margin-bottom: 20px; }
.subscribe-form { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; max-width: 500px; margin: 0 auto; }
.subscribe-form input { flex: 1; min-width: 200px; padding: 12px 16px; background: #0a0a0f; border: 1px solid #222; border-radius: 8px; color: #fff; font-size: 1em; }
.pricing { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-top: 40px; }
.price-card { background: #111; border: 1px solid #1a1a2e; border-radius: 12px; padding: 30px; text-align: center; }
.price-card.featured { border-color: #00d4ff; }
.price-card .price { font-size: 2.5em; color: #00d4ff; margin: 15px 0; }
.price-card .price span { font-size: 0.4em; color: #666; }
.price-card ul { list-style: none; text-align: left; margin-top: 15px; }
.price-card li { padding: 6px 0; color: #aaa; font-size: 0.9em; }
.price-card li::before { content: '✓ '; color: #00d4ff; }
.loading { text-align: center; padding: 40px; color: #666; }
.error { color: #ff4444; padding: 20px; text-align: center; }
footer { text-align: center; padding: 30px; color: #333; font-size: 0.85em; margin-top: 60px; border-top: 1px solid #111; }
</style>
</head>
<body>
<div class="hero">
  <h1>🐝 BountyHive</h1>
  <p>All bug bounty programs in one place. Search, track, and get alerts for new opportunities.</p>
  <div class="stats">
    <div class="stat"><div class="num" id="totalPrograms">—</div><div class="label">Programs</div></div>
    <div class="stat"><div class="num" id="totalSources">—</div><div class="label">Sources</div></div>
    <div class="stat"><div class="num" id="lastUpdated">—</div><div class="label">Last Updated</div></div>
  </div>
</div>

<div class="container">
  <div class="toolbar">
    <div class="search-box">
      <input type="text" id="searchInput" placeholder="Search programs (e.g. Google, API, fintech...)">
    </div>
    <select id="sourceFilter">
      <option value="">All Sources</option>
    </select>
    <button class="btn btn-secondary" onclick="loadPrograms()">🔄 Refresh</button>
  </div>

  <div id="programsGrid" class="programs-grid">
    <div class="loading">Loading programs...</div>
  </div>

  <div class="subscribe-section">
    <h2>Never Miss a New Program</h2>
    <p>Get instant email alerts when new bug bounty programs are listed. Free tier: weekly digest. PRO: instant alerts.</p>
    <form class="subscribe-form" onsubmit="subscribe(event)">
      <input type="email" id="subEmail" placeholder="your@email.com" required>
      <button type="submit" class="btn btn-primary">Subscribe Free →</button>
    </form>
    <p id="subStatus" style="margin-top:15px;color:#00d4ff;display:none"></p>
  </div>

  <h2 style="margin-top:50px;margin-bottom:20px;">Pricing</h2>
  <div class="pricing">
    <div class="price-card">
      <h3>Free</h3>
      <div class="price">$0 <span>/month</span></div>
      <ul>
        <li>Browse all programs</li>
        <li>Search & filter</li>
        <li>20 searches/day</li>
        <li>Weekly digest</li>
      </ul>
    </div>
    <div class="price-card featured">
      <h3>PRO ⭐</h3>
      <div class="price">$9 <span>/month</span></div>
      <ul>
        <li>Instant email alerts</li>
        <li>Unlimited searches</li>
        <li>Slack/Discord webhooks</li>
        <li>API access</li>
      </ul>
    </div>
    <div class="price-card">
      <h3>Team</h3>
      <div class="price">$29 <span>/month</span></div>
      <ul>
        <li>Up to 5 members</li>
        <li>Program watchlist</li>
        <li>CSV export</li>
        <li>White-label reports</li>
      </ul>
    </div>
  </div>
</div>

<footer>BountyHive © 2026 — Built for hackers, by hackers 🐝</footer>

<script>
let allPrograms = [];
let sources = {};

async function loadPrograms() {
  const grid = document.getElementById('programsGrid');
  grid.innerHTML = '<div class="loading">Loading...</div>';
  
  try {
    const [progRes, srcRes] = await Promise.all([
      fetch('/api/programs?limit=500'),
      fetch('/api/sources')
    ]);
    const progData = await progRes.json();
    const srcData = await srcRes.json();
    
    allPrograms = progData.programs;
    sources = srcData;
    
    document.getElementById('totalPrograms').textContent = progData.total;
    document.getElementById('totalSources').textContent = Object.keys(srcData).length;
    document.getElementById('lastUpdated').textContent = progData.lastUpdated ? new Date(progData.lastUpdated).toLocaleDateString() : '—';
    
    // Populate source filter
    const sel = document.getElementById('sourceFilter');
    sel.innerHTML = '<option value="">All Sources</option>';
    for (const src in srcData) {
      sel.innerHTML += \`<option value="\${src}">\${src} (\${srcData[src]})</option>\`;
    }
    
    renderPrograms(allPrograms);
  } catch (e) {
    document.getElementById('programsGrid').innerHTML = '<div class="error">Failed to load programs. Try again.</div>';
  }
}

function renderPrograms(programs) {
  const grid = document.getElementById('programsGrid');
  if (!programs.length) {
    grid.innerHTML = '<div class="error">No programs found.</div>';
    return;
  }
  grid.innerHTML = programs.map(p => \`
    <div class="program-card">
      <div class="source">\${p.source}</div>
      <h3>\${p.name}</h3>
      <a href="\${p.url}" target="_blank" rel="noopener">View Program →</a>
    </div>
  \`).join('');
}

document.getElementById('searchInput').addEventListener('input', filterPrograms);
document.getElementById('sourceFilter').addEventListener('change', filterPrograms);

function filterPrograms() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  const src = document.getElementById('sourceFilter').value;
  
  let filtered = allPrograms;
  if (q) filtered = filtered.filter(p => p.name.toLowerCase().includes(q) || (p.source && p.source.toLowerCase().includes(q)));
  if (src) filtered = filtered.filter(p => p.source === src);
  
  renderPrograms(filtered);
}

async function subscribe(e) {
  e.preventDefault();
  const email = document.getElementById('subEmail').value;
  const status = document.getElementById('subStatus');
  
  try {
    const res = await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json();
    status.textContent = data.message + ' ' + (data.nextSteps || '');
    status.style.display = 'block';
  } catch (e) {
    status.textContent = 'Error. Try again.';
    status.style.display = 'block';
  }
}

loadPrograms();
</script>
</body>
</html>`);
});

// ─── STARTUP ────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`[BountyHive] Server running on port ${PORT}`);
  console.log(`[SCRAPER] Initial scrape...`);
  
  // Run initial scrape
  const scrape = spawn('node', ['scraper.js'], { cwd: __dirname });
  scrape.stdout.on('data', d => process.stdout.write(d));
  scrape.stderr.on('data', d => process.stderr.write(d));
  scrape.on('close', code => {
    console.log(`[BountyHive] Initial scrape done (code ${code})`);
  });
});
