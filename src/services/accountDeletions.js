import {
  buildSecureV2ApiUrl,
  requestDashboardApi,
  requestDashboardMutation,
} from './api'
import { formatBytes, formatCents, formatTimestamp } from '../utils/format'

/**
 * 账号注销（admin/account-deletion/*）：用户在设置页自助申请注销。
 * 申请后套餐立即停用、进入冷静期（用户登录可撤回）；冷静期满后台任务每小时自动执行：
 * 账号匿名化，原邮箱、订单、支付、退款、工单等证据存进注销存档，保留期满自动清除。
 * 这里只读 + 改设置：执行、撤回都不经过管理员。金额一律是后端的「分」。
 */

export const DELETION_STATUS = {
  pending: { text: '冷静期', type: 'warning' },
  completed: { text: '已注销', type: 'danger' },
  cancelled: { text: '已撤回', type: 'info' },
  purged: { text: '存档已清除', type: 'info' },
}

export const DELETION_REASON = {
  not_needed: '不再需要',
  too_expensive: '价格太高',
  quality: '速度或稳定性不满意',
  privacy: '隐私顾虑',
  switching: '换用其他服务',
  other: '其他原因',
}

const VERIFY_METHOD = {
  password: '登录密码',
  email_code: '邮箱验证码',
}

// 冷静期满但暂时不能执行的原因（后端 AccountDeletionEligibility），下一小时自动重试
const SKIP_REASON = {
  staff_account: '账号在冷静期内被设成了管理员 / 客服，不会执行',
  refund_in_progress: '有退款正在处理，处理完才会执行',
  unpaid_order: '有未支付的订单或充值，等它超时取消后执行',
  order_processing: '有订单正在开通，开通完再执行',
  withdrawal_in_progress: '有佣金提现正在处理，处理完才会执行',
}

const TIMELINE_ACTION = {
  requested: '用户提交注销申请',
  cancelled: '用户撤回',
  skipped: '到期但暂不能执行',
  completed: '已执行注销',
  purged: '保留期满，存档已清除',
}

const WARNING_TEXT = {
  restore_skipped: '撤回时发现冷静期内套餐被后台改过，没有按申请前的样子恢复，请到用户管理里核对。',
}

const ORDER_STATUS = { 0: '待支付', 1: '开通中', 2: '已取消', 3: '已完成', 4: '已折抵' }
const ORDER_TYPE = { 1: '新购', 2: '续费', 3: '套餐变更', 4: '流量重置', 5: '流量加购' }
const RECHARGE_STATUS = { 0: '待支付', 2: '已取消', 3: '已到账' }
const REFUND_STATUS = { pending: '待处理', processing: '处理中', refunded: '已退款', rejected: '已拒绝', cancelled: '用户已撤销' }
const WITHDRAWAL_STATUS = { 0: '待处理', 1: '已完成', 2: '已驳回', 3: '已取消' }
const TICKET_STATUS = { 0: '开启', 1: '已关闭' }
const DOCUMENT_KIND = { receipt: '收据', invoice: '续费账单', refund: '退款凭证' }

export function createEmptyDeletionsPagination() {
  return { page: 1, pageSize: 15, total: 0 }
}

function money(value) {
  return `¥${formatCents(value)}`
}

// 列表里用的短时间：同一年的不重复写年份
function formatShortTime(value) {
  const full = formatTimestamp(value)
  if (full === '--') return full
  return full.startsWith(`${new Date().getFullYear()}-`) ? full.slice(5) : full
}

function durationText(days) {
  const n = Number(days || 0)
  if (n > 0 && n % 365 === 0) return `${n / 365} 年`
  return `${n} 天`
}

function normalizeTimeline(entry) {
  const action = String(entry?.action || '')
  return {
    at: formatTimestamp(entry?.at),
    action,
    text: TIMELINE_ACTION[action] || action,
    note: String(entry?.note || ''),
  }
}

function list(value) {
  return Array.isArray(value) ? value : []
}

/** 注销时整理的证据存档：原样保留一份 raw 供下载，再整理一份给页面展示 */
function normalizeEvidence(raw) {
  if (!raw || typeof raw !== 'object') return null
  const account = raw.account || {}
  const summary = raw.orders_summary || {}
  return {
    raw,
    version: Number(raw.version || 0),
    generatedAt: formatTimestamp(raw.generated_at),
    account: {
      email: String(account.email || '--'),
      registeredAt: formatTimestamp(account.registered_at),
      lastLoginAt: formatTimestamp(account.last_login_at),
      emailVerifiedAt: formatTimestamp(account.email_verified_at),
      telegramId: account.telegram_id ? String(account.telegram_id) : '',
      inviterId: account.invite_user_id ? Number(account.invite_user_id) : null,
      inviterEmail: account.inviter_email ? String(account.inviter_email) : '',
      inviteCode: account.invite_code ? String(account.invite_code) : '',
      inviteeCount: Number(account.invitee_count || 0),
      remarks: String(account.remarks || ''),
      balanceText: money(account.balance),
      commissionText: money(account.commission_balance),
      planName: account.plan_name ? String(account.plan_name) : (account.plan_id ? `#${account.plan_id}` : ''),
      expiredAt: account.expired_at === null || account.expired_at === undefined ? '长期有效' : formatTimestamp(account.expired_at),
      transferText: formatBytes(account.transfer_enable),
      usedText: formatBytes(account.traffic_used),
    },
    ordersCount: Number(summary.count || 0),
    paidCount: Number(summary.paid_count || 0),
    paidTotalText: money(summary.paid_total),
    orders: list(raw.orders).map(function order(o) {
      return {
        tradeNo: String(o.trade_no || ''),
        typeText: ORDER_TYPE[o.type] || String(o.type ?? ''),
        statusText: ORDER_STATUS[o.status] ?? String(o.status ?? ''),
        paid: Number(o.status) === 3 || Number(o.status) === 4,
        planName: String(o.plan_name || ''),
        amountText: money(o.total_amount),
        balanceText: Number(o.balance_amount || 0) > 0 ? money(o.balance_amount) : '',
        payment: String(o.payment || ''),
        callbackNo: String(o.callback_no || ''),
        createdAt: formatTimestamp(o.created_at),
        paidAt: formatTimestamp(o.paid_at),
      }
    }),
    recharges: list(raw.recharges).map(function recharge(r) {
      return {
        tradeNo: String(r.trade_no || ''),
        statusText: RECHARGE_STATUS[r.status] ?? String(r.status ?? ''),
        payText: money(r.pay_amount),
        creditText: money(r.total_credit),
        payment: String(r.payment_method || ''),
        callbackNo: String(r.callback_no || ''),
        createdAt: formatTimestamp(r.created_at),
        paidAt: formatTimestamp(r.paid_at),
      }
    }),
    refunds: list(raw.refunds).map(function refund(r) {
      return {
        refundNo: String(r.refund_no || ''),
        tradeNo: String(r.trade_no || ''),
        statusText: REFUND_STATUS[r.status] || String(r.status || ''),
        amountText: money(r.amount_total),
        cashText: money(r.amount_cash),
        callbackNo: String(r.callback_no || ''),
        createdAt: formatTimestamp(r.created_at),
        resolvedAt: formatTimestamp(r.resolved_at),
      }
    }),
    tickets: list(raw.tickets).map(function ticket(t) {
      return {
        id: Number(t.id || 0),
        subject: String(t.subject || ''),
        statusText: TICKET_STATUS[t.status] ?? String(t.status ?? ''),
        messages: Number(t.messages || 0),
        createdAt: formatTimestamp(t.created_at),
        updatedAt: formatTimestamp(t.updated_at),
      }
    }),
    withdrawals: list(raw.withdrawals).map(function withdrawal(w) {
      return {
        id: Number(w.id || 0),
        amountText: money(w.amount),
        statusText: WITHDRAWAL_STATUS[w.status] ?? String(w.status ?? ''),
        chain: String(w.chain_code || ''),
        address: String(w.address || ''),
        txid: String(w.txid || ''),
        createdAt: formatTimestamp(w.created_at),
      }
    }),
    enforcements: list(raw.enforcements).map(function enforcement(v) {
      return {
        subject: String(v.subject || ''),
        verdict: String(v.verdict || ''),
        callbackNo: String(v.callback_no || ''),
        checkedAt: formatTimestamp(v.checked_at),
      }
    }),
    documents: list(raw.documents).map(function doc(d) {
      return {
        kindText: DOCUMENT_KIND[d.kind] || String(d.kind || ''),
        docNo: String(d.doc_no || ''),
        amountText: money(d.amount),
        createdAt: formatTimestamp(d.created_at),
      }
    }),
  }
}

export function normalizeDeletion(raw) {
  const status = String(raw?.status || 'pending')
  const statusInfo = DELETION_STATUS[status] || { text: raw?.status_label || status, type: 'info' }
  const reason = String(raw?.reason || '')
  const rules = raw?.rules && typeof raw.rules === 'object' ? raw.rules : null
  const meta = raw?.meta && typeof raw.meta === 'object' ? raw.meta : {}
  const forfeitedBalance = Number(raw?.forfeited_balance || 0)
  const forfeitedCommission = Number(raw?.forfeited_commission || 0)
  const lastSkip = raw?.last_skip ? String(raw.last_skip) : ''
  const email = raw?.email ? String(raw.email) : ''

  return {
    id: Number(raw?.id || 0),
    userId: Number(raw?.user_id || 0),
    email,
    emailText: email || (status === 'purged' ? '已随存档清除' : '--'),
    status,
    statusText: statusInfo.text,
    statusType: statusInfo.type,
    requestedAt: formatTimestamp(raw?.requested_at),
    requestedShort: formatShortTime(raw?.requested_at),
    dueAt: formatTimestamp(raw?.due_at),
    dueShort: formatShortTime(raw?.due_at),
    dueAtRaw: Number(raw?.due_at || 0),
    cancelledAt: formatTimestamp(raw?.cancelled_at),
    completedAt: formatTimestamp(raw?.completed_at),
    completedShort: formatShortTime(raw?.completed_at),
    purgeAt: formatTimestamp(raw?.purge_at),
    purgeShort: formatShortTime(raw?.purge_at),
    purgedAt: formatTimestamp(raw?.purged_at),
    verifyText: VERIFY_METHOD[raw?.verify_method] || String(raw?.verify_method || '--'),
    requestIp: String(raw?.request_ip || ''),
    requestUa: String(raw?.request_ua || ''),
    termsVersion: String(raw?.terms_version || ''),
    reason,
    reasonText: DELETION_REASON[reason] || reason,
    reasonNote: String(raw?.reason_text || ''),
    forfeitedBalance,
    forfeitedCommission,
    forfeitedBalanceText: money(forfeitedBalance),
    forfeitedCommissionText: money(forfeitedCommission),
    hasForfeit: forfeitedBalance > 0 || forfeitedCommission > 0,
    paidCount: Number(raw?.paid_count || 0),
    paidTotalText: money(raw?.paid_total),
    lastSkip,
    lastSkipText: lastSkip ? (SKIP_REASON[lastSkip] || lastSkip) : '',
    rulesText: rules
      ? `冷静期 ${durationText(rules.cooling_days)} · 存档保留 ${durationText(rules.retention_days)} · ${rules.rejoin_no_newbie ? '重新注册不享新用户优惠' : '重新注册照常享新用户优惠'}`
      : '',
    retentionLabel: String(raw?.retention_label || ''),
    warnings: list(meta.warnings).map(function warning(code) { return WARNING_TEXT[code] || String(code) }),
    timeline: list(meta.timeline).map(normalizeTimeline),
    // 只有详情接口带
    evidence: normalizeEvidence(raw?.evidence),
    hasFreezeSnapshot: Boolean(raw?.freeze_snapshot),
  }
}

export async function fetchAccountDeletions(options = {}) {
  const current = Number(options.page || 1)
  const pageSize = Number(options.pageSize || 15)
  const body = { current, pageSize }
  if (options.status) body.status = options.status
  if (options.keyword) body.keyword = options.keyword

  const payload = await requestDashboardMutation(buildSecureV2ApiUrl('account-deletion/fetch'), body)
  const rows = Array.isArray(payload?.data) ? payload.data : []
  return {
    list: rows.map(normalizeDeletion),
    pagination: { page: current, pageSize, total: Number(payload?.total ?? 0) },
  }
}

export async function fetchAccountDeletionStats() {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('account-deletion/stats'))
  const data = payload?.data ?? {}
  return {
    pending: Number(data.pending || 0),
    completed: Number(data.completed || 0),
    cancelled: Number(data.cancelled || 0),
    purged: Number(data.purged || 0),
    nextDueAt: data.next_due_at ? formatTimestamp(data.next_due_at) : '',
  }
}

export async function fetchAccountDeletionDetail(id) {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('account-deletion/detail', [['id', id]]))
  return normalizeDeletion(payload?.data)
}

function normalizeConfig(data) {
  const s = data?.settings ?? {}
  return {
    enabled: Boolean(s.account_deletion_enable),
    coolingDays: Number(s.account_deletion_cooling_days ?? 7),
    retentionDays: Number(s.account_deletion_retention_days ?? 1095),
    rejoinNoNewbie: s.account_deletion_rejoin_no_newbie === undefined ? true : Boolean(s.account_deletion_rejoin_no_newbie),
  }
}

export async function fetchAccountDeletionConfig() {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('account-deletion/config'))
  return normalizeConfig(payload?.data)
}

export async function saveAccountDeletionConfig(form) {
  const payload = await requestDashboardMutation(buildSecureV2ApiUrl('account-deletion/config/save'), {
    account_deletion_enable: form.enabled ? 1 : 0,
    account_deletion_cooling_days: Number(form.coolingDays),
    account_deletion_retention_days: Number(form.retentionDays),
    account_deletion_rejoin_no_newbie: form.rejoinNoNewbie ? 1 : 0,
  })
  return normalizeConfig(payload?.data)
}
