import type { Hs300SpreadPercentile, Hs300SpreadResult } from "@/api/dashboard";

export function finiteChartValue(value: unknown): number | null {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    typeof value === "boolean"
  )
    return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function buildHs300View(result?: Hs300SpreadResult) {
  const dates = result?.expected_trade_dates ?? [];
  const rows = new Map(
    result?.series.observations.map(item => [item.date, item])
  );
  return {
    dates,
    spread: dates.map(date => finiteChartValue(rows.get(date)?.value)),
    index: dates.map(date =>
      finiteChartValue(rows.get(date)?.components.index_level)
    ),
    mean: dates.map(date =>
      finiteChartValue(rows.get(date)?.rolling_band?.mean)
    ),
    upper: dates.map(date =>
      finiteChartValue(rows.get(date)?.rolling_band?.upper)
    ),
    lower: dates.map(date =>
      finiteChartValue(rows.get(date)?.rolling_band?.lower)
    ),
    latest: result?.summary.latest ?? null
  };
}

export function percentileText(value?: Hs300SpreadPercentile): string {
  if (!value || value.status === "no_data") return "--";
  if (value.status !== "available" || value.rank_percent === null)
    return "历史样本不足";
  const rank = finiteChartValue(value.rank_percent);
  return rank === null ? "--" : `${rank.toFixed(2)}%`;
}

/** Tokens prevent stale network responses from replacing a newer selection. */
export function latestRequestGate() {
  let current = 0;
  return { next: () => ++current, accepts: (id: number) => id === current };
}
