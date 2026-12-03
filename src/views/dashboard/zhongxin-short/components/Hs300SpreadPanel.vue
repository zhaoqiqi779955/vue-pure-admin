<script setup lang="ts">
import dayjs from "dayjs";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { getHs300Spread, type Hs300SpreadResult } from "@/api/dashboard";
import {
  buildHs300View,
  latestRequestGate,
  percentileText
} from "../hs300Spread";
import { getShanghaiDate } from "@/utils/date";
import Hs300SpreadChart from "./Hs300SpreadChart.vue";

const today = getShanghaiDate();
const yearRanges = [1, 5, 10].map(years => ({
  years,
  start: dayjs(today).subtract(years, "year").format("YYYY-MM-DD")
}));
const dateRange = ref<[string, string]>([yearRanges[0].start, today]);
const activeStart = computed(() =>
  dateRange.value?.[1] === today ? dateRange.value[0] : null
);
const result = ref<Hs300SpreadResult>();
const loading = ref(false);
const error = ref("");
const gate = latestRequestGate();
const view = computed(() => buildHs300View(result.value));
const metrics = computed(() => {
  const latest = view.value.latest;
  return latest
    ? [
        {
          label: "沪深300 PE-TTM",
          value: latest.components.pe_ttm,
          unit: "倍"
        },
        {
          label: "盈利收益率",
          value: latest.components.earnings_yield_percent,
          unit: "%"
        },
        {
          label: "中债10Y收益率",
          value: latest.components.cn_govt_10y_percent,
          unit: "%"
        }
      ]
    : [];
});
const windows = computed(() =>
  (["y5", "y10"] as const).map(key => ({
    label: key === "y5" ? "近5年利差分位" : "近10年利差分位",
    value: result.value?.summary.percentiles[key]
  }))
);

async function loadData() {
  const token = gate.next();
  result.value = undefined;
  error.value = "";
  const [start_date, end_date] = dateRange.value ?? [];
  if (!start_date || !end_date || start_date > end_date || end_date > today) {
    error.value = "请选择有效日期区间，结束日期不得晚于今天";
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const response = await getHs300Spread({ start_date, end_date });
    if (gate.accepts(token)) result.value = response;
  } catch {
    if (gate.accepts(token))
      error.value = "沪深300股债利差加载失败，请稍后重试";
  } finally {
    if (gate.accepts(token)) loading.value = false;
  }
}
function selectRange(start: string) {
  dateRange.value = [start, today];
  void loadData();
}
onMounted(loadData);
onBeforeUnmount(() => gate.next());
</script>

<template>
  <el-card shadow="never" class="mb-4">
    <header class="mb-5 flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 class="text-lg font-semibold">沪深300股债利差</h2>
        <p class="mt-1 text-sm text-text_color_regular">
          沪深300盈利收益率（1 / PE-TTM）减去10年期国债收益率
        </p>
      </div>
      <p v-if="result?.summary.as_of" class="text-xs text-text_color_regular">
        数据截至
        <time :datetime="result.summary.as_of">{{ result.summary.as_of }}</time>
      </p>
    </header>

    <div
      v-if="view.latest"
      class="mb-5 grid gap-4 rounded-xl bg-(--el-fill-color-light) p-4 md:grid-cols-[minmax(12rem,1fr)_2.5fr] md:items-center"
    >
      <div
        class="border-b border-(--el-border-color-light) pb-4 md:border-r md:border-b-0 md:pb-0"
      >
        <p class="text-sm text-text_color_regular">最新利差</p>
        <p
          class="mt-1 text-3xl/tight font-semibold text-(--el-color-primary) tabular-nums sm:text-4xl"
        >
          {{ view.latest.value }}
          <span class="text-xs font-normal text-text_color_regular"
            >个百分点</span
          >
        </p>
      </div>
      <dl class="grid grid-cols-3 gap-2 md:pl-2">
        <div v-for="metric in metrics" :key="metric.label">
          <dt class="text-xs text-text_color_regular">{{ metric.label }}</dt>
          <dd class="mt-1 text-lg font-semibold tabular-nums">
            {{ metric.value }}
            <span class="text-xs font-normal text-text_color_regular">{{
              metric.unit
            }}</span>
          </dd>
        </div>
      </dl>
    </div>

    <section class="rounded-xl border border-(--el-border-color-light)">
      <div
        class="flex-bc flex-wrap gap-3 border-b border-(--el-border-color-light) p-3 sm:px-4"
      >
        <h3 class="text-sm font-semibold">历史走势</h3>
        <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <el-button-group aria-label="快捷日期范围">
            <el-button
              v-for="{ years, start } in yearRanges"
              :key="years"
              size="small"
              :type="activeStart === start ? 'primary' : 'default'"
              :plain="activeStart === start"
              :aria-pressed="activeStart === start"
              @click="selectRange(start)"
              >近{{ years }}年</el-button
            >
          </el-button-group>
          <el-button size="small" :loading="loading" @click="loadData"
            >刷新</el-button
          >
          <el-date-picker
            v-model="dateRange"
            class="w-full! sm:w-60!"
            size="small"
            type="daterange"
            value-format="YYYY-MM-DD"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            :clearable="false"
            @change="loadData"
          />
        </div>
      </div>
      <div class="p-2 sm:px-4 sm:pb-3">
        <el-alert
          v-if="error"
          :title="error"
          type="error"
          show-icon
          :closable="false"
        />
        <el-skeleton v-else-if="loading" :rows="8" class="px-2 py-4" animated />
        <el-empty
          v-else-if="!view.latest"
          description="暂无同日有效股债利差数据"
        />
        <template v-else>
          <Hs300SpreadChart
            :dates="view.dates"
            :spread="view.spread"
            :index="view.index"
            :mean="view.mean"
            :upper="view.upper"
            :lower="view.lower"
          />
          <p class="mt-2 px-2 text-xs/relaxed text-text_color_regular">
            上下轨为 2.5 年均线 ± 2 倍标准差，历史覆盖不足时留空。
          </p>
        </template>
      </div>
    </section>

    <template v-if="view.latest">
      <div class="mt-4 grid gap-3 md:grid-cols-2">
        <div
          v-for="window in windows"
          :key="window.label"
          class="rounded-lg border border-(--el-border-color-light) px-4 py-3"
        >
          <div class="flex flex-wrap items-baseline justify-between gap-1">
            <span class="text-sm text-text_color_regular">{{
              window.label
            }}</span>
            <span class="text-lg font-semibold tabular-nums">{{
              percentileText(window.value)
            }}</span>
          </div>
          <el-progress
            v-if="
              window.value?.status === 'available' &&
              window.value.rank_percent !== null
            "
            class="mt-2"
            :aria-label="window.label"
            :percentage="Number(window.value.rank_percent)"
            :show-text="false"
            :stroke-width="4"
          />
          <p class="mt-2 text-xs/relaxed text-text_color_regular">
            样本 {{ window.value?.sample_start ?? "--" }} 至
            {{ window.value?.sample_end ?? "--" }} ·
            {{ window.value?.sample_count ?? 0 }}/{{
              window.value?.expected_count ?? 0
            }}
            个交易日 · 覆盖 {{ window.value?.coverage_percent ?? "--" }}%
          </p>
        </div>
      </div>
      <p class="mt-3 text-xs text-text_color_regular">
        分位表示利差在所示历史窗口中的位置。
      </p>
    </template>
  </el-card>
</template>
