<script setup>
import { computed, onMounted, ref } from 'vue'
import { Plus, Trash2 } from 'lucide-vue-next'

import { fetchAbuseOverview } from '../../services/abuseAlerts'
import { fetchManagedPlans } from '../../services/plans'

/**
 * 滥用预警：某个套餐在某条判定上用自己的阈值（后端 abuse_plan_overrides）。
 * 没单独设的套餐用上面的全局阈值；填 0 表示这个套餐不看这一条。
 * 判定的名称和单位取自预警概况接口，和「规则与试算」里显示的是同一份。
 */
const props = defineProps({
  modelValue: {
    type: Array,
    default: function createDefault() {
      return []
    },
  },
})

const emit = defineEmits(['update:modelValue'])

const MAX_ROWS = 500
const plans = ref([])
const rules = ref([])
const loadError = ref('')

onMounted(async function load() {
  try {
    const [planList, overview] = await Promise.all([fetchManagedPlans(), fetchAbuseOverview()])
    plans.value = planList.map(function toOption(plan) {
      return { value: Number(plan.id), label: plan.name || `套餐 #${plan.id}` }
    })
    rules.value = overview.rules
  } catch (error) {
    loadError.value = error?.message || '套餐或判定列表加载失败'
  }
})

const rows = computed(function rows() {
  return Array.isArray(props.modelValue) ? props.modelValue : []
})

const metricMeta = computed(function metricMeta() {
  const meta = {}
  rules.value.forEach(function eachRule(rule) {
    rule.metrics.forEach(function eachMetric(metric) {
      meta[metric.metric] = { label: metric.label, unit: metric.unit, globalText: metric.threshold_text || '不看', ruleEnable: rule.enable }
    })
  })
  return meta
})

function commit(next) {
  emit('update:modelValue', next)
}

function updateRow(index, patch) {
  commit(rows.value.map(function mapRow(row, i) {
    return i === index ? { ...row, ...patch } : row
  }))
}

function addRow() {
  if (rows.value.length >= MAX_ROWS) return
  commit([...rows.value, { planId: null, metric: '', value: 0 }])
}

function removeRow(index) {
  commit(rows.value.filter(function keep(_row, i) { return i !== index }))
}

function planLabel(planId) {
  return plans.value.find(function match(plan) { return plan.value === Number(planId) })?.label || (planId ? `套餐 #${planId}（已删除）` : '')
}

function hint(row) {
  const meta = metricMeta.value[row.metric]
  if (!row.planId || !row.metric) return '选好套餐和判定'
  if (isDuplicate(row)) return '这个套餐的这条判定填了两遍，保存时以后面的为准'
  if (!meta) return ''
  if (!meta.ruleEnable) return '这条规则的总开关关着，套餐阈值不生效'
  return Number(row.value) > 0 ? `其它套餐：${meta.globalText}` : `这个套餐不看这一条（其它套餐：${meta.globalText}）`
}

function isDuplicate(row) {
  return rows.value.filter(function same(other) {
    return Number(other.planId) === Number(row.planId) && other.metric === row.metric
  }).length > 1
}
</script>

<template>
  <div class="abuse-editor">
    <el-alert v-if="loadError" type="warning" :closable="false" :title="loadError" />
    <div v-if="rows.length" class="abuse-editor__list">
      <div v-for="(row, index) in rows" :key="index" class="abuse-editor__row">
        <el-select
          :model-value="row.planId || undefined"
          filterable
          placeholder="套餐"
          class="abuse-editor__plan"
          @update:model-value="updateRow(index, { planId: $event })"
        >
          <el-option v-if="row.planId && !plans.some((plan) => plan.value === Number(row.planId))" :label="planLabel(row.planId)" :value="Number(row.planId)" />
          <el-option v-for="plan in plans" :key="plan.value" :label="plan.label" :value="plan.value" />
        </el-select>
        <el-select
          :model-value="row.metric || undefined"
          filterable
          placeholder="判定"
          class="abuse-editor__metric"
          @update:model-value="updateRow(index, { metric: $event })"
        >
          <el-option-group v-for="rule in rules" :key="rule.rule" :label="rule.label">
            <el-option v-for="metric in rule.metrics" :key="metric.metric" :label="metric.label" :value="metric.metric" />
          </el-option-group>
        </el-select>
        <el-input-number
          :model-value="Number(row.value || 0)"
          :min="0"
          :max="100000000"
          :controls="false"
          class="abuse-editor__number"
          @update:model-value="updateRow(index, { value: $event ?? 0 })"
        />
        <span class="abuse-editor__unit">{{ metricMeta[row.metric]?.unit || '' }}</span>
        <span class="abuse-editor__hint" :class="{ 'is-warn': isDuplicate(row) }">{{ hint(row) }}</span>
        <el-button size="small" text type="danger" :icon="Trash2" @click="removeRow(index)">删除</el-button>
      </div>
    </div>
    <el-empty v-else description="没有单独设置，所有套餐都用上面的阈值" :image-size="60" />
    <div class="abuse-editor__footer">
      <el-button size="small" :icon="Plus" :disabled="rows.length >= MAX_ROWS" @click="addRow">添加一条</el-button>
      <span class="abuse-editor__tip">用户按当前的套餐判。例：试用套餐的「单日流量」设 20 GB，家庭套餐的「同时在线的来源网段」放宽到 10 个。</span>
    </div>
  </div>
</template>

<style scoped>
.abuse-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.abuse-editor__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.abuse-editor__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-fill-color-lighter);
  font-size: 13px;
}

.abuse-editor__plan {
  width: 190px;
}

.abuse-editor__metric {
  width: 300px;
}

.abuse-editor__number {
  width: 110px;
}

.abuse-editor__unit {
  min-width: 22px;
  color: var(--el-text-color-secondary);
}

.abuse-editor__hint {
  flex: 1;
  min-width: 160px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.abuse-editor__hint.is-warn {
  color: var(--el-color-warning);
}

.abuse-editor__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.abuse-editor__tip {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>
