<script setup lang="ts">
import dayjs from "dayjs";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { getHs300Spread, type Hs300SpreadResult } from "@/api/dashboard";
import {
  buildHs300View,
  latestRequestGate,
  percentileText
} from "../hs300Spread";
import { getShanghaiDate } from "../trin";
import Hs300SpreadChart from "./Hs300SpreadChart.vue";

const today = getShanghaiDate();
const dateRange = ref<[string, string]>([
  dayjs(today).subtract(1, "year").format("YYYY-MM-DD"),
  today
]);
const result = ref<Hs300SpreadResult>();
const loading = ref(false);
const error = ref("");
const gate = latestRequestGate();
const view = computed(() => buildHs300View(result.value));
const metrics = computed(() => {
  const latest = view.value.latest;
  return latest
    ? [
        { label: "股债利差", value: latest.value, unit: "个百分点" },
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
function selectYears(years: number) {
  dateRange.value = [
    dayjs(today).subtract(years, "year").format("YYYY-MM-DD"),
    today
  ];
  void loadData();
}
onMounted(loadData);
onBeforeUnmount(() => gate.next());
</script>

<template>
  <el-card shadow="never" class="mb-4">
    <div class="mb-4 flex-bc flex-wrap gap-3">
      <div>
        <h2 class="text-lg font-medium">沪深300股债利差</h2>
        <p class="mt-1 text-sm text-text_color_regular">
          100 / PE-TTM − 中债10Y收益率(%)；单位为百分点
        </p>
      </div>
      <el-button :loading="loading" @click="loadData">刷新</el-button>
    </div>
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <el-button-group>
        <el-button
          v-for="years in [1, 5, 10]"
          :key="years"
          @click="selectYears(years)"
          >近{{ years }}年</el-button
        >
      </el-button-group>
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        value-format="YYYY-MM-DD"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        :clearable="false"
        @change="loadData"
      />
    </div>
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      show-icon
      :closable="false"
    />
    <el-skeleton v-if="loading" :rows="8" animated />
    <el-empty
      v-else-if="!error && !view.latest"
      description="暂无同日有效股债利差数据"
    />
    <template v-else-if="!error && view.latest">
      <p class="mb-3 text-sm text-text_color_regular">
        数据日期：{{ result?.summary.as_of }}（所选区间最新交集日）
      </p>
      <el-row :gutter="16">
        <el-col
          v-for="metric in metrics"
          :key="metric.label"
          :xs="24"
          :sm="12"
          :lg="6"
          class="mb-4"
        >
          <div class="rounded-lg border border-(--el-border-color-light) p-4">
            <div class="text-sm text-text_color_regular">
              {{ metric.label }}
            </div>
            <div class="mt-2 text-xl font-semibold">
              {{ metric.value }}
              <span class="text-sm font-normal">{{ metric.unit }}</span>
            </div>
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col
          v-for="window in windows"
          :key="window.label"
          :xs="24"
          :md="12"
          class="mb-4"
        >
          <div class="rounded-lg border border-(--el-border-color-light) p-4">
            <div class="text-sm text-text_color_regular">
              {{ window.label }}
            </div>
            <div class="mt-2 text-xl font-semibold">
              {{ percentileText(window.value) }}
            </div>
            <p class="mt-2 text-xs text-text_color_regular">
              样本 {{ window.value?.sample_start ?? "--" }} 至
              {{ window.value?.sample_end ?? "--" }} ·
              {{ window.value?.sample_count ?? 0 }}/{{
                window.value?.expected_count ?? 0
              }}
              个交易日 · 覆盖 {{ window.value?.coverage_percent ?? "--" }}%
            </p>
          </div>
        </el-col>
      </el-row>
      <Hs300SpreadChart
        :dates="view.dates"
        :spread="view.spread"
        :index="view.index"
      />
      <p class="mt-3 text-xs text-text_color_regular">
        分位基于完整5年/10年利差历史；高分位表示利差处于自身历史高位。盈利收益率不等于投资回报，历史位置不构成确定买卖信号。
      </p>
    </template>
  </el-card>
</template>
