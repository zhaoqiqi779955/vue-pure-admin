<script setup lang="ts">
import { useDark, useECharts } from "@pureadmin/utils";
import { computed, nextTick, ref, watch } from "vue";

const props = defineProps<{
  dates: string[];
  spread: (number | null)[];
  index: (number | null)[];
}>();
const chartRef = ref();
const { isDark } = useDark();
const theme = computed(() => (isDark.value ? "dark" : "light"));
const { setOptions } = useECharts(chartRef, { theme });

watch(
  () => [props.dates, props.spread, props.index],
  async () => {
    await nextTick();
    setOptions({
      tooltip: { trigger: "axis" },
      axisPointer: { link: [{ xAxisIndex: "all" }] },
      legend: { top: 0, data: ["沪深300股债利差", "沪深300指数"] },
      grid: [
        { top: 65, left: 70, right: 35, height: "32%" },
        { top: "59%", left: 70, right: 35, bottom: 65 }
      ],
      xAxis: [0, 1].map(gridIndex => ({
        type: "category",
        gridIndex,
        boundaryGap: false,
        data: props.dates
      })),
      yAxis: [
        { type: "value", gridIndex: 0, name: "利差（百分点）", scale: true },
        { type: "value", gridIndex: 1, name: "指数（点）", scale: true }
      ],
      dataZoom: [
        { type: "inside", xAxisIndex: [0, 1] },
        { type: "slider", xAxisIndex: [0, 1], bottom: 0 }
      ],
      series: [
        {
          name: "沪深300股债利差",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: props.spread,
          showSymbol: false,
          connectNulls: false,
          color: "#409eff"
        },
        {
          name: "沪深300指数",
          type: "line",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: props.index,
          showSymbol: false,
          connectNulls: false,
          color: "#e6a23c"
        }
      ]
    });
  },
  { immediate: true, deep: true }
);
</script>

<template>
  <div ref="chartRef" class="h-140 w-full" />
</template>
