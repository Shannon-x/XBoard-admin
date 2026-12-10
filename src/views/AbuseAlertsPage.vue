<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { RefreshCw, Search, Settings } from 'lucide-vue-next'
import SectionCard from '../components/common/SectionCard.vue'
import {
  ALERT_STATUS,
  ALERT_STATUS_OPTIONS,
  TRIAL_MULTIPLE_LABELS,
  createEmptyAbuseOverview,
  exemptAbuseUser,
  fetchAbuseAlerts,
  fetchAbuseExemptions,
  fetchAbuseOverview,
  handleAbuseAlerts,
  unexemptAbuseUser,
} from '../services/abuseAlerts'
import { toAccessLogs, toSettings, toUser } from '../utils/crossLink'
import { formatTimestamp } from '../utils/format'

const route = useRoute()
const router = useRouter()

const activeTab = ref('alerts')

// ===== 概况 =====
const overview = ref(createEmptyAbuseOverview())
const overviewLoaded = ref(false)
const overviewLoading = ref(false)
const overviewError = ref('')

async function loadOverview() {
  overviewLoading.value = true
  overviewError.value = ''
  try {
    overview.value = await fetchAbuseOverview()
    overviewLoaded.value = true
  } catch (error) {
    overviewError.value = error?.message || '加载预警状态失败'
  } finally {
    overviewLoading.value = false
  }
}

const statusAlert = computed(() => {
  if (!overviewLoaded.value) return null
  if (!overview.value.enable) {
    return {
      type: 'info',
      title: '滥用预警还没有开启。在系统设置的「滥用预警」里打开开关后，面板每 5 分钟检查一次。',
    }
  }
  if (!overview.value.accessLogRecording) {
    return {
      type: 'warning',
      title: '访问记录没有在记录，所以扫描、垃圾邮件、BT、高频连接、名单网站、多账号同源、挂机和「一天内的来源网段」没有数据。同时在线的来源网段、超出设备上限和流量异常照常检查，覆盖全部节点。',
    }
  }
  return null
})

const notifyText = computed(() => {
  const channels = []
  if (overview.value.notifyTelegram) channels.push('Telegram')
  if (overview.value.notifyEmail) channels.push('每日邮件')
  return channels.length ? channels.join('、') : '已关闭'
})

const ruleOptions = computed(() => overview.value.rules.map((rule) => ({ value: rule.rule, label: rule.label })))

// ===== 预警列表 =====
const filters = reactive({
  status: 'open',
  rule: '',
  user: '',
  range: [],
})
const alerts = ref([])
const alertsPagination = ref({ page: 1, pageSize: 20, total: 0 })
const alertsLoading = ref(false)
const alertsError = ref('')
const selectedAlerts = ref([])

async function loadAlerts() {
  const user = String(filters.user || '').trim()
  alertsLoading.value = true
  alertsError.value = ''
  try {
    const result = await fetchAbuseAlerts({
      status: filters.status,
      rule: filters.rule,
      userId: /^\d+$/.test(user) ? user : undefined,
      email: user && !/^\d+$/.test(user) ? user : undefined,
      from: filters.range?.[0],
      to: filters.range?.[1],
      page: alertsPagination.value.page,
      pageSize: alertsPagination.value.pageSize,
    })
    alerts.value = result.list
    alertsPagination.value = result.pagination
    selectedAlerts.value = []
  } catch (error) {
    alertsError.value = error?.message || '加载预警失败'
  } finally {
    alertsLoading.value = false
  }
}

function searchAlerts() {
  alertsPagination.value.page = 1
  loadAlerts()
}

function handleAlertsPage(page) {
  alertsPagination.value.page = page
  loadAlerts()
}

function handleSelectionChange(rows) {
  selectedAlerts.value = rows
}

function countText(item) {
  return `${item.name}（${item.count.toLocaleString()} 次）`
}

function userStateText(user) {
  if (!user) return ''
  const parts = []
  if (Number(user.online_count) > 0) parts.push(`当前在线 ${user.online_count} 个设备`)
  if (Number(user.device_limit) > 0) parts.push(`设备数上限 ${user.device_limit}`)
  if (Number(user.speed_limit) > 0) parts.push(`限速 ${user.speed_limit} Mbps`)
  return parts.join(' · ')
}

function timeText(alert) {
  const parts = [`首次 ${formatTimestamp(alert.firstAt)}`, `最近 ${formatTimestamp(alert.lastAt)}`]
  if (alert.notifiedAt) parts.push(`${formatTimestamp(alert.notifiedAt)} 推送过 Telegram`)
  return parts.join('，')
}

function handledText(alert) {
  if (alert.status === 0) return ''
  const parts = [ALERT_STATUS[alert.status]?.text || '']
  if (alert.handler?.email) parts.push(alert.handler.email)
  if (alert.handledAt) parts.push(formatTimestamp(alert.handledAt))
  return parts.join(' · ')
}

// ===== 处理：已处理 / 误报 / 重新打开 =====
const HANDLE_TITLES = {
  handled: '标记为已处理',
  false_alarm: '标记为误报',
  open: '重新打开',
}

async function changeStatus(rows, status) {
  const list = rows.filter(Boolean)
  if (!list.length) return

  let note
  if (status !== 'open') {
    try {
      const prompt = await ElMessageBox.prompt(
        list.length > 1 ? `共 ${list.length} 条预警。备注可以不填。` : '备注可以不填，例如已联系用户、已封禁、家庭多设备。',
        HANDLE_TITLES[status],
        {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          inputValue: list.length === 1 ? list[0].note : '',
          inputPlaceholder: '备注（最多 255 字）',
          inputValidator: (value) => String(value || '').length <= 255 || '备注最多 255 字',
        }
      )
      note = prompt.value || ''
    } catch (cancelled) {
      return
    }
  }

  try {
    const updated = await handleAbuseAlerts({ ids: list.map((row) => row.id), status, note })
    ElMessage.success(`${HANDLE_TITLES[status]}：${updated} 条`)
    await Promise.all([loadAlerts(), loadOverview()])
  } catch (error) {
    ElMessage.error(error?.message || '操作失败')
  }
}

// ===== 豁免 =====
const exemptDialog = reactive({
  visible: false,
  saving: false,
  userId: '',
  email: '',
  rule: '',
  ruleLabel: '',
  scope: 'rule',
  note: '',
})

function openExemptDialog(alert) {
  exemptDialog.userId = String(alert.userId)
  exemptDialog.email = alert.user?.email || ''
  exemptDialog.rule = alert.rule
  exemptDialog.ruleLabel = alert.ruleLabel
  exemptDialog.scope = 'rule'
  exemptDialog.note = ''
  exemptDialog.visible = true
}

async function submitExempt() {
  exemptDialog.saving = true
  try {
    const closed = await exemptAbuseUser({
      userId: exemptDialog.userId,
      rule: exemptDialog.scope === 'rule' ? exemptDialog.rule : '',
      note: exemptDialog.note,
    })
    ElMessage.success(closed ? `已加入豁免，${closed} 条未处理的预警标成了误报` : '已加入豁免')
    exemptDialog.visible = false
    exemptionsLoaded.value = false
    await Promise.all([loadAlerts(), loadOverview()])
  } catch (error) {
    ElMessage.error(error?.message || '加入豁免失败')
  } finally {
    exemptDialog.saving = false
  }
}

const exemptions = ref([])
const exemptionsPagination = ref({ page: 1, pageSize: 20, total: 0 })
const exemptionsLoading = ref(false)
const exemptionsLoaded = ref(false)
const exemptionsUserFilter = ref('')
const newExemption = reactive({ userId: '', rule: '', note: '', saving: false })

async function loadExemptions() {
  const user = exemptionsUserFilter.value.trim()
  exemptionsLoading.value = true
  try {
    const result = await fetchAbuseExemptions({
      userId: /^\d+$/.test(user) ? user : undefined,
      page: exemptionsPagination.value.page,
      pageSize: exemptionsPagination.value.pageSize,
    })
    exemptions.value = result.list
    exemptionsPagination.value = result.pagination
    exemptionsLoaded.value = true
  } catch (error) {
    ElMessage.error(error?.message || '加载豁免名单失败')
  } finally {
    exemptionsLoading.value = false
  }
}

function handleExemptionsPage(page) {
  exemptionsPagination.value.page = page
  loadExemptions()
}

async function addExemption() {
  const id = String(newExemption.userId).trim()
  if (!/^\d+$/.test(id)) {
    ElMessage.warning('请输入用户 ID')
    return
  }
  newExemption.saving = true
  try {
    const closed = await exemptAbuseUser({ userId: id, rule: newExemption.rule, note: newExemption.note })
    ElMessage.success(closed ? `已加入豁免，${closed} 条未处理的预警标成了误报` : '已加入豁免')
    newExemption.userId = ''
    newExemption.note = ''
    await Promise.all([loadExemptions(), loadOverview()])
    if (closed) loadAlerts()
  } catch (error) {
    ElMessage.error(error?.message || '加入豁免失败')
  } finally {
    newExemption.saving = false
  }
}

async function removeExemption(row) {
  try {
    await ElMessageBox.confirm(
      `取消后，用户 ${row.user?.email || row.userId} 再触发「${row.ruleLabel}」会重新预警。`,
      '取消豁免',
      { confirmButtonText: '取消豁免', cancelButtonText: '保留', type: 'warning' }
    )
  } catch (cancelled) {
    return
  }
  try {
    await unexemptAbuseUser({ userId: row.userId, rule: row.rule })
    ElMessage.success('已取消豁免')
    await loadExemptions()
    loadAlerts()
  } catch (error) {
    ElMessage.error(error?.message || '取消豁免失败')
  }
}

// ===== 规则与试算 =====
const trialMultiples = computed(() => overview.value.trial.multiples)

const trialRows = computed(() => {
  const trialByMetric = {}
  overview.value.trial.metrics.forEach((item) => {
    trialByMetric[item.metric] = item
  })
  const rows = []
  overview.value.rules.forEach((rule) => {
    rule.metrics.forEach((metric) => {
      rows.push({
        rule: rule.rule,
        ruleLabel: rule.label,
        ruleEnable: rule.enable,
        metric: metric.metric,
        label: metric.label,
        thresholdText: metric.threshold_text || '',
        needsAccessLog: Boolean(metric.needs_access_log),
        users: trialByMetric[metric.metric]?.users || {},
        planOverrides: metric.planOverrides || [],
        exemptNodes: rule.exemptNodes || [],
        // 名单是空的：这条规则没有东西可比
        emptyWatch: rule.rule === 'watch' && !overview.value.watchEntries,
      })
    })
  })
  return rows
})

function trialSpan({ row, columnIndex, rowIndex }) {
  if (columnIndex !== 0) return undefined
  const rows = trialRows.value
  if (rowIndex > 0 && rows[rowIndex - 1].rule === row.rule) return { rowspan: 0, colspan: 0 }
  let rowspan = 1
  while (rows[rowIndex + rowspan]?.rule === row.rule) rowspan += 1
  return { rowspan, colspan: 1 }
}

function trialUsers(row, multiple) {
  // 全局不看、也没有哪个套餐单独设过：没有人会命中
  if (!row.thresholdText && !row.planOverrides.length) return '--'
  return Number(row.users[String(multiple)] || 0).toLocaleString()
}

// ===== 页面 =====
function handleTabChange(name) {
  if (name === 'exemptions' && !exemptionsLoaded.value) loadExemptions()
}

function refreshAll() {
  loadOverview()
  loadAlerts()
  if (activeTab.value === 'exemptions') loadExemptions()
}

function applyRouteQuery() {
  const fromRoute = String(route.query.user_id || '')
  if (/^\d+$/.test(fromRoute)) {
    filters.user = fromRoute
    filters.status = 'all'
    activeTab.value = 'alerts'
  }
}

watch(
  () => route.query.user_id,
  () => {
    applyRouteQuery()
    searchAlerts()
  }
)

onMounted(() => {
  applyRouteQuery()
  loadOverview()
  loadAlerts()
})
</script>

<template>
  <section class="page-stack abuse-page">
    <SectionCard
      title="滥用预警"
      description="面板每 5 分钟检查一次账号共享、流量异常、扫描爆破、垃圾邮件、BT、高频连接、名单网站、多账号同源和挂机，命中阈值就在这里记一条并发通知。系统只预警，封禁和限速仍由你在用户管理里手动处理。每次查看和处理都会记入审计日志。"
    >
      <template #actions>
        <div class="abuse-actions">
          <el-button :icon="Settings" class="ghost-btn small" plain type="info" @click="router.push(toSettings('abuse'))">阈值和通知</el-button>
          <el-button :icon="RefreshCw" class="ghost-btn small" plain type="info" @click="refreshAll">刷新</el-button>
        </div>
      </template>

      <el-alert v-if="overviewError" type="error" :closable="false" :title="overviewError" class="abuse-alert" />
      <el-alert
        v-if="statusAlert"
        :type="statusAlert.type"
        :closable="false"
        :title="statusAlert.title"
        class="abuse-alert"
      >
        <el-button link type="primary" @click="router.push(toSettings(overview.enable ? 'accessLog' : 'abuse'))">去设置</el-button>
      </el-alert>

      <div v-loading="overviewLoading" class="abuse-metrics">
        <el-card class="metric-card metric-card--unified metric-card--compact" shadow="never">
          <span class="metric-label">未处理</span>
          <strong class="metric-value" :class="{ 'abuse-value--warn': overview.open }">{{ overview.open.toLocaleString() }}<small class="abuse-unit">条</small></strong>
          <span class="abuse-foot">{{ overview.enable ? '检查中' : '未开启' }}</span>
        </el-card>
        <el-card class="metric-card metric-card--unified metric-card--compact" shadow="never">
          <span class="metric-label">近 24 小时新增</span>
          <strong class="metric-value">{{ overview.new24h.toLocaleString() }}<small class="abuse-unit">条</small></strong>
          <span class="abuse-foot">涉及 {{ overview.users24h.toLocaleString() }} 个用户</span>
        </el-card>
        <el-card class="metric-card metric-card--unified metric-card--compact" shadow="never">
          <span class="metric-label">访问记录检查到</span>
          <strong class="metric-value abuse-value--text">{{ formatTimestamp(overview.lastScannedAt) }}</strong>
          <span class="abuse-foot">还有 {{ overview.unscannedBatches.toLocaleString() }} 批没检查</span>
        </el-card>
        <el-card class="metric-card metric-card--unified metric-card--compact" shadow="never">
          <span class="metric-label">通知</span>
          <strong class="metric-value abuse-value--text">{{ notifyText }}</strong>
          <span class="abuse-foot">Telegram 当场推，邮件每天 9:00 汇总</span>
        </el-card>
      </div>

      <el-tabs v-model="activeTab" @tab-change="handleTabChange">
        <el-tab-pane name="alerts" label="预警">
          <div class="abuse-form">
            <el-select v-model="filters.status" style="width: 120px" @change="searchAlerts">
              <el-option
                v-for="option in ALERT_STATUS_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
            <el-select v-model="filters.rule" clearable placeholder="全部规则" style="width: 180px" @change="searchAlerts">
              <el-option
                v-for="option in ruleOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
            <el-input
              v-model="filters.user"
              :prefix-icon="Search"
              clearable
              placeholder="用户 ID 或邮箱"
              style="width: 220px"
              @keyup.enter="searchAlerts"
              @clear="searchAlerts"
            />
            <el-date-picker
              v-model="filters.range"
              type="daterange"
              value-format="YYYY-MM-DD"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              @change="searchAlerts"
            />
            <el-button type="primary" :loading="alertsLoading" @click="searchAlerts">查询</el-button>
          </div>

          <div v-if="selectedAlerts.length" class="abuse-form abuse-batch">
            <span>已选 {{ selectedAlerts.length }} 条</span>
            <el-button size="small" type="success" plain @click="changeStatus(selectedAlerts, 'handled')">标记已处理</el-button>
            <el-button size="small" type="info" plain @click="changeStatus(selectedAlerts, 'false_alarm')">标记误报</el-button>
            <el-button size="small" plain @click="changeStatus(selectedAlerts, 'open')">重新打开</el-button>
          </div>

          <el-alert v-if="alertsError" type="error" :closable="false" :title="alertsError" class="abuse-alert" />

          <el-table
            v-loading="alertsLoading"
            :data="alerts"
            row-key="id"
            size="small"
            :empty-text="filters.status === 'open' ? '没有未处理的预警' : '没有符合条件的预警'"
            @selection-change="handleSelectionChange"
          >
            <el-table-column type="selection" width="40" />
            <el-table-column type="expand">
              <template #default="{ row }">
                <div class="abuse-evidence">
                  <div class="abuse-evidence__row">
                    <span class="abuse-evidence__label">命中的判定</span>
                    <div>
                      <div v-for="metric in row.metrics" :key="metric.metric">
                        {{ metric.label }}：<strong>{{ metric.value_text }}</strong>（阈值 {{ metric.threshold_text }}，{{ formatTimestamp(metric.at) }}）
                      </div>
                    </div>
                  </div>
                  <div v-if="row.evidenceNote" class="abuse-evidence__row">
                    <span class="abuse-evidence__label">说明</span>
                    <div>{{ row.evidenceNote }}</div>
                  </div>
                  <div v-if="row.nodes.length" class="abuse-evidence__row">
                    <span class="abuse-evidence__label">节点</span>
                    <div>{{ row.nodes.join('、') }}</div>
                  </div>
                  <div v-if="row.ports.length" class="abuse-evidence__row">
                    <span class="abuse-evidence__label">最常连的端口</span>
                    <div class="abuse-tags">
                      <el-tag v-for="item in row.ports" :key="item.name" size="small" type="info" effect="plain">{{ countText(item) }}</el-tag>
                    </div>
                  </div>
                  <div v-if="row.targets.length" class="abuse-evidence__row">
                    <span class="abuse-evidence__label">最常连的目标</span>
                    <div class="abuse-tags">
                      <el-tag v-for="item in row.targets" :key="item.name" size="small" type="info" effect="plain">{{ countText(item) }}</el-tag>
                    </div>
                  </div>
                  <div v-if="row.sources.length" class="abuse-evidence__row">
                    <span class="abuse-evidence__label">来源 IP</span>
                    <div class="abuse-tags">
                      <el-tag v-for="source in row.sources" :key="source" size="small" type="info" effect="plain">{{ source }}</el-tag>
                    </div>
                  </div>
                  <div class="abuse-evidence__row">
                    <span class="abuse-evidence__label">时间</span>
                    <div>{{ timeText(row) }}</div>
                  </div>
                  <div v-if="userStateText(row.user)" class="abuse-evidence__row">
                    <span class="abuse-evidence__label">用户现状</span>
                    <div>{{ userStateText(row.user) }}</div>
                  </div>
                  <div v-if="row.status !== 0 || row.note" class="abuse-evidence__row">
                    <span class="abuse-evidence__label">处理</span>
                    <div>{{ [handledText(row), row.note].filter(Boolean).join(' · ') }}</div>
                  </div>
                  <div class="abuse-evidence__row">
                    <span class="abuse-evidence__label">去处理</span>
                    <div class="abuse-links">
                      <el-button link type="primary" @click="router.push(toAccessLogs(row.userId, { from: row.dt, to: row.dt }))">查看当天的访问记录</el-button>
                      <el-button link type="primary" @click="router.push(toUser(row.userId, row.user?.email))">在用户管理里打开（封禁、限速）</el-button>
                    </div>
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="最近命中" width="132">
              <template #default="{ row }">{{ formatTimestamp(row.lastAt) }}</template>
            </el-table-column>
            <el-table-column label="用户" min-width="200">
              <template #default="{ row }">
                <el-link class="abuse-user" type="primary" @click="router.push(toUser(row.userId, row.user?.email))">
                  {{ row.user?.email || `用户 ${row.userId}` }}
                </el-link>
                <div class="abuse-sub">
                  ID {{ row.userId }}
                  <el-tag v-if="row.user?.banned" size="small" type="danger" effect="plain">已封禁</el-tag>
                  <el-tag v-if="row.exempt" size="small" type="info" effect="plain">已豁免</el-tag>
                  <el-tag v-if="!row.user" size="small" type="info" effect="plain">用户已删除</el-tag>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="规则" width="136">
              <template #default="{ row }">
                <el-tag size="small" type="warning" effect="plain">{{ row.ruleLabel }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="情况" min-width="240">
              <template #default="{ row }">
                <div>{{ row.summary }}</div>
                <div class="abuse-sub">
                  {{ row.when }}
                  <template v-if="row.metrics.length > 1"> · 另有 {{ row.metrics.length - 1 }} 条判定命中</template>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="80">
              <template #default="{ row }">
                <el-tag :type="ALERT_STATUS[row.status]?.type" size="small" effect="plain">{{ ALERT_STATUS[row.status]?.text }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="180">
              <template #default="{ row }">
                <template v-if="row.status === 0">
                  <el-button link type="success" @click="changeStatus([row], 'handled')">已处理</el-button>
                  <el-button link type="info" @click="changeStatus([row], 'false_alarm')">误报</el-button>
                </template>
                <el-button v-else link type="primary" @click="changeStatus([row], 'open')">重新打开</el-button>
                <el-button v-if="row.user && !row.exempt" link type="primary" @click="openExemptDialog(row)">豁免</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-if="alertsPagination.total > alertsPagination.pageSize"
            class="abuse-pagination"
            layout="prev, pager, next, total"
            :current-page="alertsPagination.page"
            :page-size="alertsPagination.pageSize"
            :total="alertsPagination.total"
            @current-change="handleAlertsPage"
          />
        </el-tab-pane>

        <el-tab-pane name="trial" label="规则与试算">
          <p class="abuse-hint abuse-hint--block">
            按最近 {{ overview.trial.days }} 天的数据算。默认阈值是估的，建议先开预警、关掉通知跑几天，看这张表调到合适再开通知。把阈值调低以后要再跑一两天，这张表才准。
          </p>
          <el-table
            v-loading="overviewLoading"
            :data="trialRows"
            :span-method="trialSpan"
            size="small"
            border
            empty-text="还没有数据"
          >
            <el-table-column label="规则" width="150">
              <template #default="{ row }">
                {{ row.ruleLabel }}
                <el-tag v-if="!row.ruleEnable" size="small" type="info" effect="plain">已关闭</el-tag>
                <div v-if="row.exemptNodes.length" class="abuse-sub">
                  不看的节点：{{ row.exemptNodes.map((node) => node.name || `#${node.id}`).join('、') }}
                </div>
              </template>
            </el-table-column>
            <el-table-column label="判定" min-width="230">
              <template #default="{ row }">
                {{ row.label }}
                <div class="abuse-sub">{{ row.needsAccessLog ? '来自访问记录，只覆盖 Rust 节点' : '全部节点' }}</div>
                <div v-if="row.planOverrides.length" class="abuse-overrides">
                  <el-tag v-for="item in row.planOverrides" :key="item.planId" size="small" type="info" effect="plain">
                    {{ item.planName || `套餐 #${item.planId}` }}：{{ item.text }}
                  </el-tag>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="当前阈值" width="104">
              <template #default="{ row }">
                {{ row.thresholdText || '不看' }}
                <div v-if="row.emptyWatch" class="abuse-sub">名单是空的</div>
              </template>
            </el-table-column>
            <el-table-column label="把阈值设成当前的几倍，会命中多少个用户" align="center">
              <el-table-column
                v-for="multiple in trialMultiples"
                :key="multiple"
                :label="TRIAL_MULTIPLE_LABELS[multiple] || `${multiple} 倍`"
                width="92"
                align="right"
              >
                <template #default="{ row }">
                  <span :class="{ 'abuse-cell--current': multiple === 1 }">{{ trialUsers(row, multiple) }}</span>
                </template>
              </el-table-column>
            </el-table-column>
          </el-table>
          <div class="abuse-form abuse-form--after">
            <el-button type="primary" plain @click="router.push(toSettings('abuse'))">去调整阈值</el-button>
            <span class="abuse-hint">数字是命中的用户数，每个人按自己套餐的阈值算。阈值填 0 表示不看这一条。判定下面的小标签是单独设了阈值的套餐，规则下面列的是不参与这条规则的节点，都在「去调整阈值」里改。</span>
          </div>
        </el-tab-pane>

        <el-tab-pane name="exemptions" label="豁免名单">
          <p class="abuse-hint abuse-hint--block">
            确认没有问题的用户可以加进来，之后不再对该用户预警。可以只豁免一条规则，例如家里设备多的用户只豁免「账号共享」。
          </p>
          <div class="abuse-form">
            <el-input v-model="newExemption.userId" clearable placeholder="用户 ID" style="width: 130px" />
            <el-select v-model="newExemption.rule" clearable placeholder="全部规则" style="width: 180px">
              <el-option
                v-for="option in ruleOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
            <el-input v-model="newExemption.note" clearable maxlength="255" placeholder="备注（可不填）" style="width: 260px" />
            <el-button type="primary" :loading="newExemption.saving" @click="addExemption">加入豁免</el-button>
          </div>
          <div class="abuse-form">
            <el-input
              v-model="exemptionsUserFilter"
              :prefix-icon="Search"
              clearable
              placeholder="按用户 ID 筛选"
              style="width: 180px"
              @keyup.enter="handleExemptionsPage(1)"
              @clear="handleExemptionsPage(1)"
            />
          </div>
          <el-table v-loading="exemptionsLoading" :data="exemptions" size="small" empty-text="还没有豁免">
            <el-table-column label="用户" min-width="220">
              <template #default="{ row }">
                <el-link type="primary" @click="router.push(toUser(row.userId, row.user?.email))">
                  {{ row.user?.email || `用户 ${row.userId}` }}
                </el-link>
                <div class="abuse-sub">ID {{ row.userId }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="ruleLabel" label="豁免的规则" width="170" />
            <el-table-column label="备注" min-width="200">
              <template #default="{ row }">{{ row.note || '--' }}</template>
            </el-table-column>
            <el-table-column label="操作人" min-width="180">
              <template #default="{ row }">{{ row.admin?.email || '--' }}</template>
            </el-table-column>
            <el-table-column label="时间" width="150">
              <template #default="{ row }">{{ formatTimestamp(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="" width="100">
              <template #default="{ row }">
                <el-button link type="danger" @click="removeExemption(row)">取消豁免</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-if="exemptionsPagination.total > exemptionsPagination.pageSize"
            class="abuse-pagination"
            layout="prev, pager, next, total"
            :current-page="exemptionsPagination.page"
            :page-size="exemptionsPagination.pageSize"
            :total="exemptionsPagination.total"
            @current-change="handleExemptionsPage"
          />
        </el-tab-pane>
      </el-tabs>
    </SectionCard>

    <el-dialog v-model="exemptDialog.visible" title="加入豁免" width="460px">
      <p class="abuse-dialog-text">
        之后不再对 {{ exemptDialog.email || `用户 ${exemptDialog.userId}` }} 预警，该用户在豁免范围内未处理的预警会标成误报。可以随时在「豁免名单」里取消。
      </p>
      <el-radio-group v-model="exemptDialog.scope" class="abuse-dialog-scope">
        <el-radio value="rule">只豁免「{{ exemptDialog.ruleLabel }}」</el-radio>
        <el-radio value="all">豁免全部规则</el-radio>
      </el-radio-group>
      <el-input v-model="exemptDialog.note" maxlength="255" placeholder="备注（可不填），例如家庭多设备、已核实" />
      <template #footer>
        <el-button @click="exemptDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="exemptDialog.saving" @click="submitExempt">加入豁免</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<style scoped>
.abuse-overrides {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  margin-top: 4px;
}

.abuse-actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.abuse-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

@media (max-width: 1100px) {
  .abuse-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .abuse-metrics {
    grid-template-columns: 1fr;
  }
}

.abuse-unit {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--el-text-color-secondary);
}

.abuse-foot {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.abuse-value--warn {
  color: var(--el-color-danger);
}

.abuse-value--text {
  font-size: 16px;
  line-height: 1.6;
}

.abuse-alert {
  margin-bottom: 12px;
}

.abuse-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.abuse-form--after {
  margin-top: 12px;
}

.abuse-batch {
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--el-fill-color-light);
  font-size: 13px;
}

.abuse-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.abuse-hint--block {
  margin: 0 0 12px;
  line-height: 1.7;
}

.abuse-sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.abuse-user {
  word-break: break-all;
}

.abuse-evidence {
  display: grid;
  gap: 8px;
  padding: 6px 12px 6px 92px;
  font-size: 13px;
  line-height: 1.7;
}

.abuse-evidence__row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  gap: 12px;
}

.abuse-evidence__label {
  color: var(--el-text-color-secondary);
}

.abuse-tags,
.abuse-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.abuse-cell--current {
  font-weight: 600;
}

.abuse-pagination {
  margin-top: 12px;
  justify-content: flex-end;
}

.abuse-dialog-text {
  margin: 0 0 12px;
  line-height: 1.7;
}

.abuse-dialog-scope {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin-bottom: 12px;
}

@media (max-width: 760px) {
  .abuse-page :deep(.section-head) {
    flex-wrap: wrap;
  }

  .abuse-actions {
    width: 100%;
  }

  .abuse-evidence {
    padding-left: 12px;
  }

  .abuse-evidence__row {
    grid-template-columns: 1fr;
    gap: 2px;
  }
}
</style>
