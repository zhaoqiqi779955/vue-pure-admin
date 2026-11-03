import type { AShareBuffettIndicatorDataItem } from "@/api/dashboard";

export type BuffettTrendPoint = {
  date: string;
  percent: number;
  marketDate: string;
  gdpPeriod: string;
  gdpPublishedAt: string;
  marketCapSource: string;
  gdpSource: string;
};

export type BuffettLatestLoadResult = {
  item: AShareBuffettIndicatorDataItem | undefined;
  errorMessage: string;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function getBuffettSourceText(
  source: Record<string, unknown> | undefined
) {
  if (!source) return "-";

  const url = source.source_url ?? source.url;
  const provider = source.provider ?? source.name ?? source.source;
  return String(url ?? provider ?? "-");
}

export function getLatestBuffettIndicatorItem(
  items: AShareBuffettIndicatorDataItem[]
) {
  return [...items]
    .filter(
      item => item?.date && isFiniteNumber(item.buffett_indicator_percent)
    )
    .sort((left, right) => left.date.localeCompare(right.date))
    .at(-1);
}

export async function loadLatestBuffettIndicator(
  fetchItems: () => Promise<AShareBuffettIndicatorDataItem[]>
): Promise<BuffettLatestLoadResult> {
  try {
    return {
      item: getLatestBuffettIndicatorItem(await fetchItems()),
      errorMessage: ""
    };
  } catch {
    return {
      item: undefined,
      errorMessage: "A 股巴菲特指标加载失败，请稍后重试"
    };
  }
}

/** 只保留服务端已落库且数值有效的观测点，不为缺失日期补零。 */
export function toBuffettTrendPoints(
  items: AShareBuffettIndicatorDataItem[]
): BuffettTrendPoint[] {
  return [...items]
    .filter(
      item => item?.date && isFiniteNumber(item.buffett_indicator_percent)
    )
    .sort((left, right) => left.date.localeCompare(right.date))
    .map(item => ({
      date: item.date,
      percent: item.buffett_indicator_percent,
      marketDate: item.market_date,
      gdpPeriod: item.gdp_period,
      gdpPublishedAt: item.gdp_published_at,
      marketCapSource: getBuffettSourceText(item.sources?.market_cap),
      gdpSource: getBuffettSourceText(item.sources?.gdp)
    }));
}
