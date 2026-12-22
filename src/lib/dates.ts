import { store } from "./config";

// Cloudflare's clock is always UTC, so an 8:30 p.m. order would read 2:30 a.m. the next day. Every date
// people see, and every date the sales export filters by, goes through here to be in the shop's time zone.
const timeZone = store.timeZone;

/** "Dec 20, 2026" */
export const formatDay = (d: Date) => d.toLocaleDateString("en-US", { timeZone, dateStyle: "medium" });

/** "Dec 20, 2026, 8:30 PM" */
export const formatDayTime = (d: Date) => d.toLocaleString("en-US", { timeZone, dateStyle: "medium", timeStyle: "short" });

function shopClock(d: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(d);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

/** The shop's calendar date at a moment in time: "2026-12-20". */
export function shopDate(d: Date) {
  const c = shopClock(d);
  return `${c.year}-${c.month}-${c.day}`;
}

/** The moment a calendar date ("2026-12-20") begins in the shop's time zone. */
export function dayStart(date: string): Date {
  const midnightUtc = Date.parse(`${date}T00:00:00Z`);
  // How far ahead of UTC the shop's clock is at a moment (negative in Texas).
  const ahead = (t: number) => {
    const c = shopClock(new Date(t));
    return Date.UTC(+c.year, +c.month - 1, +c.day, +c.hour, +c.minute, +c.second) - t;
  };
  // The second pass settles the days when the clocks change.
  const guess = midnightUtc - ahead(midnightUtc);
  return new Date(midnightUtc - ahead(guess));
}

/** The calendar date `days` after another one. */
export function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
