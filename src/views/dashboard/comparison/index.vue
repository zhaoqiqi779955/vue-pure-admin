<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import {
  createComparisonPanel,
  getComparisonIndicators,
  getComparisonPanels,
  getComparisonSeries,
  updateComparisonPanel,
  type ComparisonDefinition,
  type ComparisonIndicator,
  type ComparisonPanel,
  type ComparisonRange,
  type ComparisonResult
} from "@/api/comparison";
import ComparisonChart from "./ComparisonChart.vue";
import { rangeDates, shanghaiToday, unitGroups } from "./model";

defineOptions({ name: "DashboardComparison" });
const { t, locale } = useI18n();
const storageKey = "dashboard-comparison-last-panel";
const panels = ref<ComparisonPanel[]>([]);
const indicators = ref<ComparisonIndicator[]>([]);
const activeId = ref<number | null>(null);
const activeVersion = ref(0);
const name = ref("");
const codes = ref(["hstech_close", "hs300_close"]);
const range = ref<ComparisonRange>({ preset: "1y" });
const customDates = ref<[string, string]>();
const selectedDate = ref("");
const result = ref<ComparisonResult>({
  start_date: null,
  end_date: null,
  series: []
});
const loading = ref(false);
const initializing = ref(true);
const saving = ref(false);
const loadError = ref(false);
const initError = ref(false);
const conflict = ref(false);
const savedDefinition = ref("");
let requestId = 0;
const definition = computed<ComparisonDefinition>(() => ({
  name: name.value.trim(),
  series_codes: [...codes.value],
  range: { ...range.value }
}));
const dirty = computed(
  () => JSON.stringify(definition.value) !== savedDefinition.value
);
const chosen = computed(() =>
  codes.value
    .map(code => indicators.value.find(item => item.code === code))
    .filter((item): item is ComparisonIndicator => Boolean(item))
);
const groups = computed(() => [
  ...new Set(indicators.value.map(item => item.category))
]);
const units = computed(() => unitGroups(codes.value, indicators.value));
const hasData = computed(() =>
  result.value.series.some(series =>
    series.observations.some(
      point => point.status === "value" && point.value != null
    )
  )
);
const hasRange = computed(() =>
  Boolean(result.value.start_date && result.value.end_date)
);
const canSave = computed(
  () =>
    name.value.trim().length > 0 &&
    codes.value.length > 0 &&
    units.value.length <= 2
);
const periodText = computed(() =>
  result.value.start_date && result.value.end_date
    ? `${result.value.start_date} — ${result.value.end_date}`
    : ""
);

function unitDisabled(indicator: ComparisonIndicator) {
  return (
    !codes.value.includes(indicator.code) &&
    units.value.length >= 2 &&
    !units.value.includes(indicator.unit)
  );
}
function onCodesChange(next: string[]) {
  if (unitGroups(next, indicators.value).length > 2) {
    ElMessage.warning(t("comparison.unitLimit"));
    return;
  }
  codes.value = next;
}
function openPanel(panel?: ComparisonPanel) {
  activeId.value = panel?.id ?? null;
  activeVersion.value = panel?.version ?? 0;
  name.value = panel?.name ?? "";
  codes.value = panel
    ? [...panel.series_codes]
    : ["hstech_close", "hs300_close"];
  range.value = panel ? { ...panel.range } : { preset: "1y" };
  customDates.value =
    range.value.preset === "custom"
      ? [range.value.start_date!, range.value.end_date!]
      : undefined;
  savedDefinition.value = panel ? JSON.stringify(definition.value) : "";
  conflict.value = false;
  if (panel) localStorage.setItem(storageKey, String(panel.id));
  else localStorage.removeItem(storageKey);
}
async function discardAllowed() {
  if (!dirty.value || (!name.value && activeId.value === null)) return true;
  try {
    await ElMessageBox.confirm(
      t("comparison.discard"),
      t("comparison.unsaved"),
      {
        type: "warning",
        confirmButtonText: t("comparison.continue"),
        cancelButtonText: t("comparison.cancel")
      }
    );
    return true;
  } catch {
    return false;
  }
}
async function selectPanel(id: number | null) {
  if (id === activeId.value || !(await discardAllowed())) return;
  try {
    if (id !== null) {
      panels.value = (await getComparisonPanels()).items;
      const panel = panels.value.find(item => item.id === id);
      if (!panel) {
        ElMessage.warning(t("comparison.panelUnavailable"));
        return;
      }
      openPanel(panel);
    } else openPanel();
  } catch {
    ElMessage.error(t("comparison.error"));
  }
}
async function reloadLatest() {
  if (!(await discardAllowed())) return;
  try {
    panels.value = (await getComparisonPanels()).items;
    const panel = panels.value.find(item => item.id === activeId.value);
    if (panel) openPanel(panel);
    else ElMessage.warning(t("comparison.panelUnavailable"));
  } catch {
    ElMessage.error(t("comparison.error"));
  }
}
async function loadSeries() {
  const id = ++requestId;
  loadError.value = false;
  result.value = { start_date: null, end_date: null, series: [] };
  if (!codes.value.length) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const response = await getComparisonSeries(
      codes.value,
      rangeDates(range.value)
    );
    if (id !== requestId) return;
    result.value = response;
    if (!response.start_date || !response.end_date) {
      selectedDate.value = "";
    } else if (
      !selectedDate.value ||
      selectedDate.value < response.start_date ||
      selectedDate.value > response.end_date
    ) {
      selectedDate.value =
        response.series
          .flatMap(series => series.observations)
          .filter(point => point.status === "value" && point.value != null)
          .map(point => point.date)
          .sort()
          .at(-1) ?? response.end_date;
    }
  } catch {
    if (id === requestId) loadError.value = true;
  } finally {
    if (id === requestId) loading.value = false;
  }
}
function selectDate(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.value && input.validity.valid) selectedDate.value = input.value;
  else input.value = selectedDate.value;
}
function chooseRange(preset: ComparisonRange["preset"]) {
  if (preset === "custom") {
    const dates = rangeDates({ preset: "1y" });
    customDates.value ??= [dates.start_date!, dates.end_date!];
    range.value = {
      preset,
      start_date: customDates.value[0],
      end_date: customDates.value[1]
    };
  } else range.value = { preset };
}
function applyCustom() {
  if (customDates.value)
    range.value = {
      preset: "custom",
      start_date: customDates.value[0],
      end_date: customDates.value[1]
    };
}
function valueText(code: string) {
  const point = result.value.series
    .find(series => series.code === code)
    ?.observations.find(item => item.date === selectedDate.value);
  if (point?.status === "closed") return t("comparison.closed");
  if (!point || point.status !== "value" || point.value == null)
    return t("comparison.missing");
  return point.value.toLocaleString(locale.value, { maximumFractionDigits: 4 });
}
async function save(copy = false) {
  if (!canSave.value || saving.value) return;
  let nextName = name.value.trim();
  if (copy) {
    try {
      const answer = await ElMessageBox.prompt(
        t("comparison.copyName"),
        t("comparison.copy"),
        {
          inputValue: `${nextName} ${t("comparison.copySuffix")}`,
          inputValidator: value =>
            Boolean(value?.trim()) || t("comparison.nameRequired"),
          confirmButtonText: t("comparison.save"),
          cancelButtonText: t("comparison.cancel")
        }
      );
      nextName = answer.value.trim();
    } catch {
      return;
    }
  }
  const data = { ...definition.value, name: nextName };
  saving.value = true;
  try {
    const panel =
      !copy && activeId.value !== null
        ? await updateComparisonPanel(activeId.value, {
            ...data,
            version: activeVersion.value
          })
        : await createComparisonPanel(data);
    const index = panels.value.findIndex(item => item.id === panel.id);
    if (index < 0) panels.value.push(panel);
    else panels.value[index] = panel;
    openPanel(panel);
    ElMessage.success(t("comparison.saved"));
  } catch (error) {
    if ((error as { response?: { status: number } }).response?.status === 409)
      conflict.value = true;
    else ElMessage.error(t("comparison.saveError"));
  } finally {
    saving.value = false;
  }
}
async function initialize() {
  initializing.value = true;
  initError.value = false;
  try {
    const [catalog, saved] = await Promise.all([
      getComparisonIndicators(),
      getComparisonPanels()
    ]);
    indicators.value = catalog.items;
    panels.value = saved.items;
    const lastId = Number(localStorage.getItem(storageKey));
    openPanel(saved.items.find(panel => panel.id === lastId) ?? saved.items[0]);
    initializing.value = false;
    await loadSeries();
  } catch {
    initError.value = true;
  } finally {
    initializing.value = false;
  }
}
watch(
  () => [codes.value, range.value],
  () => {
    if (!initializing.value) loadSeries();
  },
  { deep: true }
);
onMounted(initialize);
</script>

<template>
  <main class="comparison-page">
    <header>
      <h1>{{ t("comparison.heading") }}</h1>
      <p>{{ t("comparison.sharedNote") }}</p>
    </header>
    <el-alert
      v-if="initError"
      type="error"
      :closable="false"
      :title="t('comparison.error')"
    >
      <el-button link @click="initialize">{{
        t("comparison.retry")
      }}</el-button>
    </el-alert>
    <el-skeleton v-else-if="initializing" :rows="12" animated />
    <template v-else>
      <section
        class="comparison-settings"
        :aria-label="t('comparison.settings')"
      >
        <div class="panel-row">
          <label
            >{{ t("comparison.panel") }}
            <el-select
              :model-value="activeId"
              :placeholder="t('comparison.draft')"
              :disabled="saving"
              @change="selectPanel"
            >
              <el-option
                v-for="panel in panels"
                :key="panel.id"
                :label="panel.name"
                :value="panel.id"
              />
            </el-select>
          </label>
          <el-button
            :disabled="saving || activeId === null"
            @click="selectPanel(null)"
            >{{ t("comparison.newPanel") }}</el-button
          >
          <el-button
            v-if="activeId !== null"
            :disabled="saving"
            @click="reloadLatest"
            >{{ t("comparison.reload") }}</el-button
          >
          <span class="draft-status">{{
            activeId === null
              ? t("comparison.draft")
              : dirty
                ? t("comparison.unsaved")
                : t("comparison.saved")
          }}</span>
        </div>
        <div class="panel-row">
          <label class="name-field"
            >{{ t("comparison.name")
            }}<el-input
              v-model="name"
              maxlength="100"
              :disabled="saving"
              :placeholder="t('comparison.namePlaceholder')"
          /></label>
          <el-button
            type="primary"
            :disabled="!canSave || saving"
            :loading="saving"
            @click="save(false)"
            >{{ t("comparison.save") }}</el-button
          >
          <el-button :disabled="!canSave || saving" @click="save(true)">{{
            t("comparison.copy")
          }}</el-button>
        </div>
        <el-alert
          v-if="conflict"
          type="warning"
          :closable="false"
          :title="t('comparison.conflict')"
        />
        <label class="indicator-field"
          >{{ t("comparison.indicators") }}
          <el-select
            :model-value="codes"
            multiple
            filterable
            :disabled="saving"
            :placeholder="t('comparison.selectIndicators')"
            @update:model-value="onCodesChange"
          >
            <el-option-group
              v-for="group in groups"
              :key="group"
              :label="group"
            >
              <el-option
                v-for="indicator in indicators.filter(
                  item => item.category === group
                )"
                :key="indicator.code"
                :label="`${indicator.name} · ${indicator.unit}`"
                :value="indicator.code"
                :disabled="unitDisabled(indicator)"
              />
            </el-option-group>
          </el-select>
        </label>
        <p class="hint">{{ t("comparison.unitLimit") }}</p>
      </section>
      <section class="comparison-figure">
        <div class="chart-controls">
          <el-radio-group
            :model-value="range.preset"
            :disabled="saving"
            @change="chooseRange"
          >
            <el-radio-button
              v-for="preset in ['all', '5y', '3y', '1y', 'custom'] as const"
              :key="preset"
              :value="preset"
              >{{ t(`comparison.ranges.${preset}`) }}</el-radio-button
            >
          </el-radio-group>
          <label class="date-field"
            >{{ t("comparison.date")
            }}<input
              :value="selectedDate"
              type="date"
              :min="result.start_date ?? undefined"
              :max="result.end_date ?? undefined"
              :disabled="loading || !hasRange"
              @change="selectDate"
          /></label>
        </div>
        <div v-if="range.preset === 'custom'" class="custom-range">
          <el-date-picker
            v-model="customDates"
            type="daterange"
            value-format="YYYY-MM-DD"
            :clearable="false"
            :disabled="saving"
            :disabled-date="
              date =>
                date.getTime() >
                new Date(`${shanghaiToday()}T23:59:59+08:00`).getTime()
            "
            @change="applyCustom"
          />
        </div>
        <p class="hint">{{ periodText }}</p>
        <el-alert
          v-if="loadError"
          type="error"
          :closable="false"
          :title="t('comparison.error')"
          ><el-button link @click="loadSeries">{{
            t("comparison.retry")
          }}</el-button></el-alert
        >
        <el-skeleton v-else-if="loading" :rows="10" animated />
        <template v-else-if="hasData">
          <ComparisonChart
            v-model:date="selectedDate"
            :result="result"
            :indicators="chosen"
          />
        </template>
        <el-empty v-else :description="t('comparison.empty')" />
        <div
          v-if="!loading && !loadError && hasRange"
          class="comparison-readout"
          role="status"
        >
          <time :datetime="selectedDate">{{ selectedDate }}</time>
          <span v-for="indicator in chosen" :key="indicator.code"
            >{{ indicator.name }}
            <strong>{{ valueText(indicator.code) }}</strong>
            <small>{{ indicator.unit }}</small></span
          >
        </div>
        <p class="hint">{{ t("comparison.chartNote") }}</p>
      </section>
    </template>
  </main>
</template>

<style scoped>
.comparison-page {
  max-width: 1440px;
  padding: 24px;
  margin: 0 auto;
  color: var(--el-text-color-primary);
}

h1 {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 600;
}

header p,
.hint {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.comparison-settings,
.comparison-figure {
  padding: 20px;
  margin-top: 20px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;
}

.panel-row,
.chart-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: end;
  margin-bottom: 16px;
}

label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.panel-row .el-select {
  width: 260px;
}

.name-field {
  width: 320px;
}

.indicator-field {
  margin-top: 16px;
}

.draft-status {
  align-self: center;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.chart-controls {
  align-items: center;
  justify-content: space-between;
}

.date-field {
  flex-direction: row;
  align-items: center;
}

.date-field input {
  padding: 6px 10px;
  color: var(--el-text-color-primary);
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color);
  border-radius: 4px;
}

.custom-range {
  margin-top: 12px;
}

.comparison-readout {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
  padding: 16px 0;
  font-size: 13px;
  border-top: 1px solid var(--el-border-color-light);
}

.comparison-readout strong {
  margin-left: 6px;
  font-variant-numeric: tabular-nums;
}

.comparison-readout small {
  color: var(--el-text-color-secondary);
}

@media (width <= 640px) {
  .comparison-page {
    padding: 12px;
  }

  .comparison-settings,
  .comparison-figure {
    padding: 12px;
  }

  .name-field {
    width: 100%;
  }

  .chart-controls {
    align-items: start;
  }

  .chart-controls :deep(.el-radio-button__inner) {
    padding: 8px;
  }
}
</style>
