const state = {
  market: null,
  news: null,
  events: null,
  loading: false
};

const clientFallback = {
  market: {
    updatedAt: new Date().toISOString(),
    source: "fallback",
    warnings: ["Local offline fallback active. Verify live data before trading."],
    selected: { symbol: "NIFTY", label: "Nifty 50", lotSize: 65 },
    marketStatus: { label: "Offline preview", time: new Date().toISOString(), source: "Local fallback" },
    indices: [
      { name: "NIFTY 50", last: 23997.55, change: -180.1, percent: -0.74 },
      { name: "NIFTY BANK", last: 54100.4, change: -310.8, percent: -0.57 },
      { name: "NIFTY FINANCIAL SERVICES", last: 25840.2, change: -92.5, percent: -0.36 },
      { name: "NIFTY MID SELECT", last: 12460.7, change: -80.2, percent: -0.64 },
      { name: "INDIA VIX", last: 12.85, change: 0.35, percent: 2.8 }
    ],
    sentiment: {
      tone: "Bearish",
      score: -0.84,
      bias: "Prefer PE bounces",
      reason: "Offline fallback signal"
    },
    optionChain: {
      pcr: 1.02,
      underlying: 23997.55,
      options: [
        { type: "PE", strike: 24000, ltp: 82.4, change: 4.1, iv: 13.1, oi: 182000, changeOi: 8500, volume: 19800, expiry: "Nearest", underlying: 23997.55 },
        { type: "PE", strike: 23950, ltp: 61.2, change: 3.2, iv: 12.9, oi: 164000, changeOi: 7100, volume: 17400, expiry: "Nearest", underlying: 23997.55 },
        { type: "PE", strike: 23900, ltp: 45.5, change: 2.4, iv: 12.6, oi: 151000, changeOi: 6200, volume: 15600, expiry: "Nearest", underlying: 23997.55 },
        { type: "CE", strike: 24000, ltp: 87.8, change: -3.9, iv: 12.7, oi: 176000, changeOi: -4200, volume: 18100, expiry: "Nearest", underlying: 23997.55 },
        { type: "CE", strike: 24050, ltp: 63.1, change: -2.8, iv: 12.4, oi: 158000, changeOi: -3600, volume: 16600, expiry: "Nearest", underlying: 23997.55 },
        { type: "CE", strike: 24100, ltp: 47.3, change: -2.1, iv: 12.2, oi: 149000, changeOi: -3100, volume: 15100, expiry: "Nearest", underlying: 23997.55 }
      ]
    },
    fnoStocks: [
      { symbol: "SBIN", last: 812.6, percent: 0.64, signal: "firm" },
      { symbol: "RELIANCE", last: 1438.4, percent: 0.42, signal: "steady" },
      { symbol: "ICICIBANK", last: 1460.1, percent: 0.31, signal: "steady" },
      { symbol: "HDFCBANK", last: 1924.7, percent: -0.38, signal: "soft" },
      { symbol: "INFY", last: 1544.5, percent: -0.45, signal: "soft" },
      { symbol: "TCS", last: 3924.3, percent: -0.26, signal: "soft" }
    ]
  },
  news: {
    updatedAt: new Date().toISOString(),
    source: "fallback",
    items: [
      {
        title: "Check Gift Nifty, global cues, crude, USDINR, and India VIX before taking a morning option trade.",
        link: "https://www.nseindia.com/market-data/live-market-indices",
        source: "Fallback checklist"
      },
      {
        title: "Track RBI, SEBI, earnings, and corporate action headlines for same-day gap risk.",
        link: "https://www.nseindia.com/companies-listing/corporate-filings-application",
        source: "Fallback checklist"
      }
    ]
  },
  events: {
    updatedAt: new Date().toISOString(),
    date: new Date().toISOString().slice(0, 10),
    source: "fallback",
    heat: 55,
    items: [
      { symbol: "NIFTY", title: "Thursday expiry check", date: new Date().toISOString().slice(0, 10), type: "Expiry", impact: "Premium decay is faster; keep targets smaller and stops strict" },
      { symbol: "RBI/INR", title: "Scan RBI press releases and USDINR before the open", date: new Date().toISOString().slice(0, 10), type: "Macro", impact: "Banks and index options can react quickly" },
      { symbol: "Risk", title: "Avoid fresh buys when spreads are wide", date: new Date().toISOString().slice(0, 10), type: "Execution", impact: "Small targets need clean fills" }
    ]
  }
};

const els = {
  budget: document.querySelector("#budget"),
  risk: document.querySelector("#risk"),
  target: document.querySelector("#target"),
  stop: document.querySelector("#stop"),
  indexSelect: document.querySelector("#indexSelect"),
  riskValue: document.querySelector("#riskValue"),
  targetValue: document.querySelector("#targetValue"),
  stopValue: document.querySelector("#stopValue"),
  riskCap: document.querySelector("#riskCap"),
  marketStatus: document.querySelector("#marketStatus"),
  lastUpdated: document.querySelector("#lastUpdated"),
  biasTone: document.querySelector("#biasTone"),
  biasReason: document.querySelector("#biasReason"),
  niftyValue: document.querySelector("#niftyValue"),
  niftyMove: document.querySelector("#niftyMove"),
  bankValue: document.querySelector("#bankValue"),
  bankMove: document.querySelector("#bankMove"),
  vixValue: document.querySelector("#vixValue"),
  vixMove: document.querySelector("#vixMove"),
  pcrValue: document.querySelector("#pcrValue"),
  candidateSubhead: document.querySelector("#candidateSubhead"),
  candidateRows: document.querySelector("#candidateRows"),
  moverList: document.querySelector("#moverList"),
  newsList: document.querySelector("#newsList"),
  eventList: document.querySelector("#eventList"),
  newsSource: document.querySelector("#newsSource"),
  eventHeat: document.querySelector("#eventHeat"),
  refreshBtn: document.querySelector("#refreshBtn")
};

function formatMoney(value) {
  return `Rs. ${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
}

function formatNumber(value, digits = 2) {
  return Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits
  });
}

function signed(value) {
  const number = Number(value) || 0;
  return `${number >= 0 ? "+" : ""}${formatNumber(number)}%`;
}

function getControls() {
  const budget = Math.max(0, Number(els.budget.value) || 0);
  const riskPct = Number(els.risk.value) || 0;
  const targetPct = Number(els.target.value) || 0;
  const stopPct = Number(els.stop.value) || 0;

  return {
    budget,
    riskPct,
    targetPct,
    stopPct,
    riskCap: budget * (riskPct / 100)
  };
}

function sideForBias(tone) {
  if (tone === "Bullish") return "CE";
  if (tone === "Bearish") return "PE";
  return "BOTH";
}

function optionScore(option, market, controls) {
  const tone = market?.sentiment?.tone || "Balanced";
  const preferred = sideForBias(tone);
  const lotSize = market?.selected?.lotSize || option.lotSize || 1;
  const lotCost = option.ltp * lotSize;
  const affordability = lotCost <= controls.riskCap ? 35 : Math.max(-35, 20 - (lotCost - controls.riskCap) / 250);
  const alignment = preferred === "BOTH" || preferred === option.type ? 22 : -10;
  const distance = Math.abs((option.strike || 0) - (option.underlying || 0));
  const nearMoney = Math.max(0, 20 - distance / Math.max(25, option.underlying * 0.0025));
  const liquidity = Math.min(18, Math.log10(Math.max(10, option.volume || 0)) * 4);
  const oi = option.changeOi > 0 ? 8 : -2;
  const premiumQuality = option.ltp >= 5 && option.ltp <= controls.riskCap / lotSize ? 8 : -8;

  return affordability + alignment + nearMoney + liquidity + oi + premiumQuality;
}

function buildCandidates() {
  if (!state.market) return [];
  const controls = getControls();
  const options = state.market.optionChain?.options || [];
  const lotSize = state.market.selected?.lotSize || 1;

  return options
    .filter((option) => option.ltp > 0)
    .map((option) => {
      const lotCost = option.ltp * lotSize;
      const target = option.ltp * (1 + controls.targetPct / 100);
      const stop = Math.max(0.05, option.ltp * (1 - controls.stopPct / 100));
      const targetProfit = (target - option.ltp) * lotSize;
      const score = optionScore(option, state.market, controls);
      const fit = lotCost <= controls.riskCap;
      const signal = score > 62 ? "Best fit" : score > 46 ? "Watch" : score > 32 ? "Small size" : "Skip";

      return {
        ...option,
        symbol: state.market.selected?.symbol || "NIFTY",
        lotSize,
        lotCost,
        target,
        stop,
        targetProfit,
        score,
        fit,
        signal
      };
    })
    .filter((item) => item.lotCost <= Math.max(controls.budget, controls.riskCap) && item.signal !== "Skip")
    .sort((a, b) => b.score - a.score)
    .slice(0, 9);
}

function renderControls() {
  const controls = getControls();
  els.riskValue.textContent = `${controls.riskPct}%`;
  els.targetValue.textContent = `${controls.targetPct}%`;
  els.stopValue.textContent = `${controls.stopPct}%`;
  els.riskCap.textContent = formatMoney(controls.riskCap);
}

function renderIndices() {
  const indices = state.market?.indices || [];
  const read = (name) => indices.find((item) => item.name === name) || {};
  const nifty = read("NIFTY 50");
  const bank = read("NIFTY BANK");
  const vix = read("INDIA VIX");

  els.niftyValue.textContent = nifty.last ? formatNumber(nifty.last) : "--";
  els.niftyMove.textContent = nifty.percent === undefined ? "--" : signed(nifty.percent);
  els.niftyMove.className = Number(nifty.percent) >= 0 ? "pos" : "neg";

  els.bankValue.textContent = bank.last ? formatNumber(bank.last) : "--";
  els.bankMove.textContent = bank.percent === undefined ? "--" : signed(bank.percent);
  els.bankMove.className = Number(bank.percent) >= 0 ? "pos" : "neg";

  els.vixValue.textContent = vix.last ? formatNumber(vix.last) : "--";
  els.vixMove.textContent = vix.percent === undefined ? "--" : signed(vix.percent);
  els.vixMove.className = Number(vix.percent) <= 0 ? "pos" : "neg";

  els.pcrValue.textContent = state.market?.optionChain?.pcr ? formatNumber(state.market.optionChain.pcr, 2) : "--";
}

function renderSentiment() {
  const sentiment = state.market?.sentiment;
  if (!sentiment) return;

  els.biasTone.textContent = sentiment.tone;
  els.biasReason.textContent = sentiment.bias;
}

function renderCandidates() {
  const candidates = buildCandidates();
  const warnings = state.market?.warnings || [];
  const sourceNote = state.market?.source === "fallback" ? "Fallback sample data" : "Nearest expiry live scan";
  els.candidateSubhead.textContent = `${sourceNote}${warnings.length ? " - verify feed" : ""}`;

  if (!candidates.length) {
    els.candidateRows.innerHTML = `<tr><td colspan="9" class="empty">No option buy fits this budget and risk cap. Raise risk cap or wait for cheaper premiums.</td></tr>`;
    return;
  }

  els.candidateRows.innerHTML = candidates.map((item) => {
    const fitClass = item.fit ? "good" : "watch";
    const fitText = item.fit ? "Fits" : "High";
    return `
      <tr>
        <td><strong>${item.symbol}</strong><br><small>${item.expiry}</small></td>
        <td><span class="side ${item.type.toLowerCase()}">${item.type}</span></td>
        <td>${item.strike}</td>
        <td>${formatMoney(item.ltp)}</td>
        <td>${formatMoney(item.lotCost)}</td>
        <td>${formatMoney(item.target)}<br><small>+${formatMoney(item.targetProfit)}</small></td>
        <td>${formatMoney(item.stop)}</td>
        <td><span class="signal">${item.signal}</span></td>
        <td><span class="fit ${fitClass}">${fitText}</span></td>
      </tr>`;
  }).join("");
}

function renderMovers() {
  const movers = state.market?.fnoStocks || [];
  els.moverList.innerHTML = movers.slice(0, 7).map((item) => {
    const abs = Math.min(100, Math.max(6, Math.abs(item.percent) * 22));
    const up = Number(item.percent) >= 0;
    return `
      <div class="mover">
        <strong>${item.symbol}</strong>
        <span class="bar"><span class="${up ? "up" : "down"}" style="--w:${abs}%"></span></span>
        <strong class="${up ? "pos" : "neg"}">${signed(item.percent)}</strong>
      </div>`;
  }).join("") || `<p class="empty">F&O movers unavailable.</p>`;
}

function renderNews() {
  const items = state.news?.items || [];
  els.newsSource.textContent = state.news?.source === "fallback" ? "Fallback" : "RSS";
  els.newsList.innerHTML = items.slice(0, 6).map((item) => `
    <a class="news-item" href="${item.link}" target="_blank" rel="noreferrer">
      <strong>${item.title}</strong>
      <span>${item.source || "Market news"}</span>
    </a>
  `).join("") || `<p class="empty">News feed unavailable.</p>`;
}

function renderEvents() {
  const items = state.events?.items || [];
  els.eventHeat.textContent = `${state.events?.heat ?? "--"} heat`;
  els.eventList.innerHTML = items.slice(0, 6).map((item) => `
    <div class="event-item">
      <strong>${item.symbol} - ${item.title}</strong>
      <span>${item.type} ${item.date ? `- ${item.date}` : ""} - ${item.impact}</span>
    </div>
  `).join("") || `<p class="empty">No event feed available.</p>`;
}

function renderStatus() {
  const status = state.market?.marketStatus;
  els.marketStatus.textContent = status?.label || "Market status unavailable";
  els.lastUpdated.textContent = state.market?.updatedAt
    ? `Updated ${new Date(state.market.updatedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })} IST`
    : "--";
}

function renderAll() {
  renderControls();
  renderStatus();
  renderIndices();
  renderSentiment();
  renderCandidates();
  renderMovers();
  renderNews();
  renderEvents();
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed ${response.status}`);
  return response.json();
}

async function refreshMarket() {
  if (state.loading) return;
  state.loading = true;
  els.refreshBtn.setAttribute("disabled", "true");
  els.candidateSubhead.textContent = "Refreshing...";

  try {
    const index = els.indexSelect.value;
    const [market, news, events] = await Promise.all([
      fetchJson(`/api/market?index=${encodeURIComponent(index)}`),
      state.news ? Promise.resolve(state.news) : fetchJson("/api/news"),
      state.events ? Promise.resolve(state.events) : fetchJson("/api/events")
    ]);

    state.market = market;
    state.news = news;
    state.events = events;
  } catch (error) {
    state.market = state.market || clientFallback.market;
    state.news = state.news || clientFallback.news;
    state.events = state.events || clientFallback.events;
    els.candidateRows.innerHTML = `<tr><td colspan="9" class="empty">Could not load the scanner. Check network and refresh.</td></tr>`;
    console.error(error);
  } finally {
    state.loading = false;
    els.refreshBtn.removeAttribute("disabled");
    renderAll();
  }
}

async function initialLoad() {
  try {
    const [market, news, events] = await Promise.all([
      fetchJson(`/api/market?index=${encodeURIComponent(els.indexSelect.value)}`),
      fetchJson("/api/news"),
      fetchJson("/api/events")
    ]);
    state.market = market;
    state.news = news;
    state.events = events;
  } catch (error) {
    state.market = state.market || clientFallback.market;
    state.news = state.news || clientFallback.news;
    state.events = state.events || clientFallback.events;
    console.error(error);
  } finally {
    renderAll();
  }
}

for (const input of [els.budget, els.risk, els.target, els.stop]) {
  input.addEventListener("input", renderAll);
}

els.indexSelect.addEventListener("change", refreshMarket);
els.refreshBtn.addEventListener("click", async () => {
  state.news = null;
  state.events = null;
  await refreshMarket();
});

renderControls();
initialLoad();
