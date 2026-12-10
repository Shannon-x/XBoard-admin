import { buildSecureV2ApiUrl, requestDashboardMutation } from './api'

/**
 * 访问分析（admin/accessStat/*）和节点流量（admin/nodeTraffic/*）。只有管理员能调。
 * 和访问记录一样全部是 POST、路径不以 fetch / detail 结尾：只读令牌调不到，每次查看都进后台审计日志。
 * 访问分析读的是面板定时汇总的按天统计（只覆盖 Rust 节点；白天约每 15 分钟一次，当天数据多了间隔会自动拉长）；
 * 节点流量读节点的流量上报（V2bX 和 Rust 节点都有），最多两个月。
 * 见 Xboard-sh docs/access-stat.md。
 */

function post(path, payload) {
  return requestDashboardMutation(buildSecureV2ApiUrl(path), payload || {}, 'POST')
}

function num(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function list(value) {
  return Array.isArray(value) ? value : []
}

export const RANK_SORT_OPTIONS = [
  { value: 'traffic', label: '按流量' },
  { value: 'conns', label: '按连接数' },
  { value: 'users', label: '按用户数' },
  { value: 'silent', label: '按无回应的连接' },
]

export const USER_SORT_OPTIONS = [
  { value: 'traffic', label: '按流量' },
  { value: 'conns', label: '按连接数' },
  { value: 'sites', label: '按访问的站点数' },
  { value: 'sources', label: '按来源网段数' },
  { value: 'silent', label: '按无回应的连接' },
]

export function createEmptyAccessStatOverview() {
  return {
    from: '',
    to: '',
    days: [],
    total: { conns: 0, up: 0, down: 0, silent: 0, avgUsers: 0, maxUsers: 0, days: 0 },
    nodes: [],
    rollup: { lastRolledAt: 0, latestDay: '', firstDay: '' },
  }
}

export async function fetchAccessStatOverview({ from, to, node } = {}) {
  const payload = await post('accessStat/overview', { from, to, node: node || undefined })
  const data = payload?.data || {}
  const total = data.total || {}
  return {
    from: String(data.from || ''),
    to: String(data.to || ''),
    days: list(data.days).map(function mapDay(day) {
      return {
        dt: String(day.dt),
        users: num(day.users),
        conns: num(day.conns),
        udpConns: num(day.udp_conns),
        silent: num(day.silent),
        up: num(day.up),
        down: num(day.down),
        sites: num(day.sites),
        sourceNets: num(day.source_nets),
        avgSeconds: day.avg_seconds === null ? null : num(day.avg_seconds),
        p50Seconds: day.p50_seconds === null ? null : num(day.p50_seconds),
      }
    }),
    total: {
      conns: num(total.conns),
      up: num(total.up),
      down: num(total.down),
      silent: num(total.silent),
      avgUsers: num(total.avg_users),
      maxUsers: num(total.max_users),
      days: num(total.days),
    },
    nodes: list(data.nodes).map(function mapNode(node) {
      return { node: String(node.node), name: node.name ? String(node.name) : '' }
    }),
    rollup: {
      lastRolledAt: num(data.rollup?.last_rolled_at),
      latestDay: String(data.rollup?.latest_day || ''),
      firstDay: String(data.rollup?.first_day || ''),
    },
  }
}

function mapRankItem(item) {
  return {
    name: String(item.name),
    label: item.label ? String(item.label) : '',
    avgUsers: num(item.avg_users),
    maxUsers: num(item.max_users),
    conns: num(item.conns),
    udpConns: num(item.udp_conns),
    silent: num(item.silent),
    silentRatio: num(item.silent_ratio),
    up: num(item.up),
    down: num(item.down),
    bytes: num(item.up) + num(item.down),
    share: num(item.share),
    days: num(item.days),
    sites: item.sites === undefined ? null : num(item.sites),
    ports: item.ports === undefined ? null : num(item.ports),
    users: list(item.users).map(function mapUser(user) {
      return { id: num(user.id), email: user.email ? String(user.email) : '' }
    }),
  }
}

/** kind: site（站点）/ service（服务）/ outbound（出站）/ port（端口）/ net（两个以上账号共用的来源网段） */
export async function fetchAccessStatRank({ kind, from, to, node, sort, limit, search } = {}) {
  const payload = await post('accessStat/rank', {
    kind,
    from,
    to,
    node: node || undefined,
    sort: sort || undefined,
    limit: limit || undefined,
    search: search ? String(search).trim() : undefined,
  })
  const data = payload?.data || {}
  return {
    total: {
      conns: num(data.total?.conns),
      up: num(data.total?.up),
      down: num(data.total?.down),
      silent: num(data.total?.silent),
    },
    days: num(data.days) || 1,
    items: list(data.items).map(mapRankItem),
  }
}

export async function fetchAccessStatSiteUsers({ site, from, to } = {}) {
  const payload = await post('accessStat/siteUsers', { site, from, to })
  return list(payload?.data).map(function mapUser(row) {
    return {
      userId: num(row.user_id),
      email: row.email ? String(row.email) : '',
      conns: num(row.conns),
      bytes: num(row.bytes),
      days: num(row.days),
    }
  })
}

function mapNodeQuality(row) {
  return {
    node: String(row.node),
    nodeType: String(row.node_type || ''),
    nodeId: num(row.node_id),
    name: row.name ? String(row.name) : '',
    avgUsers: num(row.avg_users),
    maxUsers: num(row.max_users),
    conns: num(row.conns),
    udpRatio: num(row.udp_ratio),
    silent: num(row.silent),
    silentRatio: num(row.silent_ratio),
    up: num(row.up),
    down: num(row.down),
    bytes: num(row.up) + num(row.down),
    share: num(row.share),
    avgSeconds: row.avg_seconds === null ? null : num(row.avg_seconds),
    p50Seconds: row.p50_seconds === null ? null : num(row.p50_seconds),
    p90Seconds: row.p90_seconds === null ? null : num(row.p90_seconds),
    days: num(row.days),
  }
}

export async function fetchAccessStatNodes({ from, to } = {}) {
  const payload = await post('accessStat/nodes', { from, to })
  return list(payload?.data).map(mapNodeQuality)
}

function mapHour(row) {
  return {
    hour: num(row.hour),
    avgUsers: num(row.avg_users),
    maxUsers: num(row.max_users),
    avgConns: num(row.avg_conns),
    avgUp: num(row.avg_up),
    avgDown: num(row.avg_down),
    avgBytes: num(row.avg_up) + num(row.avg_down),
  }
}

export async function fetchAccessStatHours({ from, to, node } = {}) {
  const payload = await post('accessStat/hours', { from, to, node: node || undefined })
  return list(payload?.data).map(mapHour)
}

export async function fetchAccessStatUsers({ from, to, sort, limit, userId } = {}) {
  const payload = await post('accessStat/users', {
    from,
    to,
    sort: sort || undefined,
    limit: limit || undefined,
    user_id: userId ? Number(userId) : undefined,
  })
  return list(payload?.data).map(function mapUser(row) {
    return {
      userId: num(row.user_id),
      email: row.email ? String(row.email) : '',
      banned: Boolean(row.banned),
      conns: num(row.conns),
      udpConns: num(row.udp_conns),
      silent: num(row.silent),
      up: num(row.up),
      down: num(row.down),
      bytes: num(row.up) + num(row.down),
      maxSites: num(row.max_sites),
      maxIps: num(row.max_ips),
      maxNets: num(row.max_nets),
      maxNodes: num(row.max_nodes),
      maxPorts: num(row.max_ports),
      days: num(row.days),
    }
  })
}

// ===== 节点流量 =====

export function createEmptyNodeTrafficOverview() {
  return { from: '', to: '', days: [], daily: [], total: { u: 0, d: 0, total: 0, previous: 0 }, nodes: [] }
}

export async function fetchNodeTrafficOverview({ from, to } = {}) {
  const payload = await post('nodeTraffic/overview', { from, to })
  const data = payload?.data || {}
  return {
    from: String(data.from || ''),
    to: String(data.to || ''),
    days: list(data.days).map(String),
    daily: list(data.daily).map(num),
    total: {
      u: num(data.total?.u),
      d: num(data.total?.d),
      total: num(data.total?.total),
      previous: num(data.total?.previous),
    },
    nodes: list(data.nodes).map(function mapNode(row) {
      return {
        id: num(row.id),
        name: row.name ? String(row.name) : '',
        type: row.type ? String(row.type) : '',
        rate: row.rate === null || row.rate === undefined ? '' : String(row.rate),
        show: Boolean(row.show),
        deleted: Boolean(row.deleted),
        parentId: row.parent_id ? num(row.parent_id) : 0,
        isOnline: num(row.is_online),
        online: num(row.online),
        u: num(row.u),
        d: num(row.d),
        total: num(row.total),
        share: num(row.share),
        previous: row.previous === null || row.previous === undefined ? null : num(row.previous),
        change: row.change === null || row.change === undefined ? null : num(row.change),
        avgDaily: num(row.avg_daily),
        series: list(row.series).map(num),
        avgUsers: row.avg_users === null || row.avg_users === undefined ? null : num(row.avg_users),
        conns: row.conns === null || row.conns === undefined ? null : num(row.conns),
      }
    }),
  }
}

export async function fetchNodeTrafficNode({ id, from, to } = {}) {
  const payload = await post('nodeTraffic/node', { id: Number(id), from, to })
  const data = payload?.data || {}
  return {
    from: String(data.from || ''),
    to: String(data.to || ''),
    server: data.server || null,
    days: list(data.days).map(function mapDay(day) {
      return { dt: String(day.dt), u: num(day.u), d: num(day.d) }
    }),
    accessLog: Boolean(data.access_log),
    quality: data.quality ? mapNodeQuality(data.quality) : null,
    users: list(data.users).map(function mapUser(row) {
      return {
        userId: num(row.user_id),
        email: row.email ? String(row.email) : '',
        up: num(row.up),
        down: num(row.down),
        bytes: num(row.up) + num(row.down),
        records: num(row.records),
        days: num(row.days),
      }
    }),
    sites: list(data.sites).map(mapRankItem),
    hours: list(data.hours).map(mapHour),
  }
}
