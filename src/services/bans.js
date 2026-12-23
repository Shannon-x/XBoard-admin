import {
  buildSecureV2ApiUrl,
  requestDashboardApi,
  requestDashboardMutation,
} from './api'
import { formatBytes, formatTimestamp } from '../utils/format'

/**
 * 封禁与申诉（admin/ban/* 和 user/ban）。
 * 每次封禁留一条记录：原因、给用户看的说明、内部备注、有没有发邮件、能不能申诉。
 * 申诉是一张分类为 appeal 的工单，对话在工单页；通过（解封）和驳回走这里的接口，结果会邮件通知用户。
 */

export const APPEAL_STATE = {
  pending: { text: '处理中', type: 'warning' },
  rejected: { text: '已驳回', type: 'info' },
  approved: { text: '已通过', type: 'success' },
  closed: { text: '已关闭', type: 'info' },
}

export const APPEAL_CATEGORY = 'appeal'

export function createEmptyBansPagination() {
  return { page: 1, pageSize: 15, total: 0 }
}

export function createEmptyBanOverview() {
  return {
    active: 0,
    appealing: 0,
    waitingReply: 0,
    lifted30d: 0,
    reasons: [],
    settings: { notify: true, appeal: true, appealMax: 2 },
  }
}

function normalizeSettings(raw) {
  return {
    notify: Boolean(raw?.ban_notify_enable ?? true),
    appeal: Boolean(raw?.ban_appeal_enable ?? true),
    appealMax: Number(raw?.ban_appeal_max ?? 2),
  }
}

function normalizeOverview(data) {
  return {
    active: Number(data?.active || 0),
    appealing: Number(data?.appealing || 0),
    waitingReply: Number(data?.waiting_reply || 0),
    lifted30d: Number(data?.lifted_30d || 0),
    reasons: (Array.isArray(data?.reasons) ? data.reasons : []).map(function toReason(item) {
      return { code: String(item.code), label: String(item.label || item.code), text: String(item.text || '') }
    }),
    settings: normalizeSettings(data?.settings),
  }
}

export function normalizeBan(raw) {
  const user = raw?.user || null
  const state = raw?.appeal_state ? String(raw.appeal_state) : ''
  const stateInfo = APPEAL_STATE[state] || { text: '', type: 'info' }
  const bannedAt = Number(raw?.banned_at || 0)
  return {
    id: Number(raw?.id || 0),
    userId: Number(raw?.user_id || 0),
    email: user?.email ? String(user.email) : '',
    userGone: !user,
    active: !raw?.lifted_at,
    source: String(raw?.source || ''),
    sourceText: String(raw?.source_label || raw?.source || '--'),
    reasonCode: String(raw?.reason_code || 'other'),
    reasonText: String(raw?.reason_label || '--'),
    reason: String(raw?.reason || ''),
    note: String(raw?.note || ''),
    operator: String(raw?.operator || ''),
    bannedAt: bannedAt ? formatTimestamp(bannedAt) : '时间未知',
    notifiedAt: raw?.notified_at ? formatTimestamp(raw.notified_at) : '',
    allowAppeal: Boolean(raw?.allow_appeal),
    appealCount: Number(raw?.appeal_count || 0),
    appealTicketId: Number(raw?.appeal_ticket_id || 0),
    appealState: state,
    appealStateText: stateInfo.text,
    appealStateType: stateInfo.type,
    // 用户发了消息、管理员还没回
    appealWaiting: Boolean(raw?.appeal_waiting),
    appealAt: raw?.appeal_at ? formatTimestamp(raw.appeal_at) : '',
    appealDecidedAt: raw?.appeal_decided_at ? formatTimestamp(raw.appeal_decided_at) : '',
    liftedAt: raw?.lifted_at ? formatTimestamp(raw.lifted_at) : '',
    liftedBy: String(raw?.lifted_by || ''),
    liftMessage: String(raw?.lift_message || ''),
    // 以下只有详情接口带
    appealMax: Number(raw?.appeal_max || 0),
    deleteAt: raw?.delete_at ? formatTimestamp(raw.delete_at) : '',
    restorablePlan: raw?.restorable_plan
      ? {
          name: String(raw.restorable_plan.plan_name || `套餐 ${raw.restorable_plan.plan_id}`),
          expiredAt: raw.restorable_plan.expired_at ? formatTimestamp(raw.restorable_plan.expired_at) : '长期有效',
          transferText: formatBytes(raw.restorable_plan.transfer_enable),
          enforcedAt: formatTimestamp(raw.restorable_plan.enforced_at),
        }
      : null,
  }
}

/** 数量、原因字典和设置；原因的名称和说明以后端为准，不在前端另写一份 */
export async function fetchBanOverview() {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('ban/overview'))
  return normalizeOverview(payload?.data)
}

export async function fetchBans(options = {}) {
  const current = Number(options.page || 1)
  const pageSize = Number(options.pageSize || 15)
  const body = { current, pageSize, status: options.status || 'active' }
  if (options.reasonCode) body.reason_code = options.reasonCode
  if (options.source) body.source = options.source
  if (options.keyword) body.keyword = options.keyword

  const payload = await requestDashboardMutation(buildSecureV2ApiUrl('ban/fetch'), body)
  const rows = Array.isArray(payload?.data) ? payload.data : []
  return {
    list: rows.map(normalizeBan),
    pagination: { page: current, pageSize, total: Number(payload?.total ?? 0) },
  }
}

/** 一个用户当前的封禁、以前的封禁记录、近期滥用预警。没被封时 ban 为 null */
export async function fetchBanDetail(userId) {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('ban/detail', [['user_id', userId]]))
  const data = payload?.data ?? {}
  return {
    ban: data.ban ? normalizeBan(data.ban) : null,
    history: (Array.isArray(data.history) ? data.history : []).map(normalizeBan),
    abuseAlerts: (Array.isArray(data.abuse_alerts) ? data.abuse_alerts : []).map(function toAlert(item) {
      return {
        id: Number(item.id),
        ruleText: String(item.rule_label || ''),
        summary: String(item.summary || ''),
        lastAt: formatTimestamp(item.last_at),
      }
    }),
  }
}

/**
 * 封禁选中的用户。updateExisting 为 true 时，已经封着的改原因、按需补发通知；
 * 否则已经封着的跳过。返回各处理了几个人。
 */
export async function banUsers({ userIds, reasonCode, reason, note, notify, allowAppeal, updateExisting = false }) {
  const payload = await requestDashboardMutation(buildSecureV2ApiUrl('user/ban'), {
    scope: 'selected',
    user_ids: userIds.map(Number),
    reason_code: reasonCode,
    reason: reason || '',
    note: note || '',
    notify: notify ? 1 : 0,
    allow_appeal: allowAppeal ? 1 : 0,
    update_existing: updateExisting ? 1 : 0,
  })
  const data = payload?.data ?? {}
  return {
    banned: Number(data.banned || 0),
    updated: Number(data.updated || 0),
    skipped: Number(data.skipped || 0),
  }
}

/** 解封；申诉正在处理时等于通过申诉，message 会写进工单并发给用户 */
export async function liftBan({ userId, message, notify, restorePlan }) {
  return requestDashboardMutation(buildSecureV2ApiUrl('ban/lift'), {
    user_id: Number(userId),
    message: message || '',
    notify: notify ? 1 : 0,
    restore_plan: restorePlan ? 1 : 0,
  })
}

/** 驳回申诉，账号继续封着；final 表示这次封禁不再接受申诉 */
export async function rejectBanAppeal({ banId, message, final, notify }) {
  return requestDashboardMutation(buildSecureV2ApiUrl('ban/reject'), {
    id: Number(banId),
    message,
    final: final ? 1 : 0,
    notify: notify ? 1 : 0,
  })
}

export async function saveBanSettings(form) {
  const payload = await requestDashboardMutation(buildSecureV2ApiUrl('ban/config/save'), {
    ban_notify_enable: form.notify ? 1 : 0,
    ban_appeal_enable: form.appeal ? 1 : 0,
    ban_appeal_max: Number(form.appealMax),
  })
  return normalizeSettings(payload?.data?.settings ?? payload?.data)
}
