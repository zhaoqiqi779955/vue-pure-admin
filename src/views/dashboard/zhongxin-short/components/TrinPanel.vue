<script setup lang="ts">
import dayjs from "dayjs";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { getTrinData, type TrinDataResult } from "@/api/dashboard";
import { buildTrinView, getShanghaiDate } from "../trin";
import CoreETFLineChart from "./CoreETFLineChart.vue";

const today = getShanghaiDate();
const dateRange = ref<[string, string]>([
  dayjs(today).subtract(1, "year").format("YYYY-MM-DD"),
  today
]);
const result = ref<TrinDataResult>();
const loading = ref(false);
const errorMessage = ref("");
let requestId = 0;
const view = computed(() => buildTrinView(result.value));
const inputs = computed(() => {
  const latest = view.value.latest;
  return latest
    ? [
        { label: "上涨家数", value: latest.advancing_count, unit: "家" },
        { label: "下跌家数", value: latest.declining_count, unit: "家" },
        {
          label: "上涨成交量",
          value: latest.advancing_volume_shares,
          unit: "股"
        },
        {
          label: "下跌成交量",
          value: latest.declining_volume_shares,
          unit: "股"
        }
      ]
    : [];
});
const trinValue = computed(() => {
  const value = view.value.latest?.trin;
  return typeof value === "number" && Number.isFinite(value)
    ? value.toFixed(6)
    : "--";
});
const undefinedReason = computed(() => {
  const reason = view.value.latest?.undefined_reason;
  const labels: Record<string, string> = {
    zero_declining_count: "下跌家数为零，TRIN 未定义",
    zero_advancing_volume_shares: "上涨成交量为零，TRIN 未定义",
    zero_declining_volume_shares: "下跌成交量为零，TRIN 未定义"
  };
  return reason ? (labels[reason] ?? reason) : "公式分母为零，TRIN 未定义";
});

async function loadData() {
  const currentRequest = ++requestId;
  result.value = undefined;
  errorMessage.value = "";
  const [start_date, end_date] = dateRange.value ?? [];
  if (!start_date || !end_date || start_date > end_date) {
    loading.value = false;
    errorMessage.value = "请选择有效的 TRIN 日期区间";
    return;
  }
  loading.value = true;
  try {
    const response = await getTrinData({ start_date, end_date });
    if (currentRequest === requestId) result.value = response;
  } catch {
    if (currentRequest === requestId) {
      errorMessage.value = "TRIN 数据加载失败，请稍后重试";
    }
  } finally {
    if (currentRequest === requestId) loading.value = false;
  }
}

onMounted(loadData);
onBeforeUnmount(() => requestId++);
</script>

<template>
  <el-card shadow="never" class="mb-4">
    <div class="mb-4 flex-bc flex-wrap gap-3">
      <div>
        <h2 class="text-lg font-medium">沪深 A 股 TRIN</h2>
        <p class="mt-1 text-sm text-text_color_regular">
          包含 ST；平盘、停牌不参与计算；不含北交所、B 股、基金和指数。
        </p>
      </div>
      <el-button :loading="loading" @click="loadData">刷新</el-button>
    </div>
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <span class="text-sm text-text_color_regular">统计日期区间</span>
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        value-format="YYYY-MM-DD"
        :clearable="false"
        @change="loadData"
      />
    </div>
    <p class="mb-4 text-sm text-text_color_regular">
      TRIN =（上涨家数 / 下跌家数）/（上涨成交量 / 下跌成交量），无量纲。
    </p>
    <el-skeleton v-if="loading" :rows="8" animated />
    <el-alert
      v-else-if="errorMessage"
      :title="errorMessage"
      type="error"
      show-icon
      :closable="false"
    />
    <el-empty v-else-if="!view.latest" description="所选区间暂无 TRIN 数据" />
    <template v-else>
      <p class="mb-4 text-sm text-text_color_regular">
        行情日期：{{ view.latest.market_date }} · 所选区间最新快照
      </p>
      <div class="mb-4 flex items-baseline gap-2">
        <span class="text-2xl font-semibold">{{ trinValue }}</span>
        <span class="text-sm text-text_color_regular">无量纲</span>
      </div>
      <el-alert
        v-if="view.latest.trin === null"
        class="mb-4"
        :title="undefinedReason"
        type="warning"
        show-icon
        :closable="false"
      />
      <el-row :gutter="16">
        <el-col
          v-for="input in inputs"
          :key="input.label"
          :xs="24"
          :md="12"
          :lg="6"
          class="mb-4"
        >
          <div class="rounded-lg border border-(--el-border-color-light) p-4">
            <div class="text-sm text-text_color_regular">{{ input.label }}</div>
            <div class="mt-2 font-medium">
              {{ input.value.toLocaleString("zh-CN") }} {{ input.unit }}
            </div>
          </div>
        </el-col>
      </el-row>
      <p class="mb-4 text-xs text-text_color_regular">
        统计股票 {{ view.latest.universe_count.toLocaleString("zh-CN") }} 家；
        排除平盘 {{ view.latest.flat_count.toLocaleString("zh-CN") }} 家、停牌
        {{ view.latest.suspended_count.toLocaleString("zh-CN") }} 家。
      </p>
      <p class="mb-4 text-xs text-text_color_regular">
        默认展示最近一年，按沪深交易日对齐，缺失交易日及未定义值以断点显示。
        仅展示已采集的收盘快照，当前仅支持上海当日收盘后更新。
      </p>
      <CoreETFLineChart :dates="view.dates" :series="view.series" show-symbol />
    </template>
  </el-card>
</template>
