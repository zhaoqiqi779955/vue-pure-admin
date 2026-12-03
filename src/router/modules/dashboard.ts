import { $t } from "@/plugins/i18n";
import { dashboard } from "@/router/enums";
const Layout = () => import("@/layout/index.vue");

export default {
  path: "/dashboard",
  name: "Dashboard",
  component: Layout,
  redirect: "/dashboard/core-data",
  meta: {
    icon: "ri/dashboard-line",
    title: $t("menus.pureDashboard"),
    rank: dashboard
  },
  children: [
    {
      path: "/dashboard/comparison",
      name: "DashboardComparison",
      component: () => import("@/views/dashboard/comparison/index.vue"),
      meta: {
        title: $t("menus.pureComparison")
      }
    },
    {
      path: "/dashboard/core-data",
      name: "DashboardZhongxinShort",
      component: () => import("@/views/dashboard/zhongxin-short/index.vue"),
      meta: {
        title: $t("menus.pureZhongxinShort")
      }
    },
    {
      path: "/dashboard/market-indices",
      name: "DashboardMarketIndices",
      component: () => import("@/views/dashboard/market-indices/index.vue"),
      meta: {
        title: "核心指数行情"
      }
    },
    {
      path: "/dashboard/macro-liquidity",
      name: "DashboardMacroLiquidity",
      component: () => import("@/views/dashboard/macro-liquidity/index.vue"),
      meta: {
        title: $t("menus.pureMacroLiquidity")
      }
    },
    {
      path: "/dashboard/hong-kong-market",
      name: "DashboardHongKongMarket",
      component: () => import("@/views/dashboard/hong-kong-market/index.vue"),
      meta: {
        title: $t("menus.pureHongKongMarket")
      }
    },
    {
      path: "/dashboard/dividend-index",
      name: "DashboardDividendIndex",
      component: () => import("@/views/dashboard/dividend-index/index.vue"),
      meta: {
        title: $t("menus.pureDividendIndex")
      }
    },
    {
      path: "/dashboard/stock-info",
      name: "DashboardStockInfo",
      component: () => import("@/views/dashboard/stock-info/index.vue"),
      meta: {
        title: "个股信息"
      }
    }
  ]
} satisfies RouteConfigsTable;
