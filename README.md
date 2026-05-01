# FnO Morning Desk

A Vercel-ready morning dashboard for Indian F&O traders. It helps size an "amount to add today", scans affordable option-buying candidates against a small target, and shows India-focused sentiment, news, and action items.

## What it uses

- NSE website JSON endpoints for market status, index option chains, index snapshots, corporate actions, and F&O stock movers.
- Google News RSS and Moneycontrol RSS for India market headlines.
- No paid keys or broker credentials.
- Vanilla HTML, CSS, and JavaScript plus Vercel serverless functions.

## Important trading note

This is an educational scanner, not investment advice or an order-placement system. Free public endpoints can be delayed, blocked, incomplete, or subject to source terms that restrict aggregation and commercial use. Verify prices, lot sizes, margin, liquidity, and risk in your broker terminal before placing any trade. Use an approved broker or exchange data feed before making this public or commercial.

## Local development

```bash
npm.cmd run dev
```

Open `http://localhost:4173`.

## Checks

```bash
npm.cmd run check
```

## Deploy

The project is configured for Vercel. The root contains `vercel.json`, static assets, and `/api` functions.
