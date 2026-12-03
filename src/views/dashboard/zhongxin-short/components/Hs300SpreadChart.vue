<script setup lang="ts">
import { useDark, useECharts } from "@pureadmin/utils";
import { computed, nextTick, ref, watch } from "vue";

const props = defineProps<{
  dates: string[];
  spread: (number | null)[];
  index: (number | null)[];
  mean: (number | null)[];
  upper: (number | null)[];
  lower: (number | null)[];
}>();
const chartRef = ref();
const { isDark } = useDark();
const theme = computed(() => (isDark.value ? "dark" : "light"));
const { setOptions } = useECharts(chartRef, { theme });

watch(
  () => [
    isDark.value,
    props.dates,
    props.spread,
    props.index,
    props.mean,
    props.upper,
    props.lower
  ],
  async () => {
    await nextTick();
    const muted = isDark.value ? "#a8b3c5" : "#526178";
    const gridLine = isDark.value ? "#364153" : "#e1e8f1";
    const bandColor = isDark.value ? "#7aab9e" : "#669789";
    const spreadColor = isDark.value ? "#7eb0ff" : "#2563eb";
    const indexColor = isDark.value ? "#e8b47c" : "#a85c22";
    const lines = [
      {
        name: "股债利差",
        data: props.spread,
        color: spreadColor,
        lineStyle: { width: 2.5 },
        z: 4
      },
      {
        name: "2.5 年均线",
        data: props.mean,
        color: isDark.value ? "#56c6ae" : "#07836d",
        lineStyle: { width: 1.75 }
      },
      {
        name: "上轨",
        data: props.upper,
        color: bandColor,
        lineStyle: { width: 1.25, type: "dashed" as const }
      },
      {
        name: "下轨",
        data: props.lower,
        color: bandColor,
        lineStyle: { width: 1.25, type: "dashed" as const }
      },
      {
        name: "沪深300指数",
        data: props.index,
        color: indexColor,
        lineStyle: { width: 1.5 },
        yAxisIndex: 1
      }
    ];
    setOptions({
      tooltip: { trigger: "axis", confine: true },
      legend: {
        top: 8,
        left: 8,
        right: 8,
        itemWidth: 18,
        itemGap: 12,
        textStyle: { color: muted, fontSize: 11 }
      },
      grid: { top: 87, left: 48, right: 50, bottom: 60 },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: props.dates,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: gridLine } },
        axisLabel: { color: muted, fontSize: 11, hideOverlap: true }
      },
      yAxis: [
        {
          type: "value",
          position: "left",
          name: "利差（百分点）",
          nameGap: 10,
          nameTextStyle: { color: spreadColor, fontSize: 11 },
          axisLabel: { color: muted, fontSize: 11 },
          splitLine: { lineStyle: { color: gridLine, type: "dashed" } },
          scale: true
        },
        {
          type: "value",
          position: "right",
          name: "指数（点）",
          nameGap: 10,
          nameTextStyle: { color: indexColor, fontSize: 11 },
          axisLabel: { color: muted, fontSize: 11 },
          scale: true,
          splitLine: { show: false }
        }
      ],
      dataZoom: [
        { type: "inside", xAxisIndex: 0 },
        {
          type: "slider",
          xAxisIndex: 0,
          bottom: 6,
          height: 20,
          borderColor: gridLine,
          fillerColor: isDark.value ? "#7eb0ff26" : "#2563eb1a"
        }
      ],
      series: lines.map(line => ({
        ...line,
        type: "line" as const,
        showSymbol: false,
        connectNulls: false,
        tooltip: {
          valueFormatter: (value: unknown) =>
            typeof value === "number" && Number.isFinite(value)
              ? `${value} ${line.yAxisIndex === 1 ? "点" : "个百分点"}`
              : "--"
        }
      }))
    });
  },
  { immediate: true, deep: true }
);
</script>

<template>
  <div ref="chartRef" class="h-92 w-full sm:h-112" />
</template>
