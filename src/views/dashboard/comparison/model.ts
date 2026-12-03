import type {
  ComparisonIndicator,
  ComparisonObservation,
  ComparisonRange
} from "@/api/comparison";

export function shanghaiToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const value = (key: string) => parts.find(part => part.type === key)!.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function rangeDates(range: ComparisonRange, today = shanghaiToday()) {
  if (range.preset === "all") return {};
  if (range.preset === "custom") {
    return { start_date: range.start_date!, end_date: range.end_date! };
  }
  const [year, month, day] = today.split("-").map(Number);
  const startYear = year - Number(range.preset[0]);
  const lastDay = new Date(Date.UTC(startYear, month, 0)).getUTCDate();
  const start = `${startYear}-${String(month).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
  return { start_date: start, end_date: today };
}

export function unitGroups(codes: string[], indicators: ComparisonIndicator[]) {
  return [
    ...new Set(
      codes
        .map(code => indicators.find(item => item.code === code)?.unit)
        .filter(Boolean)
    )
  ];
}

// 休市不产生价格点，缺值明确保留 null 以断线。
export function chartPoints(observations: ComparisonObservation[]) {
  return observations
    .filter(point => point.status !== "closed")
    .map(point => [point.date, point.status === "value" ? point.value : null]);
}
