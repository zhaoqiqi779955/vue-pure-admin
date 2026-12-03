import type {
  CoreETFMarketIndexCode,
  CoreETFMarketStatsItem,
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

export const coreETFShareIndices: typeof coreETFMarketIndices = [
  { code: "000016", name: "上证50" },
  { code: "000300", name: "沪深300" },
  { code: "000905", name: "中证500" },
  { code: "000852", name: "中证1000" },
  { code: "000688", name: "科创50" },
  { code: "399006", name: "创业板指" }
];

export function buildCoreETFMarketStatsView(result: CoreETFMarketStatsResult) {
  const hasCompleteShares = (
    item: CoreETFMarketStatsItem,
    indices: typeof coreETFMarketIndices
  ) =>
    indices.every(({ code }) => {
      const group = item.value?.indices?.[code];
      return (
        group?.index_code === code &&
        group.trade_date === item.date &&
        Number.isFinite(group.total_share_yi) &&
        group.total_share_yi > 0 &&
        Number.isInteger(group.etf_count) &&
        group.etf_count > 0 &&
        group.members?.length === group.etf_count
      );
    });
  const allItems = [...(result?.items ?? [])].sort((left, right) =>
    left.date.localeCompare(right.date)
  );
  const items = allItems.filter(
    item =>
      hasCompleteShares(item, coreETFMarketIndices) &&
      coreETFMarketIndices.every(({ code }) => {
        const group = item.value.indices[code];
        return (
          Number.isFinite(group.total_turnover_yi) &&
          group.total_turnover_yi >= 0
        );
      })
  );
  const shareItems = allItems.filter(item =>
    hasCompleteShares(item, coreETFShareIndices)
  );
  const dates = result?.expected_trade_dates ?? [];
  const toSeries = (
    field: "total_share_yi" | "total_turnover_yi",
    indices: typeof coreETFMarketIndices,
    completeItems: CoreETFMarketStatsItem[]
  ) => {
    const byDate = new Map(completeItems.map(item => [item.date, item]));
    return indices.map(({ code, name }) => ({
      name,
      data: dates.map(
        date => byDate.get(date)?.value.indices[code][field] ?? null
      )
    }));
  };

  return {
    latest: items.at(-1),
    hasShareData: shareItems.length > 0,
    dates,
    shareSeries: toSeries("total_share_yi", coreETFShareIndices, shareItems),
    turnoverSeries: toSeries("total_turnover_yi", coreETFMarketIndices, items)
  };
}
