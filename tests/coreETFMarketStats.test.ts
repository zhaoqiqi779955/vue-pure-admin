import assert from "node:assert/strict";
import test from "node:test";
import type {
  CoreETFMarketStatsItem,
  CoreETFMarketStatsResult
} from "@/api/dashboard";
import {
  buildCoreETFMarketStatsView,
  coreETFMarketIndices
} from "../src/views/dashboard/zhongxin-short/coreETFMarketStats.ts";

function item(date: string, share = 60, turnover = 8): CoreETFMarketStatsItem {
  return {
    date,
    source: "sse+szse+sse_yunhq",
    quality: "fresh",
    collected_at: `${date}T17:00:00+08:00`,
    value: {
      universe_version: "test",
      calculation_version: "test",
      sources: {},
      indices: Object.fromEntries(
        coreETFMarketIndices.map(({ code, name }) => [
          code,
          {
            index_code: code,
            index_name: name,
            trade_date: date,
            total_share: share * 1e8,
            total_share_yi: share,
            total_turnover: turnover * 1e8,
            total_turnover_yi: turnover,
            etf_count: 1,
            members: [
              {
                code: "510050",
                name: "测试ETF",
                exchange: "SSE",
                share: share * 1e8,
                share_stat_date: date,
                turnover: turnover * 1e8,
                trade_date: date,
                share_source: "sse",
                turnover_source: "sse_yunhq"
              }
            ]
          }
        ])
      ) as CoreETFMarketStatsItem["value"]["indices"]
    }
  };
}

function result(items: CoreETFMarketStatsItem[]): CoreETFMarketStatsResult {
  return {
    data_type: "core_etf_market_stats",
    start_date: "2026-09-16",
    end_date: "2026-09-21",
    expected_trade_dates: [
      "2026-09-16",
      "2026-09-17",
      "2026-09-18",
      "2026-09-21"
    ],
    items
  };
}

test("uses one latest complete date for all four indices", () => {
  const incomplete = item("2026-09-21");
  incomplete.value.indices.HSTECH.trade_date = "2026-09-18";
  const view = buildCoreETFMarketStatsView(
    result([item("2026-09-18"), incomplete, item("2026-09-16")])
  );
  assert.equal(view.latest?.date, "2026-09-18");
  assert.deepEqual(
    view.shareSeries.map(series => series.data.at(-1)),
    [null, null, null, null]
  );
});

test("aligns both metrics to expected trading days with null gaps and real zeros", () => {
  const response = result([
    item("2026-09-18", 62, 0),
    item("2026-09-16", 60, 8)
  ]);
  const view = buildCoreETFMarketStatsView(response);
  assert.deepEqual(view.dates, response.expected_trade_dates);
  assert.equal(view.dates.includes("2026-09-19"), false);
  assert.deepEqual(
    view.shareSeries.map(series => series.name),
    ["上证50", "沪深300", "中证500", "恒生科技"]
  );
  assert.equal(view.turnoverSeries.length, 4);
  for (const series of view.shareSeries) {
    assert.deepEqual(series.data, [60, null, 62, null]);
  }
  for (const series of view.turnoverSeries) {
    assert.deepEqual(series.data, [8, null, 0, null]);
  }
});

test("empty results and invalid aggregates do not become zero-valued summaries", () => {
  const invalid = item("2026-09-18");
  invalid.value.indices["000016"].total_share_yi = NaN;
  for (const response of [result([]), result([invalid])]) {
    const view = buildCoreETFMarketStatsView(response);
    assert.equal(view.latest, undefined);
    assert.deepEqual(view.turnoverSeries[0].data, [null, null, null, null]);
  }
});

test("requires HSTECH and includes its own values in both metric series", () => {
  const missing = item("2026-09-21");
  delete missing.value.indices.HSTECH;
  const complete = item("2026-09-18");
  complete.value.indices.HSTECH.total_share_yi = 42;
  complete.value.indices.HSTECH.total_turnover_yi = 6;
  const view = buildCoreETFMarketStatsView(result([missing, complete]));
  assert.equal(view.latest?.date, "2026-09-18");
  assert.deepEqual(view.shareSeries[3], {
    name: "恒生科技",
    data: [null, null, 42, null]
  });
  assert.deepEqual(view.turnoverSeries[3], {
    name: "恒生科技",
    data: [null, null, 6, null]
  });
});
