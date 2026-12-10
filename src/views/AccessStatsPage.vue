<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { RefreshCw, Search } from 'lucide-vue-next'
import MoreRows from '../components/common/MoreRows.vue'
import SectionCard from '../components/common/SectionCard.vue'
import BarChart from '../components/charts/BarChart.vue'
import ShareMeter from '../components/charts/ShareMeter.vue'
import {
  RANK_SORT_OPTIONS,
  USER_SORT_OPTIONS,
  createEmptyAccessStatOverview,
  fetchAccessStatHours,
  fetchAccessStatNodes,
  fetchAccessStatOverview,
  fetchAccessStatRank,
  fetchAccessStatSiteUsers,
  fetchAccessStatUsers,
} from '../services/accessStats'
import { toAbuseAlerts, toAccessLogs, toNodeTraffic, toSettings, toUser } from '../utils/crossLink'
import { countDays, lastDays, today } from '../utils/dateRange'
import { formatBytes, formatTimestamp } from '../utils/format'

const route = useRoute()
const router = useRouter()

// ===== 筛选：日期范围、节点 =====
const RANGE_OPTIONS = [
  { label: '今天', value: 1 },
  { label: '7 天', value: 7 },
  { label: '30 天', value: 30 },
  { label: '自定义', value: 'custom' },
]
const rangeKey = ref(7)
const customRange = ref([])
const node = ref('')

const range = computed(function range() {
  if (rangeKey.value === 'custom' && customRange.value?.length === 2) {
    return customRange.value
  }
  return lastDays(rangeKey.value === 'custom' ? 7 : rangeKey.value)
})
const rangeDays = computed(() => countDays(range.value[0], range.value[1]))
const rangeText = computed(() => (range.value[0] === range.value[1] ? range.value[0] : `${range.value[0]} 至 ${range.value[1]}`))

// ===== 概况 =====
const overview = ref(createEmptyAccessStatOverview())
const overviewLoading = ref(false)
const overviewLoaded = ref(false)
const overviewError = ref('')

async function loadOverview() {
  overviewLoading.value = true
  overviewError.value = ''
  try {
    overview.value = await fetchAccessStatOverview({ from: range.value[0], to: range.value[1], node: node.value })
    overviewLoaded.value = true
  } catch (error) {
    overviewError.value = error?.message || '加载访问分析失败'
  } finally {
    overviewLoading.value = false
  }
}

const nodeOptions = computed(() => overview.value.nodes.map((item) => ({ value: item.node, label: item.name ? `${item.name}（${item.node}）` : item.node })))
const nodeName = computed(() => nodeOptions.value.find((item) => item.value === node.value)?.label || node.value)
const hasData = computed(() => overview.value.days.length > 0)
const neverRolled = computed(() => overviewLoaded.value && !overview.value.rollup.lastRolledAt)

function percent(ratio, digits = 1) {
  const value = Number(ratio) * 100
  if (!Number.isFinite(value) || value <= 0) return '0%'
  return value < 0.1 ? '<0.1%' : `${value.toFixed(value >= 10 ? Math.min(digits, 1) : digits)}%`
}

function count(value) {
  return Number(value || 0).toLocaleString()
}

/** 日均人数：过百就不带小数了 */
function avg(value) {
  const number = Number(value || 0)
  return number >= 100 ? Math.round(number).toLocaleString() : number.toLocaleString(undefined, { maximumFractionDigits: 1 })
}

function seconds(value) {
  if (value === null || value === undefined) return '--'
  if (value < 60) return `${value} 秒`
  if (value < 3600) return `${Math.round(value / 6) / 10} 分钟`
  return `${Math.round(value / 360) / 10} 小时`
}

const kpis = computed(function kpis() {
  const total = overview.value.total
  const single = rangeDays.value === 1
  return [
    {
      key: 'bytes',
      label: '流量',
      value: formatBytes(total.up + total.down),
      foot: `上行 ${formatBytes(total.up)} · 下行 ${formatBytes(total.down)}`,
    },
    {
      key: 'conns',
      label: '连接数',
      value: count(total.conns),
      foot: single || !total.days ? '只数已经结束的连接' : `日均 ${count(Math.round(total.conns / total.days))} 条`,
    },
    {
      key: 'users',
      label: single ? '活跃用户' : '日均活跃用户',
      value: count(single ? total.maxUsers : total.avgUsers),
      foot: single ? '当天用过 Rust 节点的用户' : `单日最多 ${count(total.maxUsers)} 人`,
    },
    {
      key: 'silent',
      label: '无回应的连接',
      value: total.conns ? percent(total.silent / total.conns) : '0%',
      foot: `${count(total.silent)} 条：连上以后没收到任何数据`,
    },
  ]
})

// ===== 每天的走势 =====
const DAILY_METRICS = [
  { label: '流量', value: 'bytes' },
  { label: '连接数', value: 'conns' },
  { label: '用户数', value: 'users' },
]
const dailyMetric = ref('bytes')
const dailyItems = computed(function dailyItems() {
  return overview.value.days.map(function toItem(day) {
    const value = dailyMetric.value === 'bytes' ? day.up + day.down : day[dailyMetric.value]
    return {
      key: day.dt,
      label: day.dt.slice(5),
      title: day.dt === today() ? `${day.dt}（今天，还在累计）` : day.dt,
      value,
      partial: day.dt === today(),
      lines: [
        ['流量', formatBytes(day.up + day.down)],
        ['连接', `${count(day.conns)} 条`],
        ['用户', `${count(day.users)} 人`],
        ['站点', `${count(day.sites)} 个`],
      ].filter((line) => line[0] !== DAILY_METRICS.find((m) => m.value === dailyMetric.value)?.label.slice(0, 2)),
    }
  })
})
const dailyFormat = computed(() => (dailyMetric.value === 'bytes' ? formatBytes : (value) => `${count(value)} ${dailyMetric.value === 'users' ? '人' : '条'}`))

// ===== 各个排行（切到哪个标签页才加载哪个） =====
const TABS = ['site', 'service', 'node', 'outbound', 'port', 'hour', 'user', 'net']
const activeTab = ref(TABS.includes(String(route.query.tab)) ? String(route.query.tab) : 'site')

function createList() {
  return reactive({ loading: false, error: '', key: '', items: [], total: { conns: 0, up: 0, down: 0, silent: 0 } })
}
const lists = { site: createList(), service: createList(), node: createList(), outbound: createList(), port: createList(), hour: createList(), user: createList(), net: createList() }
const siteSort = ref('traffic')
const siteSearch = ref('')
const portSort = ref('traffic')
// 排行表先显示这么多行，剩下的点「再显示」
const PAGE = 30
const shown = reactive({ site: PAGE, service: PAGE, node: PAGE, outbound: PAGE, port: PAGE, user: PAGE, net: PAGE })
function visible(tab) {
  return lists[tab].items.slice(0, shown[tab])
}
const userSort = ref('traffic')
const userFilter = ref('')

/** 这个标签页的数据由哪些条件决定：条件没变就不重新取 */
function tabKey(tab) {
  const base = `${range.value[0]}|${range.value[1]}`
  if (tab === 'site') return `${base}|${node.value}|${siteSort.value}|${siteSearch.value.trim()}`
  if (tab === 'outbound' || tab === 'hour') return `${base}|${node.value}`
  if (tab === 'port') return `${base}|${portSort.value}`
  if (tab === 'user') return `${base}|${userSort.value}|${userFilter.value.trim()}`
  return base
}

async function loadTab(tab, force = false) {
  const state = lists[tab]
  const key = tabKey(tab)
  if (!force && state.key === key) return
  const [from, to] = range.value
  state.loading = true
  state.error = ''
  try {
    if (tab === 'node') {
      state.items = await fetchAccessStatNodes({ from, to })
    } else if (tab === 'hour') {
      state.items = await fetchAccessStatHours({ from, to, node: node.value })
    } else if (tab === 'user') {
      const filter = userFilter.value.trim()
      state.items = await fetchAccessStatUsers({ from, to, sort: userSort.value, limit: 100, userId: /^\d+$/.test(filter) ? filter : undefined })
    } else {
      const result = await fetchAccessStatRank({
        kind: tab,
        from,
        to,
        node: tab === 'site' || tab === 'outbound' ? node.value : undefined,
        sort: tab === 'site' ? siteSort.value : tab === 'port' ? portSort.value : tab === 'net' ? 'users' : 'traffic',
        limit: tab === 'site' ? 200 : 100,
        search: tab === 'site' ? siteSearch.value : undefined,
      })
      state.items = result.items
      state.total = result.total
    }
    state.key = key
    if (tab in shown) shown[tab] = PAGE
  } catch (error) {
    state.error = error?.message || '加载失败'
  } finally {
    state.loading = false
  }
}

function reload(force = false) {
  loadOverview()
  loadTab(activeTab.value, force)
}

watch([range, node], () => reload())
watch(activeTab, (tab) => loadTab(tab))
watch([siteSort], () => loadTab('site'))
watch([userSort], () => loadTab('user'))
watch([portSort], () => loadTab('port'))

function handleRangeChange(value) {
  rangeKey.value = value
}

function applyCustomRange(value) {
  customRange.value = value || []
}

// ===== 名称的写法 =====
const SPECIAL_NAMES = {
  '(other)': '其它',
  '(empty)': '（没有目标名）',
  '(redacted)': '（不是合法域名的目标）',
  '(未归类)': '未归类',
  '-': '（没写出站）',
}
const PORT_NAMES = {
  21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 80: 'HTTP', 110: 'POP3', 123: 'NTP', 143: 'IMAP', 443: 'HTTPS',
  465: 'SMTPS', 587: 'SMTP', 853: 'DoT', 993: 'IMAPS', 995: 'POP3S', 1935: 'RTMP', 3389: '远程桌面', 3478: 'STUN', 5222: 'XMPP', 5228: 'Google 推送',
  8080: 'HTTP', 8443: 'HTTPS',
}

function displayName(row) {
  if (row.name === '(other)') {
    if (row.sites) return `其它 ${count(row.sites)} 个站点`
    if (row.ports) return `其它 ${count(row.ports)} 个端口`
  }
  return SPECIAL_NAMES[row.name] || row.name
}

function isSpecial(row) {
  return Boolean(SPECIAL_NAMES[row.name])
}

// ===== 站点 → 谁在用 =====
const siteDialog = reactive({ visible: false, site: '', loading: false, error: '', users: [] })

async function openSiteUsers(row) {
  siteDialog.visible = true
  siteDialog.site = row.name
  siteDialog.loading = true
  siteDialog.error = ''
  siteDialog.users = []
  try {
    siteDialog.users = await fetchAccessStatSiteUsers({ site: row.name, from: range.value[0], to: range.value[1] })
  } catch (error) {
    siteDialog.error = error?.message || '加载失败'
  } finally {
    siteDialog.loading = false
  }
}

function openUserLogs(userId, host) {
  siteDialog.visible = false
  // 目标是网段（203.0.113.0/24）时不带过滤：明细按「目标包含」匹配，网段写法匹配不上
  const filter = host && !host.includes('/') && !host.startsWith('(') ? host : undefined
  router.push(toAccessLogs(userId, { from: range.value[0], to: range.value[1], host: filter }))
}

// ===== 时段 =====
const HOUR_METRICS = [
  { label: '流量', value: 'avgBytes' },
  { label: '用户数', value: 'avgUsers' },
  { label: '连接数', value: 'avgConns' },
]
const hourMetric = ref('avgBytes')
const hourItems = computed(function hourItems() {
  return lists.hour.items.map(function toItem(hour) {
    return {
      key: hour.hour,
      label: `${hour.hour}`,
      title: `${String(hour.hour).padStart(2, '0')}:00 – ${String(hour.hour).padStart(2, '0')}:59`,
      value: hour[hourMetric.value],
      lines: [
        ['流量', formatBytes(hour.avgBytes)],
        ['用户', `${count(hour.avgUsers)} 人（最多 ${count(hour.maxUsers)}）`],
        ['连接', `${count(hour.avgConns)} 条`],
      ],
    }
  })
})
const hourFormat = computed(() => (hourMetric.value === 'avgBytes' ? formatBytes : (value) => `${count(value)} ${hourMetric.value === 'avgUsers' ? '人' : '条'}`))

onMounted(() => reload())
</script>

<template>
  <section class="page-stack stat-page">
    <SectionCard
      title="访问分析"
      description="全站用户访问什么网站最多、各节点和出站的连接质量、时段、用户和共用来源的排行。数据来自 Rust 节点的访问记录，面板定时汇总：白天约每 15 分钟一次，当天数据多了以后间隔会自动拉长，晚上可能一个多小时才更新一次。只有管理员能看，每次查看都会记入审计日志。"
    >
      <template #actions>
        <el-button :icon="RefreshCw" class="ghost-btn small" plain type="info" :loading="overviewLoading" @click="reload(true)">刷新</el-button>
      </template>

      <div class="stat-filters">
        <el-segmented :model-value="rangeKey" :options="RANGE_OPTIONS" @change="handleRangeChange" />
        <el-date-picker
          v-if="rangeKey === 'custom'"
          :model-value="customRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          unlink-panels
          style="width: 250px"
          @update:model-value="applyCustomRange"
        />
        <el-select v-model="node" clearable filterable placeholder="全部节点" style="width: 240px">
          <el-option v-for="option in nodeOptions" :key="option.value" :label="option.label" :value="option.value" />
        </el-select>
        <span class="stat-hint">
          {{ rangeText }}
          <template v-if="overview.rollup.lastRolledAt"> · 汇总到 {{ formatTimestamp(overview.rollup.lastRolledAt) }}</template>
        </span>
      </div>

      <el-alert v-if="overviewError" type="error" :closable="false" :title="overviewError" class="stat-alert" />
      <el-alert
        v-if="neverRolled"
        type="info"
        :closable="false"
        title="还没有汇总数据。访问分析靠「用户访问记录」，只覆盖 Rust 节点：先在系统设置里开启访问记录，之后面板会定时汇总（第一次最多等 15 分钟）。"
        class="stat-alert"
      >
        <el-button link type="primary" @click="router.push(toSettings('accessLog'))">去设置</el-button>
      </el-alert>
      <el-alert
        v-else-if="overviewLoaded && !hasData"
        type="info"
        :closable="false"
        :title="`这段时间没有数据。最早有汇总的一天是 ${overview.rollup.firstDay || '--'}。`"
        class="stat-alert"
      />

      <div v-loading="overviewLoading && !overviewLoaded" class="stat-metrics">
        <el-card v-for="item in kpis" :key="item.key" class="metric-card metric-card--unified metric-card--compact" shadow="never">
          <span class="metric-label">{{ item.label }}</span>
          <strong class="metric-value">{{ item.value }}</strong>
          <span class="stat-foot">{{ item.foot }}</span>
        </el-card>
      </div>

      <div v-if="rangeDays > 1" class="stat-chart">
        <div class="stat-chart__head">
          <span>每天的{{ DAILY_METRICS.find((m) => m.value === dailyMetric)?.label }}<template v-if="node"> · {{ nodeName }}</template></span>
          <el-segmented v-model="dailyMetric" :options="DAILY_METRICS" size="small" />
        </div>
        <BarChart
          :items="dailyItems"
          :unit="dailyMetric === 'bytes' ? 'bytes' : 'count'"
          :format-value="dailyFormat"
          :aria-label="`每天的访问量，${rangeText}`"
        />
      </div>

      <el-tabs v-model="activeTab" class="stat-tabs">
        <el-tab-pane name="site" label="网站">
          <div class="stat-form">
            <el-input
              v-model="siteSearch"
              :prefix-icon="Search"
              clearable
              placeholder="搜站点或服务，如 youtube"
              style="width: 240px"
              @keyup.enter="loadTab('site')"
              @clear="loadTab('site')"
            />
            <el-select v-model="siteSort" style="width: 170px">
              <el-option v-for="option in RANK_SORT_OPTIONS" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
            <span class="stat-hint">站点 = 域名的主体部分（r3.googlevideo.com 记在 googlevideo.com 下），直接连 IP 的并到网段。</span>
          </div>
          <el-alert v-if="lists.site.error" type="error" :closable="false" :title="lists.site.error" class="stat-alert" />
          <el-table v-loading="lists.site.loading" :data="visible('site')" size="small" empty-text="这段时间没有数据">
            <el-table-column type="index" label="#" width="50" />
            <el-table-column label="站点" min-width="220">
              <template #default="{ row }">
                <span :class="{ 'stat-muted': isSpecial(row) }">{{ displayName(row) }}</span>
                <el-tag v-if="row.label" size="small" type="info" effect="plain" class="stat-tag">{{ row.label }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="流量" width="150">
              <template #default="{ row }"><ShareMeter :ratio="row.share" :text="`${formatBytes(row.bytes)} · ${percent(row.share)}`" /></template>
            </el-table-column>
            <el-table-column label="上行" width="100" align="right">
              <template #default="{ row }">{{ formatBytes(row.up) }}</template>
            </el-table-column>
            <el-table-column label="下行" width="100" align="right">
              <template #default="{ row }">{{ formatBytes(row.down) }}</template>
            </el-table-column>
            <el-table-column label="连接数" width="110" align="right">
              <template #default="{ row }">{{ count(row.conns) }}</template>
            </el-table-column>
            <el-table-column label="日均用户" width="120" align="right">
              <template #default="{ row }">
                {{ avg(row.avgUsers) }}
                <div v-if="rangeDays > 1" class="stat-sub">最多 {{ count(row.maxUsers) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="无回应" width="100" align="right">
              <template #default="{ row }">
                <span :class="{ 'stat-warn': row.silentRatio >= 0.3 && row.silent >= 20 }">{{ percent(row.silentRatio) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="" width="90" fixed="right">
              <template #default="{ row }">
                <el-button v-if="!isSpecial(row)" link type="primary" @click="openSiteUsers(row)">谁在用</el-button>
              </template>
            </el-table-column>
          </el-table>
          <MoreRows :total="lists.site.items.length" :shown="Math.min(shown.site, lists.site.items.length)" @more="shown.site = $event" />
          <p class="stat-hint stat-hint--block">
            最多列 200 个。每天只有一个用户访问、流量也很小的站点并在「其它」里，所以各行加起来等于全站。无回应 = TCP 连上以后没收到任何数据就断开的比例，偏高多半是这个站点从节点这边连不通。
          </p>
        </el-tab-pane>

        <el-tab-pane name="service" label="服务">
          <el-alert v-if="lists.service.error" type="error" :closable="false" :title="lists.service.error" class="stat-alert" />
          <el-table v-loading="lists.service.loading" :data="visible('service')" size="small" empty-text="这段时间没有数据">
            <el-table-column type="index" label="#" width="50" />
            <el-table-column label="服务" min-width="180">
              <template #default="{ row }"><span :class="{ 'stat-muted': isSpecial(row) }">{{ displayName(row) }}</span></template>
            </el-table-column>
            <el-table-column label="类别" width="110">
              <template #default="{ row }">{{ row.label || '--' }}</template>
            </el-table-column>
            <el-table-column label="流量" width="150">
              <template #default="{ row }"><ShareMeter :ratio="row.share" :text="`${formatBytes(row.bytes)} · ${percent(row.share)}`" /></template>
            </el-table-column>
            <el-table-column label="站点数" width="100" align="right">
              <template #default="{ row }">{{ row.sites === null ? '--' : count(row.sites) }}</template>
            </el-table-column>
            <el-table-column label="连接数" width="110" align="right">
              <template #default="{ row }">{{ count(row.conns) }}</template>
            </el-table-column>
            <el-table-column label="日均用户" width="120" align="right">
              <template #default="{ row }">
                {{ avg(row.avgUsers) }}
                <div v-if="rangeDays > 1" class="stat-sub">最多 {{ count(row.maxUsers) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="无回应" width="100" align="right">
              <template #default="{ row }">{{ percent(row.silentRatio) }}</template>
            </el-table-column>
          </el-table>
          <MoreRows :total="lists.service.items.length" :shown="Math.min(shown.service, lists.service.items.length)" @more="shown.service = $event" />
          <p class="stat-hint stat-hint--block">把同一家的站点合在一起看（YouTube = youtube.com + googlevideo.com + ytimg.com……）。对照表在后端的 tools/access-lake/services.csv，没列进去的都算「未归类」。服务是全站的，不跟上面的节点筛选走。</p>
        </el-tab-pane>

        <el-tab-pane name="node" label="节点">
          <el-alert v-if="lists.node.error" type="error" :closable="false" :title="lists.node.error" class="stat-alert" />
          <el-table v-loading="lists.node.loading" :data="visible('node')" size="small" empty-text="这段时间没有数据">
            <el-table-column type="index" label="#" width="50" />
            <el-table-column label="节点" min-width="200">
              <template #default="{ row }">
                {{ row.name || row.node }}
                <div class="stat-sub">{{ row.node }}</div>
              </template>
            </el-table-column>
            <el-table-column label="流量" width="150">
              <template #default="{ row }"><ShareMeter :ratio="row.share" :text="`${formatBytes(row.bytes)} · ${percent(row.share)}`" /></template>
            </el-table-column>
            <el-table-column label="日均用户" width="110" align="right">
              <template #default="{ row }">
                {{ avg(row.avgUsers) }}
                <div v-if="rangeDays > 1" class="stat-sub">最多 {{ count(row.maxUsers) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="连接数" width="110" align="right">
              <template #default="{ row }">{{ count(row.conns) }}</template>
            </el-table-column>
            <el-table-column label="UDP 占比" width="100" align="right">
              <template #default="{ row }">{{ percent(row.udpRatio) }}</template>
            </el-table-column>
            <el-table-column label="无回应" width="100" align="right">
              <template #default="{ row }">
                <span :class="{ 'stat-warn': row.silentRatio >= 0.1 }">{{ percent(row.silentRatio) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="连接时长" width="150">
              <template #default="{ row }">
                一半不到 {{ seconds(row.p50Seconds) }}
                <div class="stat-sub">九成不到 {{ seconds(row.p90Seconds) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="" width="110" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="router.push(toNodeTraffic(row.nodeId))">节点流量</el-button>
              </template>
            </el-table-column>
          </el-table>
          <MoreRows :total="lists.node.items.length" :shown="Math.min(shown.node, lists.node.items.length)" @more="shown.node = $event" />
          <p class="stat-hint stat-hint--block">这里只有上报访问记录的 Rust 节点，流量是访问记录里的数。全部节点（含 V2bX）的流量看「节点流量」页。无回应按 TCP 连接算，明显比别的节点高说明这个节点出去的线路有问题。</p>
        </el-tab-pane>

        <el-tab-pane name="outbound" label="出站">
          <el-alert v-if="lists.outbound.error" type="error" :closable="false" :title="lists.outbound.error" class="stat-alert" />
          <el-table v-loading="lists.outbound.loading" :data="visible('outbound')" size="small" empty-text="这段时间没有数据">
            <el-table-column type="index" label="#" width="50" />
            <el-table-column label="出站" min-width="180">
              <template #default="{ row }"><span :class="{ 'stat-muted': isSpecial(row) }">{{ displayName(row) }}</span></template>
            </el-table-column>
            <el-table-column label="流量" width="150">
              <template #default="{ row }"><ShareMeter :ratio="row.share" :text="`${formatBytes(row.bytes)} · ${percent(row.share)}`" /></template>
            </el-table-column>
            <el-table-column label="上行" width="100" align="right">
              <template #default="{ row }">{{ formatBytes(row.up) }}</template>
            </el-table-column>
            <el-table-column label="下行" width="100" align="right">
              <template #default="{ row }">{{ formatBytes(row.down) }}</template>
            </el-table-column>
            <el-table-column label="连接数" width="110" align="right">
              <template #default="{ row }">{{ count(row.conns) }}</template>
            </el-table-column>
            <el-table-column label="其中 UDP" width="110" align="right">
              <template #default="{ row }">{{ count(row.udpConns) }}</template>
            </el-table-column>
            <el-table-column label="日均用户" width="120" align="right">
              <template #default="{ row }">{{ avg(row.avgUsers) }}</template>
            </el-table-column>
          </el-table>
          <MoreRows :total="lists.outbound.items.length" :shown="Math.min(shown.outbound, lists.outbound.items.length)" @more="shown.outbound = $event" />
          <p class="stat-hint stat-hint--block">出站是节点路由规则里的出口（直连、WARP、解锁用的落地等）{{ node ? `，这里是 ${nodeName} 上的` : '，选了节点就只看那个节点的' }}。</p>
        </el-tab-pane>

        <el-tab-pane name="port" label="端口">
          <div class="stat-form">
            <el-select v-model="portSort" style="width: 190px">
              <el-option v-for="option in RANK_SORT_OPTIONS" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
            <span class="stat-hint">找扫描、发信看「按无回应的连接」，找用得多的端口看「按用户数」。</span>
          </div>
          <el-alert v-if="lists.port.error" type="error" :closable="false" :title="lists.port.error" class="stat-alert" />
          <el-table v-loading="lists.port.loading" :data="visible('port')" size="small" empty-text="这段时间没有数据">
            <el-table-column type="index" label="#" width="50" />
            <el-table-column label="端口" min-width="160">
              <template #default="{ row }">
                <span :class="{ 'stat-muted': isSpecial(row) }">{{ displayName(row) }}</span>
                <el-tag v-if="PORT_NAMES[row.name]" size="small" type="info" effect="plain" class="stat-tag">{{ PORT_NAMES[row.name] }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="流量" width="150">
              <template #default="{ row }"><ShareMeter :ratio="row.share" :text="`${formatBytes(row.bytes)} · ${percent(row.share)}`" /></template>
            </el-table-column>
            <el-table-column label="连接数" width="110" align="right">
              <template #default="{ row }">{{ count(row.conns) }}</template>
            </el-table-column>
            <el-table-column label="其中 UDP" width="110" align="right">
              <template #default="{ row }">{{ count(row.udpConns) }}</template>
            </el-table-column>
            <el-table-column label="日均用户" width="120" align="right">
              <template #default="{ row }">{{ avg(row.avgUsers) }}</template>
            </el-table-column>
            <el-table-column label="无回应" width="100" align="right">
              <template #default="{ row }">
                <span :class="{ 'stat-warn': row.silentRatio >= 0.3 && row.silent >= 20 }">{{ percent(row.silentRatio) }}</span>
              </template>
            </el-table-column>
          </el-table>
          <MoreRows :total="lists.port.items.length" :shown="Math.min(shown.port, lists.port.items.length)" @more="shown.port = $event" />
          <p class="stat-hint stat-hint--block">目标端口，全站的。22、3389、25 这类端口连接多又大量无回应，通常是有人在扫描或发信，可以到「滥用预警」里看是谁。</p>
        </el-tab-pane>

        <el-tab-pane name="hour" label="时段">
          <el-alert v-if="lists.hour.error" type="error" :closable="false" :title="lists.hour.error" class="stat-alert" />
          <div v-loading="lists.hour.loading" class="stat-chart stat-chart--flat">
            <div class="stat-chart__head">
              <span>一天里各小时的平均{{ HOUR_METRICS.find((m) => m.value === hourMetric)?.label }}<template v-if="node"> · {{ nodeName }}</template></span>
              <el-segmented v-model="hourMetric" :options="HOUR_METRICS" size="small" />
            </div>
            <BarChart
              :items="hourItems"
              :unit="hourMetric === 'avgBytes' ? 'bytes' : 'count'"
              :format-value="hourFormat"
              :label-width="26"
              :aria-label="`各小时的平均访问量，${rangeText}`"
            />
          </div>
          <p class="stat-hint stat-hint--block">横轴是面板时区的 0 到 23 点；每根柱子是这段时间里每天同一个小时的平均。用它看晚高峰在几点、凌晨还有多少人在线。</p>
        </el-tab-pane>

        <el-tab-pane name="user" label="用户">
          <div class="stat-form">
            <el-input
              v-model="userFilter"
              :prefix-icon="Search"
              clearable
              placeholder="用户 ID"
              style="width: 160px"
              @keyup.enter="loadTab('user')"
              @clear="loadTab('user')"
            />
            <el-select v-model="userSort" style="width: 190px">
              <el-option v-for="option in USER_SORT_OPTIONS" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
            <span class="stat-hint">只算 Rust 节点上的实际流量（不乘倍率），和用户看到的已用流量不是一个数。</span>
          </div>
          <el-alert v-if="lists.user.error" type="error" :closable="false" :title="lists.user.error" class="stat-alert" />
          <el-table v-loading="lists.user.loading" :data="visible('user')" size="small" empty-text="这段时间没有数据">
            <el-table-column type="index" label="#" width="50" />
            <el-table-column label="用户" min-width="220">
              <template #default="{ row }">
                <el-link type="primary" @click="router.push(toUser(row.userId, row.email))">{{ row.email || `#${row.userId}` }}</el-link>
                <el-tag v-if="row.banned" size="small" type="danger" effect="plain" class="stat-tag">已封禁</el-tag>
                <div class="stat-sub">#{{ row.userId }}<template v-if="rangeDays > 1"> · 出现 {{ row.days }} 天</template></div>
              </template>
            </el-table-column>
            <el-table-column label="流量" width="120" align="right">
              <template #default="{ row }">
                {{ formatBytes(row.bytes) }}
                <div class="stat-sub">上行 {{ formatBytes(row.up) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="连接数" width="100" align="right">
              <template #default="{ row }">
                {{ count(row.conns) }}
                <div class="stat-sub" :class="{ 'stat-warn': row.conns >= 200 && row.silent / row.conns >= 0.3 }">无回应 {{ count(row.silent) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="站点数" width="80" align="right">
              <template #default="{ row }">{{ count(row.maxSites) }}</template>
            </el-table-column>
            <el-table-column label="端口数" width="80" align="right">
              <template #default="{ row }">{{ count(row.maxPorts) }}</template>
            </el-table-column>
            <el-table-column label="来源 IP / 网段" width="120" align="right">
              <template #default="{ row }">{{ count(row.maxIps) }} / {{ count(row.maxNets) }}</template>
            </el-table-column>
            <el-table-column label="节点数" width="76" align="right">
              <template #default="{ row }">{{ count(row.maxNodes) }}</template>
            </el-table-column>
            <el-table-column label="" width="140">
              <template #default="{ row }">
                <el-button link type="primary" @click="router.push(toAccessLogs(row.userId, { from: range[0], to: range[1] }))">访问记录</el-button>
                <el-button link type="primary" @click="router.push(toAbuseAlerts(row.userId))">预警</el-button>
              </template>
            </el-table-column>
          </el-table>
          <MoreRows :total="lists.user.items.length" :shown="Math.min(shown.user, lists.user.items.length)" @more="shown.user = $event" />
          <p class="stat-hint stat-hint--block">列出前 100 名。站点数、端口数、来源和节点数是这段时间里单日最多的那天的数。站点或端口特别多、无回应又多的，多半在扫描；来源网段多的可能在共享。</p>
        </el-tab-pane>

        <el-tab-pane name="net" label="共用来源">
          <el-alert v-if="lists.net.error" type="error" :closable="false" :title="lists.net.error" class="stat-alert" />
          <el-table v-loading="lists.net.loading" :data="visible('net')" size="small" empty-text="这段时间没有两个以上账号共用的来源">
            <el-table-column type="index" label="#" width="50" />
            <el-table-column prop="name" label="来源网段" min-width="170" />
            <el-table-column label="账号数" width="110" align="right">
              <template #default="{ row }">
                {{ count(row.maxUsers) }}
                <div v-if="rangeDays > 1" class="stat-sub">出现 {{ row.days }} 天</div>
              </template>
            </el-table-column>
            <el-table-column label="流量" width="110" align="right">
              <template #default="{ row }">{{ formatBytes(row.bytes) }}</template>
            </el-table-column>
            <el-table-column label="连接数" width="110" align="right">
              <template #default="{ row }">{{ count(row.conns) }}</template>
            </el-table-column>
            <el-table-column label="账号（流量大的在前）" min-width="360">
              <template #default="{ row }">
                <div class="stat-users">
                  <el-link v-for="user in row.users" :key="user.id" type="primary" @click="router.push(toUser(user.id, user.email))">
                    {{ user.email || `#${user.id}` }}
                  </el-link>
                  <span v-if="row.maxUsers > row.users.length" class="stat-sub">等 {{ count(row.maxUsers) }} 个</span>
                </div>
              </template>
            </el-table-column>
          </el-table>
          <MoreRows :total="lists.net.items.length" :shown="Math.min(shown.net, lists.net.items.length)" @more="shown.net = $event" />
          <p class="stat-hint stat-hint--block">一天里有两个以上账号用过的来源网段（IPv4 按 /24、IPv6 按 /48），账号多的在前。家庭、公司、校园网和运营商的大内网会让不相干的账号落在一起，要结合账号数和注册时间看；同一个 IP 上账号很多的，「滥用预警」的「多账号同源」会单独报。</p>
        </el-tab-pane>
      </el-tabs>
    </SectionCard>

    <el-dialog v-model="siteDialog.visible" :title="`谁在用 ${siteDialog.site}`" width="640px">
      <el-alert v-if="siteDialog.error" type="error" :closable="false" :title="siteDialog.error" class="stat-alert" />
      <el-table v-loading="siteDialog.loading" :data="siteDialog.users" size="small" empty-text="这个站点没有记到用户（只记每天流量最大的 500 个站点各自的前 20 名）" max-height="460">
        <el-table-column type="index" label="#" width="50" />
        <el-table-column label="用户" min-width="220">
          <template #default="{ row }">
            <el-link type="primary" @click="siteDialog.visible = false; router.push(toUser(row.userId, row.email))">{{ row.email || `#${row.userId}` }}</el-link>
            <div class="stat-sub">#{{ row.userId }}</div>
          </template>
        </el-table-column>
        <el-table-column label="流量" width="110" align="right">
          <template #default="{ row }">{{ formatBytes(row.bytes) }}</template>
        </el-table-column>
        <el-table-column label="连接数" width="100" align="right">
          <template #default="{ row }">{{ count(row.conns) }}</template>
        </el-table-column>
        <el-table-column label="" width="100">
          <template #default="{ row }">
            <el-button link type="primary" @click="openUserLogs(row.userId, siteDialog.site)">查明细</el-button>
          </template>
        </el-table-column>
      </el-table>
      <p class="stat-hint stat-hint--block">{{ rangeText }}，这个站点上流量最大的用户。「查明细」会打开这个用户的访问记录，并按这个站点过滤。</p>
    </el-dialog>
  </section>
</template>

<style scoped>
/* 排行表行多，比全站默认的行距收紧一些 */
.stat-page :deep(.el-table td.el-table__cell) {
  padding: 9px 0;
}

.stat-filters,
.stat-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.stat-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.stat-hint--block {
  margin: 10px 0 0;
  line-height: 1.7;
}

.stat-alert {
  margin-bottom: 12px;
}

.stat-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

@media (max-width: 1100px) {
  .stat-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .stat-metrics {
    grid-template-columns: 1fr;
  }
}

.stat-foot {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.stat-chart {
  margin-bottom: 18px;
  padding: 14px 16px 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--panel-raised);
}

.stat-chart--flat {
  margin-bottom: 0;
}

.stat-chart__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.stat-sub {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.stat-muted {
  color: var(--el-text-color-secondary);
}

.stat-tag {
  margin-left: 6px;
}

.stat-warn {
  color: var(--el-color-warning);
  font-weight: 600;
}

.stat-users {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}
</style>
