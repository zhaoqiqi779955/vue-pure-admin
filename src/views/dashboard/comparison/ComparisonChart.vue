<script setup lang="ts">
import dayjs from "dayjs";
import { computed, onMounted, ref, watch } from "vue";
import { useDark, useECharts } from "@pureadmin/utils";
import { useResizeObserver } from "@vueuse/core";
import { useI18n } from "vue-i18n";
import type { ComparisonIndicator, ComparisonResult } from "@/api/comparison";
import { chartPoints, unitGroups } from "./model";

const props = defineProps<{
  result: ComparisonResult;
  indicators: ComparisonIndicator[];
}>();
const date = defineModel<string>("date", { required: true });
const { t, locale } = useI18n();
const { isDark } = useDark();
const chartRef = ref<HTMLDivElement>();
const { getInstance } = useECharts(chartRef);
const colors = [
  "#00897b",
  "#5c6bc0",
  "#c77727",
  "#bc5284",
  "#5386aa",
  "#829842"
];
const dates = computed(() =>
  [
    ...new Set(
      props.result.series.flatMap(series =>
        series.observations.map(point => point.date)
      )
    )
  ].sort()
);
let pointerDate = "";

function selectPointer(event: {
  axesInfo?: Array<{ axisDim: string; value: number }>;
}) {
  const value = event.axesInfo?.find(axis => axis.axisDim === "x")?.value;
  if (value === undefined) return;
  const day = dayjs(value).format("YYYY-MM-DD");
  if (dates.value.includes(day)) {
    pointerDate = day;
    date.value = day;
  }
}

function showDate() {
  const chart = getInstance();
  if (!chart || !date.value || date.value === pointerDate) return;
  const timestamp = dayjs(date.value).valueOf();
  const y = chart.getHeight() / 2;
  let x = chart.convertToPixel({ xAxisIndex: 0 }, timestamp);
  if (!chart.containPixel({ gridIndex: 0 }, [x, y])) {
    chart.dispatchAction({ type: "dataZoom", start: 0, end: 100 });
    x = chart.convertToPixel({ xAxisIndex: 0 }, timestamp);
  }
  pointerDate = date.value;
  chart.dispatchAction({ type: "updateAxisPointer", x, y }, { silent: true });
}

function render() {
  const chart = getInstance();
  if (!chart) return;
  const muted = isDark.value ? "#aeb9b5" : "#58645e";
  const border = isDark.value ? "#36413b" : "#e3e8e4";
  const units = unitGroups(
    props.indicators.map(item => item.code),
    props.indicators
  );
  chart.setOption(
    {
      animation: false,
      color: colors,
      legend: {
        type: "scroll",
        top: 8,
        left: 12,
        right: 12,
        textStyle: { color: muted },
        data: props.indicators.map(item => item.name)
      },
      tooltip: { trigger: "axis", showContent: false },
      grid: {
        top: 64,
        left: 68,
        right: units.length > 1 ? 72 : 28,
        bottom: 38
      },
      xAxis: {
        type: "time",
        min: dayjs(props.result.start_date).valueOf(),
        max: dayjs(props.result.end_date).valueOf(),
        axisLabel: { color: muted, hideOverlap: true },
        axisPointer: {
          snap: true,
          label: { show: false },
          lineStyle: { color: muted, type: "dashed" }
        },
        splitLine: { show: true, lineStyle: { color: border } }
      },
      yAxis: [
        ...units.map((unit, index) => ({
          type: "value",
          name: unit,
          scale: true,
          position: index === 0 ? "left" : "right",
          nameTextStyle: { color: muted },
          axisLabel: { color: muted },
          splitLine: { show: index === 0, lineStyle: { color: border } }
        })),
        { type: "value", show: false, min: 0, max: 1 }
      ],
      dataZoom: [
        { type: "inside", zoomOnMouseWheel: "ctrl", filterMode: "none" }
      ],
      series: [
        ...props.indicators.map(indicator => ({
          name: indicator.name,
          type: "line",
          showSymbol: props.result.start_date === props.result.end_date,
          smooth: false,
          connectNulls: false,
          step: indicator.line_type === "step" ? "end" : false,
          yAxisIndex: units.indexOf(indicator.unit),
          lineStyle: { width: 1.8 },
          data: chartPoints(
            props.result.series.find(series => series.code === indicator.code)
              ?.observations ?? []
          ).map(([day, value]) => [dayjs(day).valueOf(), value])
        })),
        {
          name: "calendar",
          type: "line",
          yAxisIndex: units.length,
          silent: true,
          showSymbol: false,
          lineStyle: { opacity: 0 },
          itemStyle: { opacity: 0 },
          data: dates.value.map(day => [dayjs(day).valueOf(), 0])
        }
      ]
    },
    { notMerge: true }
  );
  pointerDate = "";
  showDate();
}
function stepDate(event: KeyboardEvent) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  const index = dates.value.indexOf(date.value);
  date.value =
    dates.value[index + (event.key === "ArrowLeft" ? -1 : 1)] ?? date.value;
}
onMounted(() => {
  getInstance()?.on("updateAxisPointer", selectPointer);
  render();
});
watch(
  () => [props.result, props.indicators, isDark.value, locale.value],
  render,
  { flush: "post" }
);
watch(date, showDate, { flush: "post" });
useResizeObserver(chartRef, () => getInstance()?.resize());
</script>

<template>
  <div
    ref="chartRef"
    class="comparison-chart"
    role="img"
    tabindex="0"
    :aria-label="t('comparison.heading')"
    @keydown="stepDate"
  />
</template>

<style scoped>
.comparison-chart {
  width: 100%;
  height: clamp(22rem, 47vw, 34rem);
}
</style>
