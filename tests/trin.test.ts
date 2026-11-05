import assert from "node:assert/strict";
import test from "node:test";
import type { TrinDataItem } from "@/api/dashboard";
import {
  buildTrinView,
  getShanghaiDate,
  isTrinUpdateRangeAllowed
} from "../src/views/dashboard/zhongxin-short/trin.ts";

function item(date: string, trin: number | null = 0.666667): TrinDataItem {
  return {
    date,
    source: "test",
    quality: "fresh",
    collected_at: `${date}T16:30:00+08:00`,
    trin,
    advancing_count: 2000,
    declining_count: 1000,
    advancing_volume_shares: 300000,
    declining_volume_shares: 100000,
    flat_count: 20,
    suspended_count: 10,
    universe_count: 3030,
    market_date: date,
    calculation_version: "test",
    undefined_reason: trin === null ? "zero_declining_count" : null,
    sources: {}
  };
}

test("keeps the latest undefined snapshot, original inputs and missing date gaps", () => {
  const latest = item("2026-10-23", null);
  latest.declining_count = 0;
  const view = buildTrinView({
    start_date: "2026-10-19",
    end_date: "2026-10-23",
    expected_trade_dates: [
      "2026-10-19",
      "2026-10-20",
      "2026-10-21",
      "2026-10-22",
      "2026-10-23"
    ],
    items: [latest, item("2026-10-19", 0), item("2026-10-21")]
  });
  assert.equal(view.latest, latest);
  assert.equal(view.latest.advancing_volume_shares, 300000);
  assert.equal(view.latest.undefined_reason, "zero_declining_count");
  assert.deepEqual(view.dates, [
    "2026-10-19",
    "2026-10-20",
    "2026-10-21",
    "2026-10-22",
    "2026-10-23"
  ]);
  assert.deepEqual(view.series[0].data, [0, null, 0.666667, null, null]);
});

test("empty responses and cleared request state do not retain data or invent zero", () => {
  const view = buildTrinView({
    start_date: "2026-10-28",
    end_date: "2026-10-28",
    expected_trade_dates: ["2026-10-28"],
    items: []
  });
  assert.equal(view.latest, undefined);
  assert.deepEqual(view.series[0].data, [null]);
  const cleared = buildTrinView(undefined);
  assert.equal(cleared.latest, undefined);
  assert.deepEqual(cleared.dates, []);
  assert.deepEqual(cleared.series[0].data, []);
});

test("non-finite values remain chart gaps", () => {
  const view = buildTrinView({
    start_date: "2026-10-28",
    end_date: "2026-10-28",
    expected_trade_dates: ["2026-10-28"],
    items: [item("2026-10-28", Infinity)]
  });
  assert.deepEqual(view.series[0].data, [null]);
});

test("uses exchange trading dates without inventing weekend gaps", () => {
  const view = buildTrinView({
    start_date: "2026-10-23",
    end_date: "2026-10-27",
    expected_trade_dates: ["2026-10-23", "2026-10-26", "2026-10-27"],
    items: [item("2026-10-23"), item("2026-10-27")]
  });
  assert.deepEqual(view.dates, ["2026-10-23", "2026-10-26", "2026-10-27"]);
  assert.deepEqual(view.series[0].data, [0.666667, null, 0.666667]);
});

test("manual updates allow historical ranges within 366 days and Shanghai today", () => {
  const before = new Date("2026-10-27T15:59:59Z");
  const after = new Date("2026-10-27T16:00:00Z");
  assert.equal(getShanghaiDate(before), "2026-10-27");
  assert.equal(getShanghaiDate(after), "2026-10-28");
  assert.equal(
    isTrinUpdateRangeAllowed(["2026-10-28", "2026-10-28"], after),
    true
  );
  for (const range of [
    [],
    ["2026-10-28"],
    ["2026-10-28", "2026-10-27"],
    ["2026-02-30", "2026-10-28"],
    ["2025-10-27", "2026-10-28"],
    ["2026-10-28", "2026-10-29"]
  ]) {
    assert.equal(isTrinUpdateRangeAllowed(range, after), false);
  }
  assert.equal(
    isTrinUpdateRangeAllowed(["2026-10-27", "2026-10-27"], after),
    true
  );
  assert.equal(
    isTrinUpdateRangeAllowed(["2026-09-28", "2026-10-28"], after),
    true
  );
  assert.equal(
    isTrinUpdateRangeAllowed(["2025-10-28", "2026-10-28"], after),
    true
  );
});
