<script setup lang="ts">
import { useDark, useECharts } from "@pureadmin/utils";
import { computed, nextTick, ref, watch, type PropType } from "vue";
import type { BuffettTrendPoint } from "../buffettIndicator";

type TooltipItem = {
  axisValueLabel?: string;
  value?: unknown;
};

const props = defineProps({
  points: {
    type: Array as PropType<BuffettTrendPoint[]>,
    default: () => []
  }
});

const { isDark } = useDark();
const theme = computed(() => (isDark.value ? "dark" : "light"));
const chartRef = ref();
const { setOptions } = useECharts(chartRef, { theme });

function formatTooltip(params: unknown) {
  const item = Array.isArray(params) ? params[0] : params;
  if (!item || typeof item !== "object") return "";

  const tooltipItem = item as TooltipItem;
  const point = props.points.find(
    candidate => candidate.date === tooltipItem.axisValueLabel
  );
  if (!point) return "";

  return [
    point.date,
    `巴菲特指标：${point.percent.toLocaleString()}%`,
    `市场日期：${point.marketDate}`,
    `GDP 期次：${point.gdpPeriod}`,
    `GDP 发布日：${point.gdpPublishedAt}`,
    `市值来源：${point.marketCapSource}`,
    `GDP 来源：${point.gdpSource}`
  ].join("<br/>");
}

watch(
  () => props.points,
  async () => {
    await nextTick();
    setOptions({
      tooltip: { trigger: "axis", formatter: formatTooltip },
      grid: { top: 32, right: 32, bottom: 48, left: 72 },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: props.points.map(point => point.date)
      },
      yAxis: {
        type: "value",
        axisLabel: {
          formatter: (value: number) => `${value.toLocaleString()}%`
        },
        splitLine: { lineStyle: { type: "dashed" } }
      },
      series: [
        {
          name: "A 股巴菲特指标",
          type: "line",
          smooth: true,
          showSymbol: false,
          connectNulls: false,
          data: props.points.map(point => point.percent)
        }
      ]
    });
  },
  { deep: true, immediate: true }
);
</script>

<template>
  <div ref="chartRef" class="h-115 w-full" />
</template>
