<script setup lang="ts">
import dayjs from "dayjs";
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { getHongKongMarket, type HongKongMarketItem } from "@/api/dashboard";
import HongKongMarketChart from "./HongKongMarketChart.vue";

defineOptions({ name: "DashboardHongKongMarket" });

const { t, locale } = useI18n();
const firstDate = "2016-01-01";
const today = dayjs().format("YYYY-MM-DD");
const loading = ref(false);
const error = ref(false);
const items = ref<HongKongMarketItem[]>([]);
const preset = ref(0);
const presets = [0, 5, 3, 1];
const dateRange = ref<[string, string]>([firstDate, today]);
const editedRange = ref<[string, string]>([firstDate, today]);
const showCustomRange = ref(false);
const selectedDate = ref("");
const series = ["hsiii", "hstech", "usd_rate"] as const;
const hasData = computed(() =>
  items.value.some(item => series.some(code => item[code] != null))
);
const byDate = computed(
  () => new Map(items.value.map(item => [item.date, item]))
);
const selectedItem = computed(() => byDate.value.get(selectedDate.value));

function formatValue(code: (typeof series)[number]) {
  const item = selectedItem.value;
  if (!item) return "—";
  if ((code === "hsiii" || code === "hstech") && !item.hk_market_open) {
    return t("hongKongMarket.closed");
  }
  const value = item[code];
  if (value == null) return t("hongKongMarket.missing");
  const digits = code === "usd_rate" ? 3 : 2;
  const number = value.toLocaleString(locale.value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
  return code === "usd_rate"
    ? number + "%"
    : number + " " + t("hongKongMarket.points");
}

function disabledDate(date: Date) {
  const day = dayjs(date).format("YYYY-MM-DD");
  return day < firstDate || day > today;
}

function selectPreset(years: number) {
  preset.value = years;
  const start =
    years === 0
      ? firstDate
      : dayjs(today).subtract(years, "year").format("YYYY-MM-DD");
  dateRange.value = [start, today];
  editedRange.value = dateRange.value;
  loadData(selectedDate.value);
}

function queryCustomRange() {
  preset.value = -1;
  dateRange.value = editedRange.value;
  showCustomRange.value = false;
  loadData(selectedDate.value);
}

function selectDate(event: Event) {
  const input = event.target as HTMLInputElement;
  const day = input.value;
  if (!day || !input.validity.valid) {
    input.value = selectedDate.value;
    return;
  }
  if (byDate.value.has(day)) {
    selectedDate.value = day;
    return;
  }
  preset.value = 0;
  dateRange.value = [firstDate, today];
  editedRange.value = dateRange.value;
  loadData(day);
}

async function loadData(preferredDate = selectedDate.value) {
  if (loading.value) return;
  loading.value = true;
  error.value = false;
  try {
    const result = await getHongKongMarket({
      start_date: dateRange.value[0],
      end_date: dateRange.value[1]
    });
    items.value = result.items;
    const latest = items.value.findLast(item =>
      series.some(code => item[code] != null)
    );
    selectedDate.value = byDate.value.has(preferredDate)
      ? preferredDate
      : (latest?.date ?? "");
  } catch {
    items.value = [];
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => loadData());
</script>

<template>
  <div class="hong-kong-market-page">
    <main class="market-content">
      <header>
        <h1>{{ t("hongKongMarket.heading") }}</h1>
        <p class="market-period">
          {{ t("hongKongMarket.dailyTrend") }} · {{ dateRange[0] }}
          {{ t("hongKongMarket.to") }} {{ dateRange[1] }}
        </p>
      </header>

      <figure class="market-figure">
        <div class="market-panel">
          <div class="market-controls">
            <div
              class="market-ranges"
              role="group"
              :aria-label="t('hongKongMarket.range')"
            >
              <button
                v-for="years in presets"
                :key="years"
                type="button"
                :aria-pressed="preset === years"
                :disabled="loading"
                @click="selectPreset(years)"
              >
                {{
                  years === 0
                    ? t("hongKongMarket.all")
                    : t("hongKongMarket.recentYears", { years })
                }}
              </button>
              <button
                type="button"
                :aria-expanded="showCustomRange"
                :disabled="loading"
                @click="showCustomRange = !showCustomRange"
              >
                {{ t("hongKongMarket.customRange") }}
              </button>
            </div>
            <label class="market-date">
              {{ t("hongKongMarket.chooseDate") }}
              <input
                type="date"
                :value="selectedDate"
                :min="firstDate"
                :max="today"
                :disabled="loading || !hasData"
                @change="selectDate"
              />
            </label>
          </div>
          <div v-if="showCustomRange" class="market-custom-range">
            <el-date-picker
              v-model="editedRange"
              type="daterange"
              value-format="YYYY-MM-DD"
              :range-separator="t('hongKongMarket.to')"
              :start-placeholder="t('hongKongMarket.start')"
              :end-placeholder="t('hongKongMarket.end')"
              :disabled-date="disabledDate"
              :clearable="false"
              :disabled="loading"
            />
            <button type="button" :disabled="loading" @click="queryCustomRange">
              {{ t("hongKongMarket.query") }}
            </button>
          </div>

          <el-alert v-if="error" type="error" :closable="false" show-icon>
            {{ t("hongKongMarket.error") }}
            <el-button link type="primary" @click="loadData()">
              {{ t("hongKongMarket.retry") }}
            </el-button>
          </el-alert>
          <el-skeleton
            v-else-if="loading && !hasData"
            class="market-skeleton"
            :rows="10"
            animated
          />
          <div v-else-if="hasData" v-loading="loading">
            <div class="market-axes">
              <span class="hsiii">{{ t("hongKongMarket.indexAxis") }}</span>
              <span class="usd_rate">{{ t("hongKongMarket.rateAxis") }}</span>
            </div>
            <HongKongMarketChart v-model:date="selectedDate" :items="items" />
            <div class="market-readout" role="status">
              <time :datetime="selectedDate">{{ selectedDate }}</time>
              <span v-for="code in series" :key="code" :class="code">
                {{ t(`hongKongMarket.shortSeries.${code}`) }}
                <strong>{{ formatValue(code) }}</strong>
              </span>
            </div>
          </div>
          <el-empty v-else :description="t('hongKongMarket.empty')" />
        </div>

        <figcaption v-if="hasData">
          <p>{{ t("hongKongMarket.axesNote") }}</p>
          <p>{{ t("hongKongMarket.backtestNote") }}</p>
          <p>{{ t("hongKongMarket.missingNote") }}</p>
        </figcaption>
      </figure>
    </main>
  </div>
</template>

<style scoped>
.hong-kong-market-page {
  --market-bg: #f4f5f3;
  --market-surface: #fff;
  --market-border: #dfe3e0;
  --market-muted: #545e59;
  --market-ink: #121614;
  --market-hsiii: #00746a;
  --market-hstech: #4a5b9c;
  --market-rate: #9e4b20;

  min-height: 100%;
  color: var(--market-ink);
  color-scheme: light;
  background: var(--market-bg);
}

:global(html.dark) .hong-kong-market-page {
  --market-bg: #0b0d0c;
  --market-surface: #121614;
  --market-border: #303834;
  --market-muted: #a7b2ac;
  --market-ink: #e6ebe8;
  --market-hsiii: #6ccebc;
  --market-hstech: #a7b5eb;
  --market-rate: #f1a668;

  color-scheme: dark;
}

.market-content {
  max-width: 70rem;
  padding: 2rem clamp(0.75rem, 3vw, 2rem);
  margin: 0 auto;
  font-family: Geist, "PingFang SC", "Microsoft YaHei", sans-serif;
}

.market-content h1 {
  margin: 0;
  font-size: clamp(1.625rem, 4.5vw, 2.75rem);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.035em;
}

.market-period {
  margin: 0.5rem 0 1.5rem;
}

.market-period,
.market-figure figcaption {
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--market-muted);
}

.market-figure {
  margin: 0;
}

.market-panel {
  overflow: hidden;
  background: var(--market-surface);
  border: 1px solid var(--market-border);
  border-radius: 10px;
}

.market-controls,
.market-custom-range,
.market-axes,
.market-readout {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  align-items: center;
  padding: 0.75rem 1rem;
  font-size: 0.875rem;
}

.market-controls,
.market-custom-range {
  border-bottom: 1px solid var(--market-border);
}

.market-controls,
.market-axes {
  justify-content: space-between;
}

.market-ranges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.market-date {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  color: var(--market-muted);
}

.market-panel button,
.market-date input {
  padding: 0.25rem 0.5rem;
  font: inherit;
  color: var(--market-ink);
  background: var(--market-surface);
  border: 1px solid var(--market-border);
  border-radius: 4px;
}

.market-panel button {
  cursor: pointer;
}

.market-panel button:disabled {
  cursor: default;
  opacity: 0.6;
}

.market-panel button[aria-pressed="true"],
.market-panel button[aria-expanded="true"] {
  font-weight: 600;
  color: var(--market-hsiii);
  border-color: currentcolor;
}

.market-panel :focus-visible {
  outline: 2px solid var(--market-hsiii);
  outline-offset: 2px;
}

.market-axes {
  padding-bottom: 0;
  font-weight: 600;
}

.market-readout {
  min-height: 3rem;
  font-variant-numeric: tabular-nums;
  border-top: 1px solid var(--market-border);
}

.market-readout time {
  font-weight: 600;
}

.market-readout span {
  white-space: nowrap;
}

.market-skeleton {
  padding: 1rem;
}

.hsiii {
  color: var(--market-hsiii);
}

.hstech {
  color: var(--market-hstech);
}

.usd_rate {
  color: var(--market-rate);
}

.market-figure figcaption {
  margin-top: 0.75rem;
}

.market-figure figcaption p {
  margin: 0.25rem 0;
}

@media (width <= 570px) {
  .market-content {
    padding-top: 1rem;
  }

  .market-controls,
  .market-custom-range,
  .market-axes,
  .market-readout {
    padding-right: 0.75rem;
    padding-left: 0.75rem;
  }

  .market-custom-range :deep(.el-date-editor) {
    width: 100%;
  }

  .market-axes,
  .market-readout {
    font-size: 0.75rem;
  }
}
</style>
