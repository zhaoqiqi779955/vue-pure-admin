import { http } from "@/utils/http";

export type ComparisonIndicator = {
  code: string;
  name: string;
  category: string;
  unit: string;
  line_type: "line" | "step";
};
export type ComparisonRange = {
  preset: "all" | "1y" | "3y" | "5y" | "custom";
  start_date?: string | null;
  end_date?: string | null;
};
export type ComparisonDefinition = {
  name: string;
  series_codes: string[];
  range: ComparisonRange;
};
export type ComparisonPanel = ComparisonDefinition & {
  id: number;
  version: number;
};
export type ComparisonObservation = {
  date: string;
  value: number | null;
  status: "value" | "closed" | "missing";
};
export type ComparisonSeries = {
  code: string;
  observations: ComparisonObservation[];
};
export type ComparisonResult = {
  start_date: string | null;
  end_date: string | null;
  series: ComparisonSeries[];
};
const base = "/api/dashboard/comparison";
export const getComparisonIndicators = () =>
  http.request<{ items: ComparisonIndicator[] }>("get", `${base}/indicators`);
export const getComparisonPanels = () =>
  http.request<{ items: ComparisonPanel[] }>("get", `${base}/panels`);
export const getComparisonSeries = (
  codes: string[],
  dates: { start_date?: string; end_date?: string }
) => {
  const params = new URLSearchParams();
  codes.forEach(code => params.append("code", code));
  Object.entries(dates).forEach(([key, value]) => params.set(key, value));
  return http.request<ComparisonResult>("get", `${base}/series?${params}`);
};
export const createComparisonPanel = (data: ComparisonDefinition) =>
  http.request<ComparisonPanel>("post", `${base}/panels`, { data });
export const updateComparisonPanel = (
  id: number,
  data: ComparisonDefinition & { version: number }
) => http.request<ComparisonPanel>("put", `${base}/panels/${id}`, { data });
