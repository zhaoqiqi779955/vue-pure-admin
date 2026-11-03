<script setup lang="ts">
import dayjs from "dayjs";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import {
  getCoreETFMarketStats,
  type CoreETFMarketStatsResult
} from "@/api/dashboard";
import {
  buildCoreETFMarketStatsView,
  coreETFMarketIndices
} from "../coreETFMarketStats";
import CoreETFLineChart from "./CoreETFLineChart.vue";

const dateRange = ref<[string, string]>([
  dayjs().subtract(1, "year").format("YYYY-MM-DD"),
  dayjs().format("YYYY-MM-DD")
]);
const result = ref<CoreETFMarketStatsResult>();
const loading = ref(false);
const errorMessage = ref("");
let requestId = 0;
const view = computed(() => buildCoreETFMarketStatsView(result.value));
const updatedAt = computed(() =>
  view.value.latest?.collected_at
    ? dayjs(view.value.latest.collected_at).format("YYYY-MM-DD HH:mm:ss")
    : "-"
);

async function loadData() {
  const currentRequest = ++requestId;
  result.value = undefined;
  errorMessage.value = "";
  const [start_date, end_date] = dateRange.value ?? [];
  if (!start_date || !end_date || start_date > end_date) {
    loading.value = false;
    errorMessage.value = "请选择有效的统计日期区间";
    return;
  }
  loading.value = true;
  try {
    const response = await getCoreETFMarketStats({ start_date, end_date });
    if (currentRequest === requestId) result.value = response;
  } catch {
    if (currentRequest === requestId) {
      errorMessage.value = "核心ETF全市场统计加载失败，请稍后重试";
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
        <h2 class="text-lg font-medium">核心ETF全市场统计</h2>
        <p class="mt-1 text-sm text-text_color_regular">
          沪深上市、被动跟踪上证50、沪深300、中证500、恒生科技原始指数的ETF。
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
    <el-skeleton v-if="loading" :rows="8" animated />
    <el-alert
      v-else-if="errorMessage"
      :title="errorMessage"
      type="error"
      show-icon
      :closable="false"
    />
    <el-empty
      v-else-if="!view.latest"
      description="所选区间暂无完整的核心ETF全市场统计"
    />
    <template v-else>
      <p class="mb-4 text-sm text-text_color_regular">
        统计日期：{{ view.latest.date }} · 最近更新：{{ updatedAt }}
      </p>
      <el-row :gutter="16">
        <el-col
          v-for="index in coreETFMarketIndices"
          :key="index.code"
          :xs="24"
          :md="12"
          :lg="6"
          class="mb-4"
        >
          <div class="rounded-lg border border-(--el-border-color-light) p-4">
            <div class="font-medium">{{ index.name }}（{{ index.code }}）</div>
            <div class="mt-3 text-sm">
              总份额：{{
                view.latest.value.indices[
                  index.code
                ].total_share_yi.toLocaleString("zh-CN", {
                  maximumFractionDigits: 2
                })
              }}
              亿份
            </div>
            <div class="mt-2 text-sm">
              当日成交额：{{
                view.latest.value.indices[
                  index.code
                ].total_turnover_yi.toLocaleString("zh-CN", {
                  maximumFractionDigits: 2
                })
              }}
              亿元
            </div>
            <div class="mt-2 text-sm text-text_color_regular">
              纳入基金：{{ view.latest.value.indices[index.code].etf_count }} 只
            </div>
          </div>
        </el-col>
      </el-row>
      <p class="mb-4 text-xs text-text_color_regular">
        默认展示最近一年；缺失交易日以断点显示，休市日不计入横轴。
      </p>
      <el-row :gutter="16">
        <el-col :xs="24" :lg="12" class="mb-4">
          <div class="font-medium">总基金份额趋势（亿份）</div>
          <CoreETFLineChart
            :dates="view.dates"
            :series="view.shareSeries"
            unit="亿份"
          />
        </el-col>
        <el-col :xs="24" :lg="12" class="mb-4">
          <div class="font-medium">每日成交额趋势（亿元）</div>
          <CoreETFLineChart
            :dates="view.dates"
            :series="view.turnoverSeries"
            unit="亿元"
          />
        </el-col>
      </el-row>
    </template>
  </el-card>
</template>
