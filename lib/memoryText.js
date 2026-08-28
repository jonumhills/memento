// Lightweight, no-API "AI" — deterministic templates keyed by time of day,
// good enough for a live demo and never fails / never costs latency.
const TITLES_BY_PART_OF_DAY = {
  morning: ["A Morning of Fresh Starts", "Early Momentum", "Coffee, Code & Connection"],
  afternoon: ["A Day of Building & Connecting", "Deep in the Flow", "Ideas in Motion"],
  evening: ["An Evening to Remember", "Golden Hour Gathering", "Wrapping Up in Good Company"],
  night: ["A Night Worth Remembering", "After Hours, Still Building"],
};

function partOfDay(date) {
  const h = date.getHours();
  if (h < 11) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
}

export function generateTitle(date = new Date()) {
  const pool = TITLES_BY_PART_OF_DAY[partOfDay(date)];
  return pool[Math.floor(Math.random() * pool.length)];
}

export function generateDescription(eventName) {
  return `A moment captured at ${eventName}.`;
}

export function formatDate(date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
