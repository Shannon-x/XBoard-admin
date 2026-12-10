<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { RefreshCw, Search } from 'lucide-vue-next'
import SectionCard from '../components/common/SectionCard.vue'
import BarChart from '../components/charts/BarChart.vue'
import ShareMeter from '../components/charts/ShareMeter.vue'
import Sparkline from '../components/charts/Sparkline.vue'
import { createEmptyNodeTrafficOverview, fetchNodeTrafficNode, fetchNodeTrafficOverview } from '../services/accessStats'
import { toAccessLogs, toUser } from '../utils/crossLink'
import { countDays, lastDays, today } from '../utils/dateRange'
import { formatBytes } from '../utils/format'

const route = useRoute()
const router = useRouter()

// ===== 日期范围：按天统计只留两个月 =====
const RANGE_OPTIONS = [
  { label: '今天', value: 1 },
  { label: '7 天', value: 7 },
  { label: '30 天', value: 30 },
  { label: '60 天', value: 60 },
  { label: '自定义', value: 'custom' },
]
const rangeKey = ref(7)
const customRange = ref([])

const range = computed(function range() {
  if (rangeKey.value === 'custom' && customRange.value?.length === 2) {
    return customRange.value
  }
  return lastDays(rangeKey.value === 'custom' ? 7 : rangeKey.value)
})
const rangeDays = computed(() => countDays(range.value[0], range.value[1]))
const rangeText = computed(() => (range.value[0] === range.value[1] ? range.value[0] : `${range.value[0]} 至 ${range.value[1]}`))

function disabledDate(date) {
  // 两个月以前的按天统计已经清掉了
  return date.getTime() > Date.now() || date.getTime() < Date.now() - 62 * 86400000
}

// ===== 全部节点 =====
const overview = ref(createEmptyNodeTrafficOverview())
const loading = ref(false)
const loaded = ref(false)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    overview.value = await fetchNodeTrafficOverview({ from: range.value[0], to: range.value[1] })
    loaded.value = true
  } catch (err) {
    error.value = err?.message || '加载节点流量失败'
  } finally {
    loading.value = false
  }
}

function count(value) {
  return Number(value || 0).toLocaleString()
}

/** 日均人数：过百就不带小数了 */
function avg(value) {
  const number = Number(value || 0)
  return number >= 100 ? Math.round(number).toLocaleString() : number.toLocaleString(undefined, { maximumFractionDigits: 1 })
}

function percent(ratio) {
  const value = Number(ratio) * 100
  if (!Number.isFinite(value) || value <= 0) return '0%'
  return value < 0.1 ? '<0.1%' : `${value.toFixed(1)}%`
}

/** 和上一段同样长的日期比：+12.3% / −4.0% / 新增 */
function changeText(change, previous) {
  if (change === null) return previous === null || previous === 0 ? '--' : ''
  const value = change * 100
  if (Math.abs(value) < 0.05) return '持平'
  return `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(Math.abs(value) >= 100 ? 0 : 1)}%`
}

const activeNodes = computed(() => overview.value.nodes.filter((item) => item.total > 0))
const totalChange = computed(function totalChange() {
  const { total, previous } = overview.value.total
  return previous > 0 ? (total - previous) / previous : null
})

const kpis = computed(function kpis() {
  const total = overview.value.total
  const top = activeNodes.value[0]
  return [
    {
      key: 'total',
      label: '全部节点流量',
      value: formatBytes(total.total),
      foot: totalChange.value === null
        ? `前 ${rangeDays.value} 天没有数据可比`
        : `比前 ${rangeDays.value} 天 ${changeText(totalChange.value, total.previous)}（${formatBytes(total.previous)}）`,
    },
    {
      key: 'updown',
      label: '下行 / 上行',
      value: formatBytes(total.d),
      foot: `上行 ${formatBytes(total.u)}`,
    },
    {
      key: 'nodes',
      label: '有流量的节点',
      value: `${count(activeNodes.value.length)} 个`,
      foot: `共 ${count(overview.value.nodes.filter((item) => !item.deleted).length)} 个节点`,
    },
    {
      key: 'top',
      label: '流量最大的节点',
      value: top ? top.name || `#${top.id}` : '--',
      foot: top ? `${formatBytes(top.total)}，占 ${percent(top.share)}` : '这段时间没有流量',
      text: true,
    },
  ]
})

const dailyItems = computed(function dailyItems() {
  return overview.value.days.map(function toItem(dt, index) {
    return {
      key: dt,
      label: dt.slice(5),
      title: dt === today() ? `${dt}（今天，还在累计）` : dt,
      value: overview.value.daily[index] || 0,
      partial: dt === today(),
    }
  })
})

// ===== 表格：搜索、隐藏没流量的节点 =====
const keyword = ref('')
const hideIdle = ref(true)

const rows = computed(function rows() {
  const word = keyword.value.trim().toLowerCase()
  return overview.value.nodes.filter(function keep(item) {
    if (hideIdle.value && item.total <= 0) return false
    if (!word) return true
    return item.name.toLowerCase().includes(word) || String(item.id) === word || item.type.toLowerCase().includes(word)
  })
})
const idleCount = computed(() => overview.value.nodes.filter((item) => item.total <= 0).length)

function sortBy(key) {
  return function compare(a, b) {
    return (a[key] ?? -Infinity) - (b[key] ?? -Infinity)
  }
}

// ===== 单个节点 =====
const detail = reactive({ visible: false, loading: false, error: '', row: null, data: null })

async function openNode(row) {
  detail.visible = true
  detail.row = row
  detail.data = null
  await loadNode()
}

async function loadNode() {
  if (!detail.row) return
  detail.loading = true
  detail.error = ''
  try {
    detail.data = await fetchNodeTrafficNode({ id: detail.row.id, from: range.value[0], to: range.value[1] })
  } catch (err) {
    detail.error = err?.message || '加载节点详情失败'
  } finally {
    detail.loading = false
  }
}

const nodeDailyItems = computed(function nodeDailyItems() {
  return (detail.data?.days || []).map(function toItem(day) {
    return {
      key: day.dt,
      label: day.dt.slice(5),
      title: day.dt === today() ? `${day.dt}（今天，还在累计）` : day.dt,
      value: day.u + day.d,
      partial: day.dt === today(),
      lines: [
        ['下行', formatBytes(day.d)],
        ['上行', formatBytes(day.u)],
      ],
    }
  })
})

const nodeHourItems = computed(function nodeHourItems() {
  return (detail.data?.hours || []).map(function toItem(hour) {
    return {
      key: hour.hour,
      label: `${hour.hour}`,
      title: `${String(hour.hour).padStart(2, '0')}:00 – ${String(hour.hour).padStart(2, '0')}:59`,
      value: hour.avgBytes,
      lines: [['用户', `${count(hour.avgUsers)} 人`]],
    }
  })
})

function seconds(value) {
  if (value === null || value === undefined) return '--'
  if (value < 60) return `${value} 秒`
  if (value < 3600) return `${Math.round(value / 6) / 10} 分钟`
  return `${Math.round(value / 360) / 10} 小时`
}

function handleRangeChange(value) {
  rangeKey.value = value
}

function applyCustomRange(value) {
  customRange.value = value || []
}

watch(range, () => {
  load()
  if (detail.visible) loadNode()
})

/** 从别的页面带着节点 ID 过来：列表加载完直接打开它 */
function openFromRoute() {
  const id = Number(route.query.node_id || 0)
  if (!id) return
  const row = overview.value.nodes.find((item) => item.id === id)
  if (row) openNode(row)
}

onMounted(async () => {
  await load()
  openFromRoute()
})
</script>

<template>
  <section class="page-stack traffic-page">
    <SectionCard
      title="节点流量"
      description="每个节点每天实际跑了多少流量（不乘倍率），V2bX 和 Rust 节点都有，来自节点的流量上报。按天的数据保留两个月。只有管理员能看，用户端看不到任何节点的流量。"
    >
      <template #actions>
        <el-button :icon="RefreshCw" class="ghost-btn small" plain type="info" :loading="loading" @click="load">刷新</el-button>
      </template>

      <div class="traffic-filters">
        <el-segmented :model-value="rangeKey" :options="RANGE_OPTIONS" @change="handleRangeChange" />
        <el-date-picker
          v-if="rangeKey === 'custom'"
          :model-value="customRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :disabled-date="disabledDate"
          unlink-panels
          style="width: 250px"
          @update:model-value="applyCustomRange"
        />
        <span class="traffic-hint">{{ rangeText }}</span>
      </div>

      <el-alert v-if="error" type="error" :closable="false" :title="error" class="traffic-alert" />

      <div v-loading="loading && !loaded" class="traffic-metrics">
        <el-card v-for="item in kpis" :key="item.key" class="metric-card metric-card--unified metric-card--compact" shadow="never">
          <span class="metric-label">{{ item.label }}</span>
          <strong class="metric-value" :class="{ 'traffic-value--text': item.text }">{{ item.value }}</strong>
          <span class="traffic-foot">{{ item.foot }}</span>
        </el-card>
      </div>

      <div v-if="rangeDays > 1" class="traffic-chart">
        <div class="traffic-chart__head">每天全部节点的流量</div>
        <BarChart :items="dailyItems" unit="bytes" :format-value="formatBytes" :aria-label="`每天全部节点的流量，${rangeText}`" />
      </div>

      <div class="traffic-filters">
        <el-input v-model="keyword" :prefix-icon="Search" clearable placeholder="搜节点名、ID 或协议" style="width: 240px" />
        <el-checkbox v-model="hideIdle">不显示没有流量的节点<template v-if="idleCount">（{{ idleCount }} 个）</template></el-checkbox>
      </div>

      <el-table
        v-loading="loading"
        :data="rows"
        size="small"
        row-key="id"
        empty-text="这段时间没有流量"
        :default-sort="{ prop: 'total', order: 'descending' }"
      >
        <el-table-column type="index" label="#" width="50" />
        <el-table-column label="节点" min-width="190">
          <template #default="{ row }">
            <el-link type="primary" @click="openNode(row)">{{ row.name || `#${row.id}` }}</el-link>
            <el-tag v-if="row.deleted" size="small" type="info" effect="plain" class="traffic-tag">已删除</el-tag>
            <el-tag v-else-if="!row.show" size="small" type="info" effect="plain" class="traffic-tag">未显示</el-tag>
            <div class="traffic-sub">
              #{{ row.id }}<template v-if="row.type"> · {{ row.type }}</template><template v-if="row.rate"> · {{ row.rate }} 倍</template>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="流量" prop="total" sortable :sort-method="sortBy('total')" width="150">
          <template #default="{ row }"><ShareMeter :ratio="row.share" :text="`${formatBytes(row.total)} · ${percent(row.share)}`" /></template>
        </el-table-column>
        <el-table-column label="下行 / 上行" prop="d" sortable :sort-method="sortBy('d')" width="130" align="right">
          <template #default="{ row }">
            {{ formatBytes(row.d) }}
            <div class="traffic-sub">上行 {{ formatBytes(row.u) }}</div>
          </template>
        </el-table-column>
        <el-table-column v-if="rangeDays > 1" label="日均" prop="avgDaily" sortable :sort-method="sortBy('avgDaily')" width="100" align="right">
          <template #default="{ row }">{{ formatBytes(row.avgDaily) }}</template>
        </el-table-column>
        <el-table-column :label="`比前 ${rangeDays} 天`" prop="change" sortable :sort-method="sortBy('change')" width="110" align="right">
          <template #default="{ row }">
            <template v-if="row.change !== null">{{ changeText(row.change, row.previous) }}</template>
            <span v-else-if="row.total > 0 && !row.previous" class="traffic-sub">之前没有</span>
            <span v-else class="traffic-sub">--</span>
          </template>
        </el-table-column>
        <el-table-column v-if="rangeDays > 1" label="走势" width="110">
          <template #default="{ row }"><Sparkline :values="row.series" :width="84" :label="`${row.name} 每天的流量走势`" /></template>
        </el-table-column>
        <el-table-column label="日均用户" prop="avgUsers" sortable :sort-method="sortBy('avgUsers')" width="104" align="right">
          <template #default="{ row }">
            <template v-if="row.avgUsers !== null">{{ avg(row.avgUsers) }}</template>
            <span v-else class="traffic-sub">--</span>
          </template>
        </el-table-column>
        <el-table-column label="在线" prop="online" sortable :sort-method="sortBy('online')" width="80" align="right">
          <template #default="{ row }">{{ row.deleted ? '--' : count(row.online) }}</template>
        </el-table-column>
      </el-table>
      <p class="traffic-hint traffic-hint--block">
        点节点名看它每天的流量、谁在用、访问了什么。流量是节点上报的实际字节数，倍率只影响给用户扣多少额度；「在线」是现在连着的人数。「日均用户」来自访问记录，只有 Rust 节点有；V2bX 节点这一列是空的。已删除但这段时间里还有流量的节点也列出来，合计才对得上。
      </p>
    </SectionCard>

    <el-drawer v-model="detail.visible" :title="detail.row ? `${detail.row.name || '#' + detail.row.id} · ${rangeText}` : ''" size="720px">
      <div v-loading="detail.loading" class="traffic-detail">
        <el-alert v-if="detail.error" type="error" :closable="false" :title="detail.error" class="traffic-alert" />
        <template v-if="detail.data">
          <div class="traffic-detail__facts">
            <span>#{{ detail.row.id }}</span>
            <span v-if="detail.row.type">{{ detail.row.type }}</span>
            <span v-if="detail.row.rate">{{ detail.row.rate }} 倍</span>
            <span>合计 {{ formatBytes(detail.row.total) }}（下行 {{ formatBytes(detail.row.d) }} · 上行 {{ formatBytes(detail.row.u) }}）</span>
            <span>占全部节点 {{ percent(detail.row.share) }}</span>
          </div>

          <div v-if="rangeDays > 1" class="traffic-chart">
            <div class="traffic-chart__head">这个节点每天的流量</div>
            <BarChart :items="nodeDailyItems" unit="bytes" :format-value="formatBytes" :height="190" :aria-label="`${detail.row.name} 每天的流量`" />
          </div>

          <el-alert
            v-if="!detail.data.accessLog"
            type="info"
            :closable="false"
            title="这个节点在这段时间里没有访问记录（V2bX 节点，或者访问记录还没开、还没汇总），所以看不到是谁在用、访问了什么。"
            class="traffic-alert"
          />

          <template v-else>
            <div v-if="detail.data.quality" class="traffic-detail__quality">
              <div><span>日均用户</span><strong>{{ avg(detail.data.quality.avgUsers) }}</strong></div>
              <div><span>连接数</span><strong>{{ count(detail.data.quality.conns) }}</strong></div>
              <div><span>UDP 占比</span><strong>{{ percent(detail.data.quality.udpRatio) }}</strong></div>
              <div><span>无回应</span><strong>{{ percent(detail.data.quality.silentRatio) }}</strong></div>
              <div><span>连接时长（一半不到）</span><strong>{{ seconds(detail.data.quality.p50Seconds) }}</strong></div>
            </div>

            <h4 class="traffic-detail__title">流量最大的用户</h4>
            <el-table :data="detail.data.users" size="small" empty-text="没有数据">
              <el-table-column type="index" label="#" width="46" />
              <el-table-column label="用户" min-width="200">
                <template #default="{ row }">
                  <el-link type="primary" @click="router.push(toUser(row.userId, row.email))">{{ row.email || `#${row.userId}` }}</el-link>
                  <div class="traffic-sub">#{{ row.userId }}<template v-if="rangeDays > 1"> · {{ row.days }} 天</template></div>
                </template>
              </el-table-column>
              <el-table-column label="流量" width="100" align="right">
                <template #default="{ row }">{{ formatBytes(row.bytes) }}</template>
              </el-table-column>
              <el-table-column label="上行" width="100" align="right">
                <template #default="{ row }">{{ formatBytes(row.up) }}</template>
              </el-table-column>
              <el-table-column label="记录数" width="90" align="right">
                <template #default="{ row }">{{ count(row.records) }}</template>
              </el-table-column>
              <el-table-column label="" width="90">
                <template #default="{ row }">
                  <el-button link type="primary" @click="router.push(toAccessLogs(row.userId, { from: range[0], to: range[1] }))">访问记录</el-button>
                </template>
              </el-table-column>
            </el-table>

            <h4 class="traffic-detail__title">流量最大的站点</h4>
            <el-table :data="detail.data.sites" size="small" empty-text="没有数据">
              <el-table-column type="index" label="#" width="46" />
              <el-table-column label="站点" min-width="200">
                <template #default="{ row }">
                  {{ row.name === '(other)' ? `其它 ${count(row.sites)} 个站点` : row.name }}
                  <el-tag v-if="row.label" size="small" type="info" effect="plain" class="traffic-tag">{{ row.label }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="流量" width="150">
                <template #default="{ row }"><ShareMeter :ratio="row.share" :text="`${formatBytes(row.bytes)} · ${percent(row.share)}`" /></template>
              </el-table-column>
              <el-table-column label="连接数" width="100" align="right">
                <template #default="{ row }">{{ count(row.conns) }}</template>
              </el-table-column>
              <el-table-column label="日均用户" width="100" align="right">
                <template #default="{ row }">{{ avg(row.avgUsers) }}</template>
              </el-table-column>
            </el-table>

            <div class="traffic-chart traffic-chart--after">
              <div class="traffic-chart__head">一天里各小时的平均流量（面板时区）</div>
              <BarChart :items="nodeHourItems" unit="bytes" :format-value="formatBytes" :height="170" :label-width="26" :aria-label="`${detail.row.name} 各小时的平均流量`" />
            </div>
          </template>
          <p class="traffic-hint traffic-hint--block">上面的合计和每天的柱子来自流量上报；用户、站点和时段来自访问记录，两边的数会差一点（访问记录只记连上的连接，批次也可能晚到几分钟）。</p>
        </template>
      </div>
    </el-drawer>
  </section>
</template>

<style scoped>
/* 排行表行多，比全站默认的行距收紧一些 */
.traffic-page :deep(.el-table td.el-table__cell),
.traffic-detail :deep(.el-table td.el-table__cell) {
  padding: 9px 0;
}

.traffic-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-bottom: 14px;
}

.traffic-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.traffic-hint--block {
  margin: 10px 0 0;
  line-height: 1.7;
}

.traffic-alert {
  margin-bottom: 12px;
}

.traffic-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

@media (max-width: 1100px) {
  .traffic-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .traffic-metrics {
    grid-template-columns: 1fr;
  }
}

.traffic-value--text {
  font-size: 18px;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.traffic-foot {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.traffic-chart {
  margin-bottom: 18px;
  padding: 14px 16px 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--panel-raised);
}

.traffic-chart--after {
  margin-top: 18px;
  margin-bottom: 0;
}

.traffic-chart__head {
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.traffic-sub {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.traffic-tag {
  margin-left: 6px;
}

.traffic-detail {
  min-height: 200px;
}

.traffic-detail__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-bottom: 14px;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.traffic-detail__quality {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 6px;
}

.traffic-detail__quality div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.traffic-detail__quality span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.traffic-detail__quality strong {
  font-size: 15px;
}

.traffic-detail__title {
  margin: 18px 0 8px;
  font-size: 14px;
}
</style>
