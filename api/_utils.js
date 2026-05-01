const NSE_BASE = "https://www.nseindia.com";

export const INDEX_CONFIG = {
  NIFTY: {
    optionSymbol: "NIFTY",
    indexName: "NIFTY 50",
    lotSize: 65,
    label: "Nifty 50"
  },
  BANKNIFTY: {
    optionSymbol: "BANKNIFTY",
    indexName: "NIFTY BANK",
    lotSize: 30,
    label: "Bank Nifty"
  },
  FINNIFTY: {
    optionSymbol: "FINNIFTY",
    indexName: "NIFTY FINANCIAL SERVICES",
    lotSize: 60,
    label: "Fin Nifty"
  },
  MIDCPNIFTY: {
    optionSymbol: "MIDCPNIFTY",
    indexName: "NIFTY MID SELECT",
    lotSize: 120,
    label: "Midcap Select"
  }
};

export function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "s-maxage=45, stale-while-revalidate=180");
  res.end(JSON.stringify(payload));
}

export function parseRequestUrl(req) {
  return new URL(req.url || "/", "http://localhost");
}

export function clamp(value, min, max) {
  return Math.min(Math.max(Number(value) || 0, min), max);
}

export function round(value, digits = 2) {
  const power = 10 ** digits;
  return Math.round((Number(value) || 0) * power) / power;
}

export function indiaNow() {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
}

export function nseDate(date = indiaNow()) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

export function isoDate(date = indiaNow()) {
  return date.toISOString().slice(0, 10);
}

export function decodeHtml(input = "") {
  return input
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, "")
    .trim();
}

export function parseRssItems(xml = "", limit = 12) {
  const items = [...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)];
  return items.slice(0, limit).map((match) => {
    const block = match[0];
    const read = (tag) => {
      const value = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
      return decodeHtml(value?.[1] || "");
    };

    return {
      title: read("title"),
      link: read("link"),
      publishedAt: read("pubDate") || read("dc:date"),
      source: read("source") || "RSS"
    };
  }).filter((item) => item.title);
}

export async function safeFetchText(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "accept": "application/rss+xml, application/xml, text/xml, text/html, */*",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36"
      }
    });

    if (!response.ok) {
      throw new Error(`Fetch failed ${response.status}`);
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

export async function nseFetch(path, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const headers = {
    "accept": "application/json,text/plain,*/*",
    "accept-language": "en-IN,en;q=0.9,hi;q=0.7",
    "referer": `${NSE_BASE}/option-chain`,
    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36"
  };

  try {
    const warmup = await fetch(NSE_BASE, {
      signal: controller.signal,
      headers: {
        "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-language": headers["accept-language"],
        "user-agent": headers["user-agent"]
      }
    });

    const rawCookie = warmup.headers.get("set-cookie");
    if (rawCookie) {
      headers.cookie = rawCookie
        .split(/,(?=[^;]+?=)/)
        .map((part) => part.split(";")[0])
        .join("; ");
    }

    const url = path.startsWith("http") ? path : `${NSE_BASE}${path}`;
    const response = await fetch(url, { signal: controller.signal, headers });

    if (!response.ok) {
      throw new Error(`NSE fetch failed ${response.status}`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      return await response.json();
    }

    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  } finally {
    clearTimeout(timeout);
  }
}

export function lastThursdayOfMonth(date = indiaNow()) {
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  while (last.getDay() !== 4) {
    last.setDate(last.getDate() - 1);
  }
  return last;
}
