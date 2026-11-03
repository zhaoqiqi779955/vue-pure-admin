import { http } from "@/utils/http";

export type StockInfoItem = {
  id: number;
  name: string;
  ticker: string | null;
  currency: "CNY" | "HKD";
  current_price: number | null;
  valuation_low: number;
  valuation_high: number;
  valuation_floor: number | null;
  valuation_date: string;
  major_events: string;
  highlights: string;
  risks: string;
  created_at: string;
  updated_at: string;
};

export type SaveStockInfoRequest = Omit<
  StockInfoItem,
  "id" | "created_at" | "updated_at"
>;

type ListStockInfoResult = {
  items: StockInfoItem[];
};

export function getStockInfoList(name?: string) {
  return http.request<ListStockInfoResult>("get", "/api/dashboard/stocks", {
    params: name ? { name } : undefined
  });
}

export function createStockInfo(data: SaveStockInfoRequest) {
  return http.request<StockInfoItem>("post", "/api/dashboard/stocks", {
    data
  });
}

export function updateStockInfo(id: number, data: SaveStockInfoRequest) {
  return http.request<StockInfoItem>("put", `/api/dashboard/stocks/${id}`, {
    data
  });
}

export function deleteStockInfo(id: number) {
  return http.request<void>("delete", `/api/dashboard/stocks/${id}`);
}
