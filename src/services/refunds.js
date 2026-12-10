import {
  buildOriginUrl,
  buildSecureV2ApiUrl,
  requestDashboardApi,
  requestDashboardMutation,
} from './api'
import { formatBytes, formatCents, formatTimestamp } from '../utils/format'

/**
 * 自助退款（admin/refund/*）：用户在付款后限时、限流量内申请的全额退款。
 * 申请先过一段冷静期（用户可以撤销），之后单号和用户的收款码发到支付商所在的 Telegram 群，支付商原路退款后在群里点确认；
 * 这里和群里走的是同一套后端动作，状态以后端为准。出于业务原因的拒绝只能在这里做；已经发到群里的单，拒绝要支付商在群里
 * 确认没退过才生效（先变成「撤回待确认」，群外的转账后端看不到）。钱打不出去的单（收款码不能用等）支付商可以在群里直接
 * 退回并写明理由：这里看到的是「已拒绝」，详情里写着是谁在群里退回的，用户在付款后的时限内可以重新申请。
 * 金额一律是后端的「分」。
 */

export const REFUND_STATUS = {
  pending: { text: '待处理', type: 'warning' },
  processing: { text: '处理中', type: 'primary' },
  withdrawing: { text: '撤回待确认', type: 'danger' },
  refunded: { text: '已退款', type: 'success' },
  rejected: { text: '已拒绝', type: 'danger' },
  cancelled: { text: '用户已撤销', type: 'info' },
}

export const REFUND_REASON = {
  not_working: '无法使用',
  too_slow: '速度不理想',
  wrong_plan: '买错套餐',
  no_longer_needed: '不再需要',
  other: '其他',
}

const TIMELINE_ACTION = {
  requested: '用户提交申请',
  submitted: '冷静期结束，已发给支付商（用户不能再撤销）',
  claimed: '认领',
  released: '释放',
  refunded: '确认已退款',
  rejected: '拒绝',
  cancelled: '用户撤销申请',
  reopened: '撤回拒绝',
  withdraw_requested: '发起撤回（单子已在群里，等支付商确认没退过）',
  withdraw_confirmed: '在群里确认没退过，拒绝生效',
  bounced: '在群里退回（钱打不出去，用户可重新申请）',
}

export function createEmptyRefundsPagination() {
  return { page: 1, pageSize: 15, total: 0 }
}

// 用户自己做的动作不再重复写一遍邮箱（详情顶部已经有了），工作人员的动作带上是谁做的
const USER_ACTIONS = ['requested', 'cancelled']

function normalizeTimeline(entry) {
  const action = String(entry?.action || '')
  const actionText = TIMELINE_ACTION[action] || action
  const actor = String(entry?.actor || '')
  return {
    at: formatTimestamp(entry?.at),
    action,
    actionText,
    actor,
    text: actor && !USER_ACTIONS.includes(action) ? `${actor} ${actionText}` : actionText,
    note: String(entry?.note || ''),
  }
}

// 列表里用的短时间：同一年的不重复写年份
function formatShortTime(value) {
  const full = formatTimestamp(value)
  if (full === '--') return full
  return full.startsWith(`${new Date().getFullYear()}-`) ? full.slice(5) : full
}

export function normalizeRefund(raw) {
  const status = String(raw?.status || 'pending')
  const statusInfo = REFUND_STATUS[status] || { text: raw?.status_label || status, type: 'info' }
  const symbol = String(raw?.currency_symbol || '¥')
  const money = function money(value) { return `${symbol}${formatCents(value)}` }
  const reason = String(raw?.reason || '')
  const paidAt = Number(raw?.paid_at || 0)
  const requestedAt = Number(raw?.requested_at || 0)
  const used = Number(raw?.traffic_used || 0)
  const limit = Number(raw?.traffic_limit || 0)
  const user = raw?.user || {}
  const doc = raw?.document || null

  return {
    id: Number(raw?.id || 0),
    refundNo: String(raw?.refund_no || '--'),
    status,
    statusText: statusInfo.text,
    statusType: statusInfo.type,
    // 撤回待确认也算没了结：支付商还可能点「已退款」，这期间不能再认领、释放、拒绝
    isOpen: status === 'pending' || status === 'processing' || status === 'withdrawing',
    isWithdrawing: status === 'withdrawing',
    tradeNo: String(raw?.trade_no || ''),
    orderId: Number(raw?.order_id || 0),
    orderTypeText: String(raw?.order_type_label || ''),
    periodText: String(raw?.period_label || raw?.period || ''),
    planName: String(raw?.plan_name || '--'),
    amountTotal: Number(raw?.amount_total || 0),
    amountCash: Number(raw?.amount_cash || 0),
    amountHandling: Number(raw?.amount_handling || 0),
    amountBalance: Number(raw?.amount_balance || 0),
    amountTotalText: money(raw?.amount_total),
    amountCashText: money(raw?.amount_cash),
    amountHandlingText: money(raw?.amount_handling),
    amountBalanceText: money(raw?.amount_balance),
    paymentName: String(raw?.payment_name || ''),
    // 系统单号：支付渠道（牛牛支付）自己的交易号；接口单号：支付宝 / 微信那边的交易号（申请后向网关查，可能还没有）
    callbackNo: String(raw?.callback_no || ''),
    apiTradeNo: String(raw?.api_trade_no || ''),
    // 用户上传的收款码：图本身用 fetchRefundQr 按需取（图在 S3 桶里，由后端转成 data URL）。
    // 退款结束过了保留期、用户撤销、账号注销后图会被删掉，这时 hasQr 为假、qrPurgedAt 是删除时间
    hasQr: Boolean(raw?.has_qr),
    qrPurgedAt: raw?.qr_purged_at ? formatTimestamp(raw.qr_purged_at) : '',
    paidAt: formatTimestamp(paidAt),
    requestedAt: formatTimestamp(requestedAt),
    requestedShort: formatShortTime(requestedAt),
    claimedAt: formatTimestamp(raw?.claimed_at),
    resolvedAt: formatTimestamp(raw?.resolved_at),
    // 付款后多久申请的：越接近窗口上限越值得多看一眼
    hoursAfterPaid: paidAt && requestedAt ? Math.max(0, (requestedAt - paidAt) / 3600) : null,
    // 冷静期：canCancel 为真时用户还能撤销，这时只能认领或拒绝，不能直接确认已退款
    canCancel: Boolean(raw?.can_cancel),
    cancelUntil: formatTimestamp(raw?.cancel_until),
    cancelUntilShort: formatShortTime(raw?.cancel_until),
    // 有网关实付的单才会发到支付商的群；纯余额支付的只在这里处理
    goesToGroup: raw?.goes_to_group === undefined ? Number(raw?.amount_cash || 0) > 0 : Boolean(raw?.goes_to_group),
    inGroup: Boolean(raw?.in_group),
    windowHours: Number(raw?.window_hours || 0),
    // 付款后可申请退款的截止时间（秒）：以「收款码无效」拒绝后用户重新申请也得在这之前；老后端没有
    applyDeadline: Number(raw?.apply_deadline || 0),
    applyDeadlineText: raw?.apply_deadline ? formatTimestamp(raw.apply_deadline) : '',
    trafficUsed: used,
    trafficLimit: limit,
    trafficUsedText: formatBytes(used),
    trafficLimitText: formatBytes(limit),
    trafficPercent: limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0,
    reason,
    reasonText: REFUND_REASON[reason] || reason,
    reasonNote: String(raw?.reason_text || ''),
    userId: Number(user?.id || 0),
    userEmail: String(user?.email || '--'),
    userRegisteredAt: formatTimestamp(user?.registered_at),
    userBanned: Boolean(user?.banned),
    userPaidOrders: Number(user?.paid_orders || 0),
    userPaidTotalText: money(user?.paid_total),
    userRefundCount: Number(user?.refund_count || 0),
    handlerName: String(raw?.handler_name || ''),
    rejectCode: String(raw?.reject_code || ''),
    rejectReason: String(raw?.reject_reason || ''),
    // 已经发到群里的单点了拒绝：谁、什么时候发起的，结果（rejected = 支付商确认没退过，refunded = 其实已经退了）
    withdraw: raw?.withdraw
      ? {
          by: String(raw.withdraw.by || ''),
          at: formatTimestamp(raw.withdraw.at),
          outcome: String(raw.withdraw.outcome || ''),
          confirmedBy: String(raw.withdraw.confirmed_by || ''),
          confirmedAt: formatTimestamp(raw.withdraw.confirmed_at),
        }
      : null,
    // 支付商（或群里别的处理人员）在群里退回的：谁、什么时候点的；理由就是 rejectReason。老后端没有
    bounce: raw?.bounce
      ? {
          by: String(raw.bounce.by || ''),
          at: formatTimestamp(raw.bounce.at),
        }
      : null,
    // 这张是重新申请的：上一张退款单的单号（被退回或因收款码无效被拒绝）。老后端没有
    resubmitOf: String(raw?.resubmit_of || ''),
    gatewayRefundNo: String(raw?.gateway_refund_no || ''),
    paymentCheck: raw?.payment_check
      ? { label: String(raw.payment_check.label || ''), abnormal: Boolean(raw.payment_check.abnormal) }
      : null,
    commissionSummary: String(raw?.commission?.summary || ''),
    warnings: Array.isArray(raw?.warnings) ? raw.warnings.map(String) : [],
    timeline: (Array.isArray(raw?.timeline) ? raw.timeline : []).map(normalizeTimeline),
    // 只有详情接口带：退款凭证 PDF（签名直链）
    document: doc
      ? {
          id: Number(doc.id || 0),
          docNo: String(doc.doc_no || ''),
          downloadUrl: doc.download_path ? buildOriginUrl(doc.download_path) : '',
          sentAt: formatTimestamp(doc.sent_at),
          channel: String(doc.channel || ''),
        }
      : null,
    inTelegram: Boolean(raw?.tg_message_id),
  }
}

export async function fetchManagedRefunds(options = {}) {
  const current = Number(options.page || 1)
  const pageSize = Number(options.pageSize || 15)
  const body = { current, pageSize }
  if (options.status) body.status = options.status
  if (options.keyword) body.keyword = options.keyword

  const payload = await requestDashboardMutation(buildSecureV2ApiUrl('refund/fetch'), body)
  const list = Array.isArray(payload?.data) ? payload.data : []
  return {
    list: list.map(normalizeRefund),
    pagination: { page: current, pageSize, total: Number(payload?.total ?? 0) },
  }
}

export async function fetchRefundStats() {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('refund/stats'))
  const data = payload?.data ?? {}
  const symbol = String(data.currency_symbol || '¥')
  const requested = Number(data.requested_30d || 0)
  const refunded = Number(data.refunded_30d_count || 0)
  return {
    pendingCount: Number(data.pending_count || 0),
    pendingAmountText: `${symbol}${formatCents(data.pending_amount)}`,
    processingCount: Number(data.processing_count || 0),
    processingAmountText: `${symbol}${formatCents(data.processing_amount)}`,
    withdrawingCount: Number(data.withdrawing_count || 0),
    oldestOpenAt: data.oldest_open_at ? Number(data.oldest_open_at) : null,
    todayRequested: Number(data.today_requested || 0),
    requested30d: requested,
    refunded30dCount: refunded,
    refunded30dAmountText: `${symbol}${formatCents(data.refunded_30d_amount)}`,
    refunded30dCashText: `${symbol}${formatCents(data.refunded_30d_cash)}`,
    rejected30dCount: Number(data.rejected_30d_count || 0),
    cancelled30dCount: Number(data.cancelled_30d_count || 0),
    serverTime: Number(data.server_time || 0),
  }
}

export async function fetchRefundDetail(id) {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('refund/detail', [['id', id]]))
  return normalizeRefund(payload?.data)
}

/** 用户申请时上传的支付宝 / 微信收款码（data URL），随卡片发给支付商的那一张 */
export async function fetchRefundQr(id) {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('refund/qr', [['id', id]]))
  const data = payload?.data ?? {}
  return {
    dataUrl: String(data.data_url || ''),
    width: Number(data.width || 0),
    height: Number(data.height || 0),
    uploadedAt: formatTimestamp(data.uploaded_at),
  }
}

async function act(path, body) {
  const payload = await requestDashboardMutation(buildSecureV2ApiUrl(path), body)
  return normalizeRefund(payload?.data)
}

export function claimRefund(id) {
  return act('refund/claim', { id: Number(id) })
}

export function releaseRefund(id) {
  return act('refund/release', { id: Number(id) })
}

/** 撤回拒绝：把误拒的退款单放回待处理，用户的套餐会重新停用。只有后台有这个入口 */
export function reopenRefund(id) {
  return act('refund/reopen', { id: Number(id) })
}

export function completeRefund(id, gatewayRefundNo = '') {
  const body = { id: Number(id) }
  if (String(gatewayRefundNo || '').trim()) body.gateway_refund_no = String(gatewayRefundNo).trim()
  return act('refund/complete', body)
}

export function rejectRefund(id, code, text = '') {
  const body = { id: Number(id), code: String(code) }
  if (String(text || '').trim()) body.text = String(text).trim()
  return act('refund/reject', body)
}

function normalizeConfig(data) {
  const s = data?.settings ?? {}
  const types = Array.isArray(s.refund_order_types) ? s.refund_order_types.map(Number) : [1]
  return {
    settings: {
      enabled: Boolean(s.refund_enable),
      windowHours: Number(s.refund_window_hours ?? 48),
      // 流量上限 = 这张订单买的流量 × trafficPercent%，最多 trafficLimitMb（封顶）
      trafficLimitMb: Number(s.refund_traffic_limit_mb ?? 51200),
      trafficPercent: Number(s.refund_traffic_percent ?? 10),
      // 1 = 新购，2 = 续费
      includeRenewal: types.includes(2),
      maxPerUser: Number(s.refund_max_per_user ?? 1),
      feeRefundable: Boolean(s.refund_fee_refundable),
      remindHours: Number(s.refund_remind_hours ?? 6),
      cancelMinutes: Number(s.refund_cancel_minutes ?? 10),
      operatorTgIds: String(s.refund_operator_tg_ids || ''),
      tgChatId: String(s.refund_tg_chat_id || ''),
      tgThreadId: Number(s.refund_tg_thread_id || 0),
      botTokenSet: Boolean(s.refund_bot_token_set),
    },
    rejectCodes: (Array.isArray(data?.reject_codes) ? data.reject_codes : []).map(function toOption(item) {
      const text = String(item.text || '')
      return {
        code: String(item.code),
        text,
        // 选项上显示的短名字（收款码无效的预设文案很长）；老后端没有就用预设文案
        label: String(item.label || text),
        // 能不能改写预设文案（custom 必须写；收款码无效可以改成「您上传的是支付宝账单截图…」）
        editable: Boolean(item.editable ?? item.code === 'custom'),
        // 用这个理由拒绝后用户能就这张订单重新申请（收款码无效）
        resubmit: Boolean(item.resubmit),
      }
    }),
    panelUrl: String(data?.panel_url || ''),
  }
}

export async function fetchRefundConfig() {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('refund/config'))
  return normalizeConfig(payload?.data)
}

export async function saveRefundConfig(form) {
  const payload = await requestDashboardMutation(buildSecureV2ApiUrl('refund/config/save'), {
    refund_enable: Boolean(form.enabled),
    refund_window_hours: Number(form.windowHours),
    refund_traffic_limit_mb: Number(form.trafficLimitMb),
    refund_traffic_percent: Number(form.trafficPercent),
    refund_order_types: form.includeRenewal ? [1, 2] : [1],
    refund_max_per_user: Number(form.maxPerUser),
    refund_fee_refundable: Boolean(form.feeRefundable),
    refund_remind_hours: Number(form.remindHours),
    refund_cancel_minutes: Number(form.cancelMinutes),
    refund_operator_tg_ids: String(form.operatorTgIds || '').trim(),
    refund_tg_chat_id: String(form.tgChatId || '').trim(),
    refund_tg_thread_id: Number(form.tgThreadId || 0),
  })
  return normalizeConfig(payload?.data)
}

/** 生成（或重新生成）机器人密钥。明文只在这一次返回 */
export async function rotateRefundBotToken() {
  const payload = await requestDashboardMutation(buildSecureV2ApiUrl('refund/config/token'), {})
  return String(payload?.data?.token || '')
}
