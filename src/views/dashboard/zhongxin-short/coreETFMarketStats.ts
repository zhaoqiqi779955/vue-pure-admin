import type {
  CoreETFMarketIndexCode,
  CoreETFMarketStatsResult
} from "@/api/dashboard";

export const coreETFMarketIndices: {
  code: CoreETFMarketIndexCode;
  name: string;
}[] = [
  { code: "000016", name: "上证50" },
  { code: "000300", name: "沪深300" },
  { code: "000905", name: "中证500" },
  { code: "HSTECH", name: "恒生科技" }
];

export function buildCoreETFMarketStatsView(result: CoreETFMarketStatsResult) {
  const items = (result?.items ?? [])
    .filter(item =>
      coreETFMarketIndices.every(({ code }) => {
        const group = item.value?.indices?.[code];
        return (
          group?.index_code === code &&
          group.trade_date === item.date &&
          Number.isFinite(group.total_share_yi) &&
          group.total_share_yi > 0 &&
          Number.isFinite(group.total_turnover_yi) &&
          group.total_turnover_yi >= 0 &&
          Number.isInteger(group.etf_count) &&
          group.etf_count > 0 &&
          group.members?.length === group.etf_count
        );
      })
    )
    .sort((left, right) => left.date.localeCompare(right.date));
  const dates = result?.expected_trade_dates ?? [];
  const byDate = new Map(items.map(item => [item.date, item]));
  const toSeries = (field: "total_share_yi" | "total_turnover_yi") =>
    coreETFMarketIndices.map(({ code, name }) => ({
      name,
      data: dates.map(
        date => byDate.get(date)?.value.indices[code][field] ?? null
      )
    }));

  return {
    latest: items.at(-1),
    dates,
    shareSeries: toSeries("total_share_yi"),
    turnoverSeries: toSeries("total_turnover_yi")
  };
}
