<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from "vue";
import { ElMessageBox, type FormInstance, type FormRules } from "element-plus";
import { message } from "@/utils/message";
import {
  createStockInfo,
  deleteStockInfo,
  getStockInfoList,
  updateStockInfo,
  type SaveStockInfoRequest,
  type StockInfoItem
} from "@/api/stockInfo";

defineOptions({ name: "DashboardStockInfo" });

const initialForm: SaveStockInfoRequest = {
  name: "",
  ticker: null,
  currency: "CNY",
  current_price: null,
  valuation_low: 0,
  valuation_high: 0,
  valuation_floor: null,
  valuation_date: "",
  major_events: "",
  highlights: "",
  risks: ""
};

const searchName = ref("");
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const editingItem = ref<StockInfoItem>();
const items = ref<StockInfoItem[]>([]);
const formRef = ref<FormInstance>();
const form = reactive<SaveStockInfoRequest>({ ...initialForm });

const rules: FormRules<SaveStockInfoRequest> = {
  name: [{ required: true, message: "请输入个股名称", trigger: "blur" }],
  ticker: [
    {
      validator: (_rule, value: string | null, callback) => {
        if (value && !/^\d{6}\.(SH|SZ|BJ)$|^\d{4}\.HK$/.test(value)) {
          callback(new Error("请输入如 600089.SH 或 0700.HK 的交易代码"));
          return;
        }
        callback();
      },
      trigger: "blur"
    }
  ],
  valuation_low: [
    { required: true, message: "请输入合理股价下限", trigger: "blur" },
    {
      type: "number",
      min: 0.01,
      message: "股价下限必须大于 0",
      trigger: "blur"
    }
  ],
  valuation_high: [
    { required: true, message: "请输入合理股价上限", trigger: "blur" },
    {
      validator: (_rule, value: number, callback) => {
        if (value <= 0 || value < form.valuation_low) {
          callback(new Error("合理股价上限不能低于下限"));
          return;
        }
        callback();
      },
      trigger: "blur"
    }
  ],
  valuation_date: [
    { required: true, message: "请选择估值日期", trigger: "change" }
  ],
  current_price: [
    {
      validator: (_rule, value: number | null, callback) => {
        if (value !== null && value <= 0) {
          callback(new Error("当前股价必须大于 0"));
          return;
        }
        callback();
      },
      trigger: "blur"
    }
  ],
  valuation_floor: [
    {
      validator: (_rule, value: number | null, callback) => {
        if (value !== null && value <= 0) {
          callback(new Error("综合估值底部必须大于 0"));
          return;
        }
        callback();
      },
      trigger: "blur"
    }
  ]
};

function resetForm() {
  Object.assign(form, initialForm);
}

function formatValuation(item: StockInfoItem) {
  const unit = item.currency === "HKD" ? "港元/股" : "元/股";
  return `${item.valuation_low.toFixed(2)}–${item.valuation_high.toFixed(2)} ${unit}`;
}

function formatPrice(
  value: number | null,
  currency: StockInfoItem["currency"]
) {
  if (value === null) return "--";
  const unit = currency === "HKD" ? "港元/股" : "元/股";
  return `${value.toFixed(2)} ${unit}`;
}

async function loadData() {
  loading.value = true;
  try {
    const result = await getStockInfoList(searchName.value.trim() || undefined);
    items.value = result.items;
  } catch {
    items.value = [];
    message("个股信息加载失败，请稍后重试", { type: "error" });
  } finally {
    loading.value = false;
  }
}

async function openDialog(item?: StockInfoItem) {
  editingItem.value = item;
  Object.assign(form, item ?? initialForm);
  dialogVisible.value = true;
  await nextTick();
  formRef.value?.clearValidate();
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  saving.value = true;
  try {
    if (editingItem.value) {
      await updateStockInfo(editingItem.value.id, form);
      message("个股信息已更新", { type: "success" });
    } else {
      await createStockInfo(form);
      message("个股信息已新增", { type: "success" });
    }
    dialogVisible.value = false;
    await loadData();
  } catch {
    message("保存个股信息失败，请稍后重试", { type: "error" });
  } finally {
    saving.value = false;
  }
}

async function handleDelete(item: StockInfoItem) {
  try {
    await ElMessageBox.confirm(
      `确定删除「${item.name}」的个股研究记录吗？此操作不可恢复。`,
      "删除个股信息",
      {
        confirmButtonText: "删除",
        cancelButtonText: "取消",
        type: "warning"
      }
    );
  } catch {
    return;
  }

  try {
    await deleteStockInfo(item.id);
    message("个股信息已删除", { type: "success" });
    await loadData();
  } catch {
    message("删除个股信息失败，请稍后重试", { type: "error" });
  }
}

function handleDialogClosed() {
  editingItem.value = undefined;
  resetForm();
}

onMounted(loadData);
</script>

<template>
  <div class="p-4">
    <el-card shadow="never">
      <template #header>
        <div class="flex-bc flex-wrap gap-3">
          <span class="font-medium">个股信息</span>
          <div class="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-nowrap">
            <el-input
              v-model="searchName"
              clearable
              placeholder="搜索个股名称"
              style="width: min(260px, 100%)"
              @keyup.enter="loadData"
            />
            <el-button :loading="loading" @click="loadData">搜索</el-button>
            <el-button type="primary" @click="openDialog()">新增个股</el-button>
          </div>
        </div>
      </template>

      <el-table v-loading="loading" :data="items" border>
        <el-table-column prop="name" label="个股名称" min-width="130" />
        <el-table-column label="当前股价" min-width="130">
          <template #default="{ row }">
            {{ formatPrice(row.current_price, row.currency) }}
          </template>
        </el-table-column>
        <el-table-column label="合理股价" min-width="180">
          <template #default="{ row }">
            {{ formatValuation(row as StockInfoItem) }}
          </template>
        </el-table-column>
        <el-table-column label="综合估值底部" min-width="150">
          <template #default="{ row }">
            {{ formatPrice(row.valuation_floor, row.currency) }}
          </template>
        </el-table-column>
        <el-table-column label="20%安全边际" min-width="150">
          <template #default="{ row }">
            {{
              formatPrice(
                row.valuation_floor === null ? null : row.valuation_floor * 0.8,
                row.currency
              )
            }}
          </template>
        </el-table-column>
        <el-table-column label="25%安全边际" min-width="150">
          <template #default="{ row }">
            {{
              formatPrice(
                row.valuation_floor === null
                  ? null
                  : row.valuation_floor * 0.75,
                row.currency
              )
            }}
          </template>
        </el-table-column>
        <el-table-column prop="valuation_date" label="估值日期" width="120" />
        <el-table-column
          prop="major_events"
          label="大事件"
          min-width="180"
          show-overflow-tooltip
        />
        <el-table-column
          prop="highlights"
          label="看点"
          min-width="180"
          show-overflow-tooltip
        />
        <el-table-column
          prop="risks"
          label="风险点"
          min-width="180"
          show-overflow-tooltip
        />
        <el-table-column prop="updated_at" label="更新时间" min-width="170" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              @click="openDialog(row as StockInfoItem)"
            >
              编辑
            </el-button>
            <el-button
              link
              type="danger"
              @click="handleDelete(row as StockInfoItem)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty
        v-if="!loading && items.length === 0"
        description="暂无个股研究记录"
      />
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="editingItem ? '编辑个股信息' : '新增个股信息'"
      width="min(680px, 94vw)"
      @closed="handleDialogClosed"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
        <el-form-item label="个股名称" prop="name">
          <el-input v-model="form.name" placeholder="例如：特变电工" />
        </el-form-item>
        <el-form-item label="交易代码" prop="ticker">
          <el-input
            v-model.trim="form.ticker"
            placeholder="例如：600089.SH 或 0700.HK"
          />
        </el-form-item>
        <el-form-item label="币种" prop="currency">
          <el-select v-model="form.currency" class="w-full!">
            <el-option label="CNY 人民币" value="CNY" />
            <el-option label="HKD 港元" value="HKD" />
          </el-select>
        </el-form-item>
        <el-form-item label="当前股价" prop="current_price">
          <div class="flex w-full items-center gap-2">
            <el-input-number
              v-model="form.current_price"
              :min="0"
              :precision="2"
              :step="0.01"
              class="flex-1!"
              controls-position="right"
              placeholder="手工录入"
            />
            <span class="shrink-0">
              {{ form.currency === "HKD" ? "港元/股" : "元/股" }}
            </span>
          </div>
        </el-form-item>
        <el-form-item label="合理股价" required>
          <div class="flex w-full items-center gap-2">
            <el-form-item prop="valuation_low" class="mb-0! flex-1">
              <el-input-number
                v-model="form.valuation_low"
                :min="0"
                :precision="2"
                :step="0.01"
                class="w-full!"
                controls-position="right"
                placeholder="下限"
              />
            </el-form-item>
            <span>至</span>
            <el-form-item prop="valuation_high" class="mb-0! flex-1">
              <el-input-number
                v-model="form.valuation_high"
                :min="0"
                :precision="2"
                :step="0.01"
                class="w-full!"
                controls-position="right"
                placeholder="上限"
              />
            </el-form-item>
            <span class="shrink-0">
              {{ form.currency === "HKD" ? "港元/股" : "元/股" }}
            </span>
          </div>
        </el-form-item>
        <el-form-item label="综合估值底部" prop="valuation_floor">
          <div class="flex w-full items-center gap-2">
            <el-input-number
              v-model="form.valuation_floor"
              :min="0"
              :precision="2"
              :step="0.01"
              class="flex-1!"
              controls-position="right"
              placeholder="手工录入"
            />
            <span class="shrink-0">
              {{ form.currency === "HKD" ? "港元/股" : "元/股" }}
            </span>
          </div>
        </el-form-item>
        <el-form-item label="估值日期" prop="valuation_date">
          <el-date-picker
            v-model="form.valuation_date"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择估值日期"
            class="w-full!"
          />
        </el-form-item>
        <el-form-item label="大事件" prop="major_events">
          <el-input
            v-model="form.major_events"
            type="textarea"
            :rows="3"
            placeholder="记录关键事件"
          />
        </el-form-item>
        <el-form-item label="看点" prop="highlights">
          <el-input
            v-model="form.highlights"
            type="textarea"
            :rows="3"
            placeholder="记录核心看点"
          />
        </el-form-item>
        <el-form-item label="风险点" prop="risks">
          <el-input
            v-model="form.risks"
            type="textarea"
            :rows="3"
            placeholder="记录主要风险"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>
