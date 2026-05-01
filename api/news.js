import { parseRssItems, safeFetchText, sendJson } from "./_utils.js";

const feeds = [
  {
    name: "Google News India Markets",
    url: "https://news.google.com/rss/search?q=Indian%20stock%20market%20Nifty%20NSE%20when:1d&hl=en-IN&gl=IN&ceid=IN:en"
  },
  {
    name: "Moneycontrol Markets",
    url: "https://www.moneycontrol.com/rss/marketreports.xml"
  },
  {
    name: "Moneycontrol Latest",
    url: "https://www.moneycontrol.com/rss/latestnews.xml"
  }
];

const fallback = [
  {
    title: "Check Gift Nifty, global cues, crude, USDINR, and India VIX before taking a morning option trade.",
    link: "https://www.nseindia.com/market-data/live-market-indices",
    publishedAt: new Date().toUTCString(),
    source: "Fallback checklist"
  },
  {
    title: "Track RBI, SEBI, earnings, and corporate action headlines for same-day gap risk.",
    link: "https://www.nseindia.com/companies-listing/corporate-filings-application",
    publishedAt: new Date().toUTCString(),
    source: "Fallback checklist"
  }
];

function scoreHeadline(title) {
  const text = title.toLowerCase();
  let score = 0;
  for (const word of ["nifty", "sensex", "nse", "stock market", "rbi", "rupee", "fii", "dii", "expiry", "results"]) {
    if (text.includes(word)) score += 1;
  }
  return score;
}

export default async function handler(req, res) {
  const warnings = [];
  const batches = await Promise.allSettled(feeds.map(async (feed) => {
    const xml = await safeFetchText(feed.url);
    return parseRssItems(xml, 8).map((item) => ({ ...item, source: item.source === "RSS" ? feed.name : item.source }));
  }));

  const items = batches.flatMap((result, index) => {
    if (result.status === "fulfilled") return result.value;
    warnings.push(`${feeds[index].name} unavailable.`);
    return [];
  });

  const deduped = new Map();
  for (const item of items) {
    const key = item.title.toLowerCase().replace(/\W+/g, " ").trim();
    if (!deduped.has(key)) deduped.set(key, item);
  }

  const news = [...deduped.values()]
    .sort((a, b) => scoreHeadline(b.title) - scoreHeadline(a.title))
    .slice(0, 10);

  sendJson(res, 200, {
    updatedAt: new Date().toISOString(),
    source: news.length ? "rss" : "fallback",
    warnings,
    items: news.length ? news : fallback
  });
}
