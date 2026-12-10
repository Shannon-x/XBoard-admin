import { buildSecureV2ApiUrl, requestDashboardMutation } from './api'

/**
 * 滥用预警（admin/abuse/*）。和访问记录一样，后端全部是 POST、路径不以 fetch / detail 结尾：
 * 预警里有用户的 IP 和访问目标，只读令牌调不到，每次查看和处理都进后台审计日志。
 * 见 Xboard-sh App\Http\Controllers\V2\Admin\AbuseController。
 *
 * 系统只预警：这里能做的是看证据、标记已处理或误报、加豁免。封禁和限速仍在用户管理里手动做。
 */

export const ALERT_STATUS = {
  0: { key: 'open', text: '未处理', type: 'danger' },
  1: { key: 'handled', text: '已处理', type: 'success' },
  2: { key: 'false_alarm', text: '误报', type: 'info' },
}

export const ALERT_STATUS_OPTIONS = [
  { value: 'open', label: '未处理' },
  { value: 'handled', label: '已处理' },
  { value: 'false_alarm', label: '误报' },
  { value: 'all', label: '全部' },
]

/** 试算表的列：阈值的几倍 → 表头 */
export const TRIAL_MULTIPLE_LABELS = {
  0.25: '1/4',
  0.5: '1/2',
  1: '当前',
  2: '2 倍',
  4: '4 倍',
}

function post(path, payload) {
  return requestDashboardMutation(buildSecureV2ApiUrl(`abuse/${path}`), payload || {}, 'POST')
}

function toCount(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/** { '22': 300, '3389': 12 } → [{ name: '22', count: 300 }, …]，次数多的在前 */
function toCountList(value) {
  if (!value || typeof value !== 'object') return []
  return Object.entries(value)
    .map(function mapEntry([name, count]) {
      return { name: String(name), count: toCount(count) }
    })
    .sort(function byCount(a, b) {
      return b.count - a.count
    })
}

export function createEmptyAbuseOverview() {
  return {
    enable: false,
    notifyTelegram: false,
    notifyEmail: false,
    accessLogRecording: false,
    open: 0,
    new24h: 0,
    users24h: 0,
    unscannedBatches: 0,
    lastScannedAt: 0,
    watchEntries: 0,
    rules: [],
    trial: { days: 7, multiples: [], metrics: [] },
  }
}

export async function fetchAbuseOverview() {
  const payload = await post('overview')
  const data = payload?.data || {}
  const trial = data.trial || {}

  return {
    enable: Boolean(data.enable),
    notifyTelegram: Boolean(data.notify_telegram),
    notifyEmail: Boolean(data.notify_email),
    accessLogRecording: Boolean(data.access_log_recording),
    open: toCount(data.open),
    new24h: toCount(data.new_24h),
    users24h: toCount(data.users_24h),
    unscannedBatches: toCount(data.unscanned_batches),
    lastScannedAt: toCount(data.last_scanned_at),
    // 名单网站一共填了多少条；0 条时「访问名单网站」这条规则不生效
    watchEntries: toCount(data.watch_entries),
    rules: (Array.isArray(data.rules) ? data.rules : []).map(function mapRule(rule) {
      return {
        rule: String(rule.rule),
        label: String(rule.label || rule.rule),
        enable: Boolean(rule.enable),
        open: toCount(rule.open),
        // 这条规则能不能按节点豁免、已经豁免了哪些节点
        nodeExemptable: Boolean(rule.node_exemptable),
        exemptNodes: (Array.isArray(rule.exempt_nodes) ? rule.exempt_nodes : []).map(function mapNode(node) {
          return { id: toCount(node.node_id), name: node.node_name ? String(node.node_name) : '' }
        }),
        metrics: (Array.isArray(rule.metrics) ? rule.metrics : []).map(function mapMetric(metric) {
          return {
            ...metric,
            // 哪些套餐在这条判定上单独设了阈值
            planOverrides: (Array.isArray(metric.plan_overrides) ? metric.plan_overrides : []).map(function mapOverride(row) {
              return {
                planId: toCount(row.plan_id),
                planName: row.plan_name ? String(row.plan_name) : '',
                value: toCount(row.value),
                text: String(row.text || ''),
              }
            }),
          }
        }),
      }
    }),
    trial: {
      days: toCount(trial.days) || 7,
      multiples: Array.isArray(trial.multiples) ? trial.multiples : [],
      metrics: Array.isArray(trial.metrics) ? trial.metrics : [],
    },
  }
}

function normalizeAlert(row) {
  return {
    id: toCount(row.id),
    userId: toCount(row.user_id),
    user: row.user || null,
    rule: String(row.rule || ''),
    ruleLabel: String(row.rule_label || row.rule || ''),
    dt: String(row.dt || ''),
    summary: String(row.summary || ''),
    when: String(row.when || ''),
    hits: toCount(row.hits),
    metrics: Array.isArray(row.metrics) ? row.metrics : [],
    nodes: Array.isArray(row.nodes) ? row.nodes : [],
    ports: toCountList(row.ports),
    targets: toCountList(row.targets),
    sources: Array.isArray(row.sources) ? row.sources : [],
    evidenceNote: row.evidence_note ? String(row.evidence_note) : '',
    status: toCount(row.status),
    firstAt: toCount(row.first_at),
    lastAt: toCount(row.last_at),
    notifiedAt: toCount(row.notified_at),
    handledAt: toCount(row.handled_at),
    handler: row.handler || null,
    note: row.note ? String(row.note) : '',
    exempt: Boolean(row.exempt),
  }
}

function toPagination(payload, page, pageSize) {
  return {
    page: toCount(payload?.current_page) || page,
    pageSize: toCount(payload?.per_page) || pageSize,
    total: toCount(payload?.total),
  }
}

export async function fetchAbuseAlerts({ status, rule, userId, email, from, to, page = 1, pageSize = 20 } = {}) {
  const payload = await post('alerts', {
    status: status || 'open',
    rule: rule || undefined,
    user_id: userId ? Number(userId) : undefined,
    email: email ? String(email).trim() : undefined,
    from: from || undefined,
    to: to || undefined,
    current: page,
    pageSize,
  })

  return {
    list: (Array.isArray(payload?.data) ? payload.data : []).map(normalizeAlert),
    pagination: toPagination(payload, page, pageSize),
  }
}

/** 标记已处理（handled）、误报（false_alarm）或重新打开（open），可批量 */
export async function handleAbuseAlerts({ ids, status, note }) {
  const payload = await post('handle', {
    ids: ids.map(Number),
    status,
    note: note === undefined ? undefined : String(note || '').trim() || null,
  })
  return toCount(payload?.data?.updated)
}

export async function fetchAbuseExemptions({ userId, page = 1, pageSize = 20 } = {}) {
  const payload = await post('exemptions', {
    user_id: userId ? Number(userId) : undefined,
    current: page,
    pageSize,
  })

  return {
    list: (Array.isArray(payload?.data) ? payload.data : []).map(function mapExemption(row) {
      return {
        userId: toCount(row.user_id),
        user: row.user || null,
        rule: String(row.rule || ''),
        ruleLabel: String(row.rule_label || row.rule || ''),
        admin: row.admin || null,
        note: row.note ? String(row.note) : '',
        createdAt: toCount(row.created_at),
      }
    }),
    pagination: toPagination(payload, page, pageSize),
  }
}

/** 对某用户的某条规则（rule 留空 = 全部规则）不再预警，返回顺带标成误报的预警数 */
export async function exemptAbuseUser({ userId, rule, note }) {
  const payload = await post('exempt', {
    user_id: Number(userId),
    rule: rule || undefined,
    note: String(note || '').trim() || undefined,
  })
  return toCount(payload?.data?.closed)
}

export async function unexemptAbuseUser({ userId, rule }) {
  const payload = await post('unexempt', {
    user_id: Number(userId),
    rule: rule || undefined,
  })
  return toCount(payload?.data?.removed)
}
