# 🐝 BountyHive

> All bug bounty programs in one place. Search, track, and get alerts for new opportunities.

## What it is

BountyHive is a bug bounty program aggregator that scrapes and consolidates programs from HackerOne, Bugcrowd, OpenBugBounty, and major VRP programs (Google, Microsoft, Apple, Meta, etc.) into a single searchable database.

## Problem it solves

Bug bounty hunters waste hours checking multiple platforms for new programs. BountyHive solves this by:
- **One-click access** to all programs across all platforms
- **Instant alerts** when new programs are listed (PRO tier)
- **Smart search** across program names and sources
- **Weekly digest** for free users

## How it makes money

| Tier | Price | Revenue Model |
|------|-------|--------------|
| Free | $0 | Weekly digest, limited searches |
| PRO | $9/mo | Instant email/Slack alerts, API access |
| TEAM | $29/mo | Multi-seat, CSV export, white-label |

**Future monetization:**
- Affiliate links to security tools (Burp Suite, Nuclei, etc.)
- Sponsored program listings
- Lead gen for pentest/VAPT service providers
- API access subscriptions ($29-99/mo for security teams)

## Tech Stack

- **Node.js + Express** — API server
- **Cheerio + node-fetch** — Web scraping
- **Static HTML/JS frontend** — No build step, instant deploy
- **JSON file storage** — Zero database cost

## Quick Start

```bash
npm install
npm start # starts server + runs initial scrape
npm run scrape  # manual re-scrape
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|------------|
| GET | `/api/programs` | List all programs (paginated) |
| GET | `/api/programs?search=google` | Search programs |
| GET | `/api/programs?source=HackerOne` | Filter by source |
| GET | `/api/sources` | Get source breakdown |
| POST | `/api/subscribe` | Subscribe for alerts |
| GET | `/api/pricing` | Get pricing tiers |
| GET | `/api/new?since=2026-01-01` | Get new programs since date |

## Deploy

```bash
# Render (free tier)
git push origin main  # with Render.toml

# Railway
railway init && railway up

# Any Node.js host
npm install && npm start
```

## Roadmap

- [ ] Stripe/LemonSqueezy integration for paid tiers
- [ ] Slack/Discord webhook notifications
- [ ] Program detail pages with scope/ranges
- [ ] API key authentication for PRO users
- [ ] Email automation via SendGrid/Resend
- [ ] Affiliate links to security tool stores
- [ ] Mobile-responsive UI / PWA

## License

MIT
