<script setup lang="ts">
import dayjs from "dayjs";
import { useDark, useECharts } from "@pureadmin/utils";
import { useResizeObserver } from "@vueuse/core";
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { HongKongMarketItem } from "@/api/dashboard";

type IndexCode = "hsiii" | "hstech";
type AxisPointerEvent = {
  axesInfo?: Array<{ axisDim: string; value: number }>;
};

const props = defineProps<{ items: HongKongMarketItem[] }>();
const date = defineModel<string>("date", { required: true });
const launchDate = "2020-07-27";
const { t, locale } = useI18n();
const { isDark } = useDark();
const chartRef = ref<HTMLDivElement>();
const { getInstance } = useECharts(chartRef);
const dates = computed(() => new Set(props.items.map(item => item.date)));
let pointerDate = "";

function indexPoints(code: IndexCode, period?: "backtest" | "live") {
  return props.items
    .filter(item => {
      if (!item.hk_market_open) return false;
      if (period === "backtest") return item.date <= launchDate;
      if (period === "live") return item.date >= launchDate;
      return true;
    })
    .map(item => [dayjs(item.date).valueOf(), item[code]]);
}

function selectPointerDate(event: AxisPointerEvent) {
  const value = event.axesInfo?.find(axis => axis.axisDim === "x")?.value;
  if (value === undefined) return;
  const day = dayjs(value).format("YYYY-MM-DD");
  if (dates.value.has(day)) {
    pointerDate = day;
    date.value = day;
  }
}

function showSelectedDate() {
  if (!dates.value.has(date.value) || date.value === pointerDate) return;
  const chart = getInstance();
  if (!chart) return;
  const timestamp = dayjs(date.value).valueOf();
  const centerY = chart.getHeight() / 2;
  let x = chart.convertToPixel({ xAxisIndex: 0 }, timestamp);
  if (!chart.containPixel({ gridIndex: 0 }, [x, centerY])) {
    chart.dispatchAction({ type: "dataZoom", start: 0, end: 100 });
    x = chart.convertToPixel({ xAxisIndex: 0 }, timestamp);
  }
  pointerDate = date.value;
  chart.dispatchAction(
    {
      type: "updateAxisPointer",
      x,
      y: centerY,
      axesInfo: [{ axisDim: "x", axisIndex: 0, value: timestamp }]
    },
    { silent: true }
  );
}

function stepDate(event: KeyboardEvent) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  const day = dayjs(date.value)
    .add(event.key === "ArrowLeft" ? -1 : 1, "day")
    .format("YYYY-MM-DD");
  if (dates.value.has(day)) date.value = day;
}

function renderChart() {
  const chart = getInstance();
  if (!chart || !chartRef.value) return;
  const styles = getComputedStyle(chartRef.value);
  const muted = styles.getPropertyValue("--market-muted").trim();
  const border = styles.getPropertyValue("--market-border").trim();
  const internetColor = styles.getPropertyValue("--market-hsiii").trim();
  const techColor = styles.getPropertyValue("--market-hstech").trim();
  const rateColor = styles.getPropertyValue("--market-rate").trim();
  const names = {
    hsiii: t("hongKongMarket.series.hsiii"),
    hstech: t("hongKongMarket.series.hstech"),
    usd_rate: t("hongKongMarket.series.usd_rate")
  };
  const line = {
    type: "line" as const,
    showSymbol: props.items.length === 1,
    connectNulls: false,
    smooth: false
  };
  const start = props.items[0]?.date;
  const end = props.items.at(-1)?.date;
  const hasEarlyHistory = start < "2019-01-01";
  const narrow = chart.getWidth() < 560;

  chart.setOption(
    {
      animation: false,
      legend: {
        type: "scroll",
        left: 12,
        right: 12,
        top: 6,
        textStyle: { color: muted },
        data: Object.values(names),
        formatter: (name: string) => {
          if (!narrow) return name;
          const code = Object.entries(names).find(
            ([, label]) => label === name
          )?.[0];
          return code ? t(`hongKongMarket.shortSeries.${code}`) : name;
        }
      },
      tooltip: { trigger: "axis", showContent: false },
      grid: {
        top: 37,
        right: narrow ? 38 : 50,
        bottom: 32,
        left: narrow ? 48 : 62
      },
      xAxis: {
        type: "time",
        min: dayjs(start).valueOf(),
        max: dayjs(end).valueOf(),
        axisPointer: {
          snap: true,
          label: { show: false },
          lineStyle: { color: muted, type: "dashed" }
        },
        axisLabel: { hideOverlap: true, color: muted },
        axisTick: { show: false },
        axisLine: { show: false },
        splitLine: { show: true, lineStyle: { color: border } }
      },
      yAxis: [
        {
          type: "value",
          min: 0,
          axisLabel: {
            color: internetColor,
            formatter: (value: number) => value.toLocaleString(locale.value)
          },
          splitLine: { lineStyle: { color: border } }
        },
        {
          type: "value",
          min: 0,
          axisLabel: { color: rateColor, formatter: "{value}%" },
          splitLine: { show: false }
        }
      ],
      dataZoom: [
        { type: "inside", zoomOnMouseWheel: "ctrl", filterMode: "none" }
      ],
      series: [
        {
          ...line,
          name: names.hsiii,
          color: internetColor,
          lineStyle: { width: 1.6 },
          data: indexPoints("hsiii"),
          markArea: hasEarlyHistory
            ? {
                silent: true,
                itemStyle: {
                  color: styles.getPropertyValue("--market-bg").trim(),
                  opacity: 0.65
                },
                data: [
                  [
                    { xAxis: dayjs(start).valueOf() },
                    {
                      xAxis: dayjs(
                        end < "2019-01-01" ? end : "2019-01-01"
                      ).valueOf()
                    }
                  ]
                ]
              }
            : undefined
        },
        {
          ...line,
          name: names.hstech,
          color: techColor,
          data: indexPoints("hstech", "backtest"),
          lineStyle: { width: 1.6, type: "dashed" }
        },
        {
          ...line,
          name: names.hstech,
          color: techColor,
          lineStyle: { width: 1.6 },
          data: indexPoints("hstech", "live")
        },
        {
          ...line,
          name: names.usd_rate,
          color: rateColor,
          yAxisIndex: 1,
          step: "end",
          data: props.items.map(item => [
            dayjs(item.date).valueOf(),
            item.usd_rate
          ])
        },
        {
          ...line,
          // 自然日锚点用于十字线定位，港股休市日不生成收盘价。
          name: "calendar",
          yAxisIndex: 1,
          silent: true,
          showSymbol: false,
          lineStyle: { opacity: 0 },
          itemStyle: { opacity: 0 },
          data: props.items.map(item => [dayjs(item.date).valueOf(), 0])
        }
      ]
    },
    { notMerge: true }
  );

  pointerDate = "";
  showSelectedDate();
}

onMounted(() => {
  getInstance()?.on("updateAxisPointer", selectPointerDate);
  renderChart();
});
watch(() => [props.items, locale.value, isDark.value], renderChart, {
  flush: "post"
});
watch(date, showSelectedDate, { flush: "post" });
useResizeObserver(chartRef, () => {
  const chart = getInstance();
  if (!chart) return;
  const wasNarrow = chart.getWidth() < 560;
  chart.resize();
  const isNarrow = chart.getWidth() < 560;
  if (wasNarrow !== isNarrow) renderChart();
});
</script>

<template>
  <div
    ref="chartRef"
    class="hong-kong-market-chart"
    role="img"
    tabindex="0"
    :aria-label="t('hongKongMarket.heading')"
    @keydown="stepDate"
  />
</template>

<style scoped>
.hong-kong-market-chart {
  width: 100%;
  height: clamp(16rem, 46vw, 28rem);
}
</style>
