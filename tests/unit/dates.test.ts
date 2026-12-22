import assert from "node:assert/strict";
import test from "node:test";
import { addDays, dayStart, formatDay, formatDayTime, shopDate } from "@/lib/dates";

const evening = new Date("2026-12-21T02:30:00Z"); // 8:30 p.m. on December 20 in Texas

test("an evening order shows the day it was in Texas, not in London", () => {
  assert.equal(formatDay(evening), "Dec 20, 2026");
  assert.match(formatDayTime(evening), /^Dec 20, 2026, 8:30\sPM$/);
  assert.equal(shopDate(evening), "2026-12-20");
  assert.equal(shopDate(new Date("2026-07-05T04:59:59Z")), "2026-07-04"); // summer time
});

test("a day starts at midnight in Texas, also when the clocks change", () => {
  const starts = { "2026-01-01": "2026-01-01T06:00", "2026-07-01": "2026-07-01T05:00", "2026-03-08": "2026-03-08T06:00", "2026-03-09": "2026-03-09T05:00", "2026-11-01": "2026-11-01T05:00", "2026-11-02": "2026-11-02T06:00" };
  for (const [day, utc] of Object.entries(starts)) {
    assert.equal(dayStart(day).toISOString().slice(0, 16), utc, day);
    assert.equal(shopDate(dayStart(day)), day);
    assert.equal(shopDate(new Date(dayStart(day).getTime() - 1)), addDays(day, -1));
  }
});

test("adding days crosses months, years and leap days", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});
