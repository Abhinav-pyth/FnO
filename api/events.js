import { indiaNow, isoDate, lastThursdayOfMonth, nseDate, nseFetch, round, sendJson } from "./_utils.js";

function normalizeCorporateActions(data) {
  const rows = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
  return rows.slice(0, 12).map((row) => ({
    symbol: row.symbol || row.company || row.comp || "NSE",
    title: row.subject || row.purpose || row.desc || "Corporate action",
    date: row.exDate || row.recDate || row.bcStartDate || row.date || "",
    type: "Corporate action",
    impact: "Check gap and liquidity risk before option entry"
  }));
}

function normalizeBoardMeetings(data) {
  const rows = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
  return rows.slice(0, 10).map((row) => ({
    symbol: row.symbol || row.company || "NSE",
    title: row.purpose || row.subject || "Board meeting",
    date: row.meetingDate || row.date || "",
    type: "Board meeting",
    impact: "Results or corporate decisions can lift IV"
  }));
}

function derivedEvents(today) {
  const lastThursday = lastThursdayOfMonth(today);
  const weekday = today.getDay();
  const events = [
    {
      symbol: "RBI/INR",
      title: "Scan RBI press releases and USDINR before the open",
      date: isoDate(today),
      type: "Macro",
      impact: "Rates, liquidity, and rupee moves can affect banks and index options"
    },
    {
      symbol: "Risk",
      title: "Avoid fresh buys in the first 5-10 minutes if spreads are wide",
      date: isoDate(today),
      type: "Execution",
      impact: "Small targets need tight spreads and quick exits"
    }
  ];

  if (weekday === 4) {
    events.unshift({
      symbol: "NIFTY",
      title: "Thursday expiry check",
      date: isoDate(today),
      type: "Expiry",
      impact: "Premium decay is faster; keep targets smaller and stops strict"
    });
  }

  if (today.toDateString() === lastThursday.toDateString()) {
    events.unshift({
      symbol: "F&O",
      title: "Monthly F&O expiry",
      date: isoDate(today),
      type: "Expiry",
      impact: "Expect rollover flows, gamma spikes, and false breakouts"
    });
  }

  return events;
}

export default async function handler(req, res) {
  const today = indiaNow();
  const date = nseDate(today);
  const warnings = [];

  const [actionsResult, meetingsResult] = await Promise.allSettled([
    nseFetch(`/api/corporates-corporateActions?index=equities&from_date=${date}&to_date=${date}`),
    nseFetch(`/api/corporate-board-meetings?index=equities&from_date=${date}&to_date=${date}`)
  ]);

  let actions = [];
  if (actionsResult.status === "fulfilled") {
    actions = normalizeCorporateActions(actionsResult.value);
  } else {
    warnings.push("NSE corporate action endpoint unavailable.");
  }

  let meetings = [];
  if (meetingsResult.status === "fulfilled") {
    meetings = normalizeBoardMeetings(meetingsResult.value);
  } else {
    warnings.push("NSE board meeting endpoint unavailable.");
  }

  const derived = derivedEvents(today);
  const eventCount = actions.length + meetings.length + derived.length;

  sendJson(res, 200, {
    updatedAt: new Date().toISOString(),
    date: isoDate(today),
    source: actions.length || meetings.length ? "nse-plus-derived" : "derived",
    warnings,
    heat: round(Math.min(100, 35 + eventCount * 5), 0),
    items: [...derived, ...actions, ...meetings].slice(0, 18)
  });
}
