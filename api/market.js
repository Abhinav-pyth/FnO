import { INDEX_CONFIG, round, sendJson, nseFetch, parseRequestUrl } from "./_utils.js";

const fallbackIndices = [
  { name: "NIFTY 50", last: 23997.55, change: -180.1, percent: -0.74 },
  { name: "NIFTY BANK", last: 54100.4, change: -310.8, percent: -0.57 },
  { name: "NIFTY FINANCIAL SERVICES", last: 25840.2, change: -92.5, percent: -0.36 },
  { name: "NIFTY MID SELECT", last: 12460.7, change: -80.2, percent: -0.64 },
  { name: "INDIA VIX", last: 12.85, change: 0.35, percent: 2.8 }
];

const fallbackStocks = [
  { symbol: "RELIANCE", last: 1438.4, percent: 0.42, signal: "steady" },
  { symbol: "HDFCBANK", last: 1924.7, percent: -0.38, signal: "soft" },
  { symbol: "ICICIBANK", last: 1460.1, percent: 0.31, signal: "steady" },
  { symbol: "TCS", last: 3924.3, percent: -0.26, signal: "soft" },
  { symbol: "SBIN", last: 812.6, percent: 0.64, signal: "firm" },
  { symbol: "INFY", last: 1544.5, percent: -0.45, signal: "soft" }
];

function makeFallbackOptions(symbol) {
  const config = INDEX_CONFIG[symbol] || INDEX_CONFIG.NIFTY;
  const underlying = fallbackIndices.find((item) => item.name === config.indexName)?.last || 24000;
  const step = symbol === "BANKNIFTY" ? 100 : 50;
  const base = Math.round(underlying / step) * step;
  const strikes = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((offset) => base + offset * step);

  return strikes.flatMap((strike, index) => {
    const distance = Math.abs(strike - underlying);
    const cePrice = Math.max(8, 120 - distance * 0.16 + index * 1.7);
    const pePrice = Math.max(8, 118 - distance * 0.16 + (8 - index) * 1.5);
    return [
      {
        type: "CE",
        strike,
        ltp: round(cePrice),
        change: round(index - 4),
        iv: round(12 + distance / 600),
        oi: 100000 + index * 18000,
        changeOi: index >= 4 ? 9000 : -4000,
        volume: 12000 + index * 1300,
        expiry: "Nearest",
        underlying
      },
      {
        type: "PE",
        strike,
        ltp: round(pePrice),
        change: round(4 - index),
        iv: round(13 + distance / 550),
        oi: 95000 + (8 - index) * 17000,
        changeOi: index <= 4 ? 8500 : -3500,
        volume: 11500 + (8 - index) * 1200,
        expiry: "Nearest",
        underlying
      }
    ];
  });
}

function normalizeIndexRow(row) {
  return {
    name: row.index || row.name || row.indexName,
    last: round(row.last || row.lastPrice || row.latest || row.value),
    change: round(row.variation || row.change || row.netChange),
    percent: round(row.percentChange || row.percChange || row.pChange)
  };
}

function normalizeOptions(chain, symbol) {
  const records = chain?.records || {};
  const expiry = records.expiryDates?.[0];
  const rows = Array.isArray(records.data) ? records.data : [];
  const lotSize = INDEX_CONFIG[symbol]?.lotSize || 1;
  const underlying = round(records.underlyingValue || rows.find((row) => row.CE || row.PE)?.CE?.underlyingValue);
  const normalized = [];
  let ceOi = 0;
  let peOi = 0;

  for (const row of rows) {
    if (expiry && row.expiryDate !== expiry) continue;

    for (const type of ["CE", "PE"]) {
      const leg = row[type];
      if (!leg || !leg.lastPrice) continue;

      const item = {
        type,
        strike: Number(row.strikePrice),
        ltp: round(leg.lastPrice),
        change: round(leg.change),
        iv: round(leg.impliedVolatility),
        oi: Number(leg.openInterest || 0),
        changeOi: Number(leg.changeinOpenInterest || 0),
        volume: Number(leg.totalTradedVolume || 0),
        expiry: row.expiryDate || expiry || "Nearest",
        underlying: round(leg.underlyingValue || underlying),
        lotSize
      };

      if (type === "CE") ceOi += item.oi;
      if (type === "PE") peOi += item.oi;
      normalized.push(item);
    }
  }

  normalized.sort((a, b) => Math.abs(a.strike - underlying) - Math.abs(b.strike - underlying));

  return {
    options: normalized.slice(0, 80),
    pcr: ceOi ? round(peOi / ceOi, 2) : null,
    underlying
  };
}

function normalizeMarketStatus(data) {
  const market = data?.marketState?.find((row) => /Capital Market|Derivatives/i.test(row.market));
  return {
    label: market?.marketStatus || "Status unavailable",
    time: market?.tradeDate || new Date().toISOString(),
    source: market ? "NSE market status" : "Fallback"
  };
}

function normalizeFnoStocks(data) {
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows
    .filter((row) => row.symbol && Number.isFinite(Number(row.pChange)))
    .sort((a, b) => Math.abs(Number(b.pChange)) - Math.abs(Number(a.pChange)))
    .slice(0, 10)
    .map((row) => ({
      symbol: row.symbol,
      last: round(row.lastPrice),
      percent: round(row.pChange),
      signal: Number(row.pChange) >= 0 ? "firm" : "soft"
    }));
}

function sentimentFrom(indices, selectedIndex, pcr) {
  const selected = indices.find((item) => item.name === selectedIndex.indexName) || indices[0];
  const bank = indices.find((item) => item.name === "NIFTY BANK");
  const vix = indices.find((item) => item.name === "INDIA VIX");
  let score = 0;

  score += (selected?.percent || 0) * 1.4;
  score += (bank?.percent || 0) * 0.55;
  score -= Math.max(0, vix?.percent || 0) * 0.24;
  if (pcr) score += (pcr - 1) * 0.8;

  const tone = score > 0.35 ? "Bullish" : score < -0.35 ? "Bearish" : "Balanced";

  return {
    tone,
    score: round(score, 2),
    bias: tone === "Bullish" ? "Prefer CE pullbacks" : tone === "Bearish" ? "Prefer PE bounces" : "Wait for range break",
    reason: `Index ${selected?.percent ?? 0}%, bank ${bank?.percent ?? 0}%, VIX ${vix?.percent ?? 0}%, PCR ${pcr ?? "n/a"}`
  };
}

export default async function handler(req, res) {
  const url = parseRequestUrl(req);
  const symbol = (url.searchParams.get("index") || "NIFTY").toUpperCase();
  const config = INDEX_CONFIG[symbol] || INDEX_CONFIG.NIFTY;
  const warnings = [];
  let source = "live";

  const [chainResult, indicesResult, statusResult, fnoResult] = await Promise.allSettled([
    nseFetch(`/api/option-chain-indices?symbol=${encodeURIComponent(config.optionSymbol)}`),
    nseFetch("/api/allIndices"),
    nseFetch("/api/marketStatus"),
    nseFetch("/api/equity-stockIndices?index=SECURITIES%20IN%20F%26O")
  ]);

  let optionPayload;
  if (chainResult.status === "fulfilled") {
    optionPayload = normalizeOptions(chainResult.value, config.optionSymbol);
  } else {
    source = "fallback";
    warnings.push("NSE option-chain data is unavailable; showing fallback sample rows.");
    optionPayload = {
      options: makeFallbackOptions(config.optionSymbol),
      pcr: 1.02,
      underlying: fallbackIndices.find((item) => item.name === config.indexName)?.last || 0
    };
  }

  let indices;
  if (indicesResult.status === "fulfilled") {
    const rows = Array.isArray(indicesResult.value?.data) ? indicesResult.value.data.map(normalizeIndexRow) : [];
    indices = [
      ...Object.values(INDEX_CONFIG).map((item) => rows.find((row) => row.name === item.indexName)).filter(Boolean),
      rows.find((row) => row.name === "INDIA VIX")
    ].filter(Boolean);
  } else {
    source = "fallback";
    warnings.push("NSE index snapshot is unavailable; using cached-style sample levels.");
    indices = fallbackIndices;
  }

  const marketStatus = statusResult.status === "fulfilled"
    ? normalizeMarketStatus(statusResult.value)
    : { label: "Status unavailable", time: new Date().toISOString(), source: "Fallback" };

  const fnoStocks = fnoResult.status === "fulfilled" ? normalizeFnoStocks(fnoResult.value) : fallbackStocks;
  const sentiment = sentimentFrom(indices, config, optionPayload.pcr);

  sendJson(res, 200, {
    updatedAt: new Date().toISOString(),
    source,
    warnings,
    selected: {
      symbol: config.optionSymbol,
      label: config.label,
      lotSize: config.lotSize
    },
    marketStatus,
    indices,
    sentiment,
    optionChain: optionPayload,
    fnoStocks
  });
}
