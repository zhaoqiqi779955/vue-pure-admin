<script setup lang="ts">
import dayjs from "dayjs";
import { useDark, useECharts } from "@pureadmin/utils";
import { useResizeObserver } from "@vueuse/core";
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { DividendLowVolDataItem } from "@/api/dashboard";

type AxisPointerEvent = {
  axesInfo?: Array<{ axisDim: string; value: number }>;
};
const props = defineProps<{ items: DividendLowVolDataItem[] }>();
const date = defineModel<string>("date", { required: true });
const { t, locale } = useI18n();
const { isDark } = useDark();
const chartRef = ref<HTMLDivElement>();
const { getInstance } = useECharts(chartRef);
useResizeObserver(chartRef, () => getInstance()?.resize());
const dates = computed(() => props.items.map(item => item.date));
let pointerDate = "";

function selectPointerDate(event: AxisPointerEvent) {
  const value = event.axesInfo?.find(axis => axis.axisDim === "x")?.value;
  if (value === undefined) return;
  const day = dayjs(value).format("YYYY-MM-DD");
  if (dates.value.includes(day)) {
    pointerDate = day;
    date.value = day;
  }
}

function showSelectedDate() {
  const chart = getInstance();
  if (!chart || date.value === pointerDate) return;
  if (!dates.value.includes(date.value)) {
    pointerDate = "";
    chart.dispatchAction({ type: "updateAxisPointer", currTrigger: "leave" });
    return;
  }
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
  const next =
    dates.value[
      dates.value.indexOf(date.value) + (event.key === "ArrowLeft" ? -1 : 1)
    ];
  if (next) date.value = next;
}

function renderChart() {
  const chart = getInstance();
  if (!chart || !chartRef.value) return;
  const styles = getComputedStyle(chartRef.value);
  const muted = styles.getPropertyValue("--market-muted").trim();
  const border = styles.getPropertyValue("--market-border").trim();
  const narrow = chart.getWidth() < 560;
  const fields = [
    "index_level",
    "dividend_yield_percent",
    "dividend_yield_dp2_percent"
  ] as const;
  const seriesNames = fields.map(field => t(`dividendIndex.series.${field}`));
  const colors = ["--market-index", "--market-dp1", "--market-dp2"].map(name =>
    styles.getPropertyValue(name).trim()
  );
  const start = dayjs(dates.value[0]).valueOf();
  const referenceYield = 4.9;

  chart.setOption(
    {
      animation: false,
      legend: {
        type: "scroll",
        data: seriesNames,
        left: 12,
        right: 12,
        top: 6,
        textStyle: { color: muted }
      },
      tooltip: { trigger: "axis", showContent: false },
      grid: {
        top: 37,
        right: narrow ? 42 : 55,
        bottom: 32,
        left: narrow ? 52 : 68
      },
      xAxis: {
        type: "time",
        min: start,
        max: dayjs(dates.value.at(-1)).valueOf(),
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
          scale: true,
          axisLabel: {
            color: colors[0],
            formatter: (value: number) => value.toLocaleString(locale.value)
          },
          splitLine: { lineStyle: { color: border } }
        },
        {
          type: "value",
          scale: true,
          axisLabel: { color: muted, formatter: "{value}%" },
          splitLine: { show: false }
        }
      ],
      dataZoom: [
        { type: "inside", zoomOnMouseWheel: "ctrl", filterMode: "none" }
      ],
      series: [
        ...fields.map((field, index) => ({
          type: "line" as const,
          name: seriesNames[index],
          color: colors[index],
          yAxisIndex: index === 0 ? 0 : 1,
          lineStyle: { width: 1.6 },
          showSymbol:
            props.items.filter(item => item[field] != null).length === 1,
          showAllSymbol: true,
          connectNulls: false,
          smooth: false,
          data: props.items.map(item => [
            dayjs(item.date).valueOf(),
            item[field] ?? null
          ])
        })),
        {
          type: "line",
          yAxisIndex: 1,
          silent: true,
          showSymbol: false,
          tooltip: { trigger: "none" },
          // Keep 4.9% within the right-axis range, even when both yields are hidden.
          data: [[start, referenceYield]],
          markLine: {
            silent: true,
            symbol: "none",
            label: {
              position: "insideEndTop",
              color: muted,
              formatter: `${referenceYield}%`
            },
            lineStyle: { color: muted, type: "dashed" },
            data: [{ yAxis: referenceYield }]
          }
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
</script>

<template>
  <div
    ref="chartRef"
    class="dividend-index-chart"
    role="img"
    tabindex="0"
    :aria-label="t('dividendIndex.heading')"
    @keydown="stepDate"
  />
</template>

<style scoped>
.dividend-index-chart {
  width: 100%;
  height: clamp(16rem, 46vw, 28rem);
}
</style>
