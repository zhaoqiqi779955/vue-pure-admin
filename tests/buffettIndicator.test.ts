import assert from "node:assert/strict";
import test from "node:test";
import type { AShareBuffettIndicatorDataItem } from "@/api/dashboard";
import {
  getLatestBuffettIndicatorItem,
  loadLatestBuffettIndicator,
  toBuffettTrendPoints
} from "../src/views/dashboard/zhongxin-short/buffettIndicator.ts";

function item(date: string, percent: number): AShareBuffettIndicatorDataItem {
  return {
    date,
    source: "tencent+nbs",
    quality: "fresh",
    collected_at: `${date}T17:00:00+08:00`,
    buffett_indicator_percent: percent,
    total_market_cap_yi: 1141982.4,
    market_caps_yi: {
      shanghai: 500000,
      shenzhen: 600000,
      beijing: 41982.4
    },
    market_date: date,
    gdp_ttm_yi: 1437047,
    gdp_period: "TTM ending 2026-Q2",
    gdp_published_at: "2026-07-16",
    gdp_components: {
      current_ytd_yi: 695704,
      previous_same_period_yi: 660536,
      previous_full_year_yi: 1401879
    },
    calculation_version: "a_share_total_mcap_ttm_nominal_gdp_v1",
    sources: {
      market_cap: { provider: "tencent", url: "https://qt.gtimg.cn/q" },
      gdp: { provider: "nbs", url: "https://www.stats.gov.cn/" }
    }
  };
}

test("selects the latest persisted item regardless of API ordering", () => {
  assert.equal(
    getLatestBuffettIndicatorItem([
      item("2026-09-18", 79.4),
      item("2026-09-16", 78.9)
    ])?.date,
    "2026-09-18"
  );
});

test("sorts persisted points and does not synthesize a missing date", () => {
  const points = toBuffettTrendPoints([
    item("2026-09-18", 79.4),
    item("2026-09-16", 78.9)
  ]);

  assert.deepEqual(
    points.map(point => [point.date, point.percent]),
    [
      ["2026-09-16", 78.9],
      ["2026-09-18", 79.4]
    ]
  );
  assert.equal(
    points.some(point => point.date === "2026-09-17"),
    false
  );
});

test("contains a Buffett fetch failure in its own load result", async () => {
  const result = await loadLatestBuffettIndicator(async () => {
    throw new Error("source unavailable");
  });

  assert.equal(result.item, undefined);
  assert.match(result.errorMessage, /巴菲特指标加载失败/);
});
