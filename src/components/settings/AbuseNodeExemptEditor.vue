<script setup>
import { computed, onMounted, ref } from 'vue'
import { Plus, Trash2 } from 'lucide-vue-next'

import { fetchAbuseOverview } from '../../services/abuseAlerts'
import { fetchManagedNodes } from '../../services/nodes'

/**
 * 滥用预警：某个节点上的连接不参与某几条规则（后端 abuse_node_exempt）。
 * 比如允许 BT 的节点不看 P2P、落地在家宽的节点不看账号共享。
 * 只有数据里带节点的规则能豁免，可选的规则取自预警概况接口。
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
const nodes = ref([])
const rules = ref([])
const loadError = ref('')

onMounted(async function load() {
  try {
    const [nodeResult, overview] = await Promise.all([fetchManagedNodes({ page: 1, limit: 2000 }), fetchAbuseOverview()])
    nodes.value = nodeResult.list.map(function toOption(node) {
      return { value: Number(node.id), label: `${node.name || '节点'}（#${node.id}${node.type ? ' · ' + node.type : ''}）` }
    })
    rules.value = overview.rules
      .filter(function exemptable(rule) { return rule.nodeExemptable })
      .map(function toOption(rule) { return { value: rule.rule, label: rule.label } })
  } catch (error) {
    loadError.value = error?.message || '节点或规则列表加载失败'
  }
})

const rows = computed(function rows() {
  return Array.isArray(props.modelValue) ? props.modelValue : []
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
  commit([...rows.value, { nodeId: null, rules: [] }])
}

function removeRow(index) {
  commit(rows.value.filter(function keep(_row, i) { return i !== index }))
}

function isDuplicate(row) {
  return row.nodeId && rows.value.filter(function same(other) { return Number(other.nodeId) === Number(row.nodeId) }).length > 1
}
</script>

<template>
  <div class="abuse-editor">
    <el-alert v-if="loadError" type="warning" :closable="false" :title="loadError" />
    <div v-if="rows.length" class="abuse-editor__list">
      <div v-for="(row, index) in rows" :key="index" class="abuse-editor__row">
        <el-select
          :model-value="row.nodeId || undefined"
          filterable
          placeholder="节点"
          class="abuse-editor__node"
          @update:model-value="updateRow(index, { nodeId: $event })"
        >
          <el-option v-if="row.nodeId && !nodes.some((node) => node.value === Number(row.nodeId))" :label="`节点 #${row.nodeId}（已删除）`" :value="Number(row.nodeId)" />
          <el-option v-for="node in nodes" :key="node.value" :label="node.label" :value="node.value" />
        </el-select>
        <span>不看</span>
        <el-select
          :model-value="row.rules"
          multiple
          collapse-tags
          collapse-tags-tooltip
          :max-collapse-tags="3"
          placeholder="选规则"
          class="abuse-editor__rules"
          @update:model-value="updateRow(index, { rules: $event })"
        >
          <el-option v-for="rule in rules" :key="rule.value" :label="rule.label" :value="rule.value" />
        </el-select>
        <span class="abuse-editor__hint" :class="{ 'is-warn': isDuplicate(row) }">
          {{ isDuplicate(row) ? '这个节点填了两遍，保存时以后面的为准' : (!row.nodeId || !row.rules.length ? '选好节点和规则' : '') }}
        </span>
        <el-button size="small" text type="danger" :icon="Trash2" @click="removeRow(index)">删除</el-button>
      </div>
    </div>
    <el-empty v-else description="没有豁免，所有节点都参与全部规则" :image-size="60" />
    <div class="abuse-editor__footer">
      <el-button size="small" :icon="Plus" :disabled="rows.length >= MAX_ROWS" @click="addRow">添加一个节点</el-button>
      <span class="abuse-editor__tip">流量异常、多账号同源、挂机是按天、不分节点算的，不能按节点豁免。</span>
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

.abuse-editor__node {
  width: 280px;
}

.abuse-editor__rules {
  width: 340px;
}

.abuse-editor__hint {
  flex: 1;
  min-width: 120px;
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
