import assert from "node:assert/strict";
import test from "node:test";
import type { Hs300SpreadPercentile, Hs300SpreadResult } from "@/api/dashboard";
import {
  buildHs300View,
  finiteChartValue,
  latestRequestGate,
  percentileText
} from "../src/views/dashboard/zhongxin-short/hs300Spread.ts";

function result(): Hs300SpreadResult {
  const point = {
    date: "2026-09-01",
    value: "6.3333",
    source: "test",
    quality: "fresh" as const,
    collected_at: "2026-09-01T20:00:00+08:00",
    source_url: null,
    published_at: null,
    components: { index_level: "4000" },
    metadata: {}
  };
  return {
    start_date: "2026-09-01",
    end_date: "2026-09-02",
    expected_trade_dates: ["2026-09-01", "2026-09-02"],
    series: {
      code: "test",
      name: "test",
      category: "valuation",
      unit: "pp",
      methodology: "v1",
      observations: [point]
    },
    summary: {
      as_of: point.date,
      latest: point,
      percentiles: {} as Hs300SpreadResult["summary"]["percentiles"]
    }
  };
}

test("aligns the spread and index with explicit null gaps", () => {
  const view = buildHs300View(result());
  assert.deepEqual(view.spread, [6.3333, null]);
  assert.deepEqual(view.index, [4000, null]);
  assert.equal(view.latest?.date, "2026-09-01");
  assert.deepEqual(buildHs300View().spread, []);
  assert.equal(buildHs300View().latest, null);
});

test("aligns rolling bands and preserves gaps and insufficient history", () => {
  const response = result();
  const [point] = response.series.observations;
  response.end_date = "2026-09-04";
  response.expected_trade_dates.push("2026-09-03", "2026-09-04");
  response.series.observations = [
    { ...point, rolling_band: null },
    {
      ...point,
      date: "2026-09-03",
      rolling_band: { mean: "5.1234", upper: "7.1234", lower: "3.1234" }
    },
    { ...point, date: "2026-09-04" }
  ];

  const view = buildHs300View(response);
  assert.deepEqual(view.mean, [null, null, 5.1234, null]);
  assert.deepEqual(view.upper, [null, null, 7.1234, null]);
  assert.deepEqual(view.lower, [null, null, 3.1234, null]);
  assert.deepEqual(view.spread, [6.3333, null, 6.3333, 6.3333]);
});

test("does not turn missing or malformed values into zeros", () => {
  for (const value of [undefined, null, "", true, Infinity, "NaN"])
    assert.equal(finiteChartValue(value), null);
  assert.equal(finiteChartValue("0"), 0);
  assert.equal(finiteChartValue("-1.25"), -1.25);
});

test("unavailable ranks remain distinct from a valid zero rank", () => {
  const rank: Hs300SpreadPercentile = {
    window_start: null,
    window_end: null,
    sample_start: null,
    sample_end: null,
    sample_count: 20,
    expected_count: 1200,
    coverage_percent: "1.6667",
    status: "insufficient_history",
    rank_percent: null
  };
  assert.equal(percentileText(rank), "历史样本不足");
  assert.equal(
    percentileText({ ...rank, status: "available", rank_percent: "0.0000" }),
    "0.00%"
  );
  assert.equal(percentileText({ ...rank, status: "no_data" }), "--");
});

test("older requests and unmounted panels cannot overwrite current selection", () => {
  const gate = latestRequestGate();
  const first = gate.next();
  const second = gate.next();
  assert.equal(gate.accepts(first), false);
  assert.equal(gate.accepts(second), true);
  gate.next();
  assert.equal(gate.accepts(second), false);
});
