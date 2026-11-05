import type { TrinDataResult } from "@/api/dashboard";

export function buildTrinView(result: TrinDataResult | undefined) {
  const items = [...(result?.items ?? [])].sort((left, right) =>
    left.date.localeCompare(right.date)
  );
  const byDate = new Map(items.map(item => [item.date, item]));
  const dates = [
    ...new Set([
      ...(result?.expected_trade_dates ?? []),
      ...items.map(item => item.date)
    ])
  ].sort();

  return {
    latest: items.at(-1),
    dates,
    series: [
      {
        name: "TRIN",
        data: dates.map(date => {
          const value = byDate.get(date)?.trin;
          return typeof value === "number" && Number.isFinite(value)
            ? value
            : null;
        })
      }
    ]
  };
}

export function getShanghaiDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map(type => parts.find(part => part.type === type)?.value)
    .join("-");
}

export function isTrinUpdateRangeAllowed(range: string[], now = new Date()) {
  const today = getShanghaiDate(now);
  if (
    range.length !== 2 ||
    range.some(
      date =>
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date
    )
  ) {
    return false;
  }
  return (
    range[0] <= range[1] &&
    range[1] <= today &&
    Date.parse(range[1]) - Date.parse(range[0]) <= 365 * 86400000
  );
}
