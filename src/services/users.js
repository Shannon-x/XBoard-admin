import {
  buildSecureV2ApiUrl,
  getDashboardApiHeaders,
  requestDashboardApi,
  requestDashboardMutation,
} from './api'
import { signalAuthExpired } from './auth'
import { formatBytes as formatBytesCompact } from '../utils/format'

export function createEmptyManagedUsers() {
  return []
}

export function createEmptyManagedUsersPagination() {
  return {
    page: 1,
    pageSize: 10,
    total: 0,
  }
}

export function createEmptyManagedUsersFilters() {
  return {
    filter: [],
    sort: [],
  }
}

function formatTimestamp(value) {
  const timestamp = Number(value || 0)

  if (!timestamp) {
    return '--'
  }

  const date = new Date(timestamp * 1000)

  if (Number.isNaN(date.getTime())) {
    return '--'
  }

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')

  return `${year}-${month}-${day} ${hours}:${minutes}`
}

// 列表里的流量用全站统一的紧凑写法（300 GB、12.4 GB），不再一律两位小数（300.00 GB 在窄列里会折行）
const formatBytes = formatBytesCompact

function normalizeUser(user) {
  const isBanned = Boolean(user?.banned)
  // 自助注销：冷静期里套餐已停用、用户登录可撤回；已注销的这一行是匿名空壳（邮箱是占位值，原邮箱在「账号注销」页）
  const accountDeleted = Boolean(user?.account_deleted_at)
  const deletionPending = !accountDeleted && Boolean(user?.deletion_due_at)
  const planName = user?.plan?.name || '--'
  const groupName = user?.group?.name || '--'
  const inviteEmail = user?.invite_user?.email || '--'
  const totalUsed = Number(user?.u || 0) + Number(user?.d || 0)
  const transferEnable = Number(user?.transfer_enable || 0)
  const remainTraffic = Math.max(transferEnable - totalUsed, 0)

  return {
    id: Number(user?.id || 0),
    email: String(user?.email || '--'),
    planId: user?.plan_id || null,
    planName,
    groupId: user?.group_id || null,
    groupName,
    inviteUserId: user?.invite_user_id || null,
    inviteUserEmail: inviteEmail,
    // 余额/佣金统一以「元」处理：user/fetch 由后端 transformUserData 已 ÷100 返回「元」；
    // user/getUserInfoById 返回原始「分」，故在该接口 wrapper 里单独 ÷100（见下方 getUserInfoById）。
    // 此处 normalizeUser 一律不再除，避免对列表口径重复除导致 100 倍偏小。
    balance: Number(user?.balance || 0).toFixed(2),
    commissionBalance: Number(user?.commission_balance || 0).toFixed(2),
    transferEnable: formatBytes(transferEnable),
    transferEnableRaw: transferEnable,
    totalUsed: formatBytes(totalUsed),
    totalUsedRaw: totalUsed,
    remainTraffic: formatBytes(remainTraffic),
    upload: formatBytes(user?.u),
    uploadRaw: Number(user?.u || 0),
    download: formatBytes(user?.d),
    downloadRaw: Number(user?.d || 0),
    speedLimit: user?.speed_limit || null,
    deviceLimit: user?.device_limit || null,
    onlineCount: Number(user?.online_count || 0),
    expiredAt: formatTimestamp(user?.expired_at),
    expiredAtRaw: user?.expired_at || null,
    nextResetAt: formatTimestamp(user?.next_reset_at),
    nextResetAtRaw: user?.next_reset_at || null,
    lastResetAt: formatTimestamp(user?.last_reset_at),
    lastResetAtRaw: user?.last_reset_at || null,
    createdAt: formatTimestamp(user?.created_at),
    lastLoginAt: formatTimestamp(user?.last_login_at),
    // 邮箱软验证：exempt（上线前注册的老用户，免验证）/ verified / pending（纳入流程未验证）/ none（还没纳入）；退信暂停投递单独标
    emailVerified: Boolean(user?.email_verified_at),
    emailVerifyStartedAt: user?.email_verify_started_at ? Number(user.email_verify_started_at) : null,
    emailVerifyState: accountDeleted
      ? 'none'
      : user?.email_verified_at
      ? (user?.email_verify_source === 'legacy' ? 'exempt' : 'verified')
      : user?.email_verify_started_at ? 'pending' : 'none',
    mailSuppressed: Boolean(user?.mail_suppressed_at),
    isBanned,
    banned: user?.banned ? 1 : 0,
    accountDeleted,
    deletionPending,
    deletionDueAt: formatTimestamp(user?.deletion_due_at),
    statusText: accountDeleted ? '已注销' : deletionPending ? '注销中' : isBanned ? '已封禁' : '正常',
    statusType: accountDeleted ? 'info' : deletionPending ? 'warning' : isBanned ? 'danger' : 'success',
    uuid: user?.uuid || '--',
    token: user?.token || '',
    subscribeUrl: user?.subscribe_url || '',
    remindExpire: Boolean(user?.remind_expire),
    remindTraffic: Boolean(user?.remind_traffic),
    commissionRate: user?.commission_rate ?? null,
    commissionType: user?.commission_type ?? 0,
    discount: user?.discount ?? null,
    isAdmin: Boolean(user?.is_admin),
    isStaff: Boolean(user?.is_staff),
    remarks: user?.remarks || '',
    // 增值节点组三来源：套餐「包含」由套餐决定（页面按 plan_id 查）、已购在 plan_options.addon_groups、
    // 管理员手动授予在 admin_group_ids；本周期加购流量记账在 transfer_topup（含在 transfer_enable 里）
    planOptions: user?.plan_options && typeof user.plan_options === 'object' ? user.plan_options : null,
    adminGroupIds: Array.isArray(user?.admin_group_ids) ? user.admin_group_ids.map(Number).filter(Boolean) : [],
    transferTopupRaw: Number(user?.transfer_topup || 0),
    autoRenew: Boolean(user?.auto_renew),
  }
}

export async function fetchManagedUsers(options = {}) {
  const current = Number(options.page || 1)
  const pageSize = Number(options.pageSize || 10)
  const queryEntries = [
    ['current', current],
    ['pageSize', pageSize],
  ]

  const apiUrl = buildSecureV2ApiUrl('user/fetch', queryEntries)
  const body = {}

  if (Array.isArray(options.filter) && options.filter.length > 0) {
    body.filter = options.filter
  }

  if (Array.isArray(options.sort) && options.sort.length > 0) {
    body.sort = options.sort
  }

  const payload = await requestDashboardMutation(apiUrl, body)
  const rawData = payload?.data ?? {}
  const listSource = Array.isArray(rawData?.data) ? rawData.data : (Array.isArray(rawData) ? rawData : [])

  // Xboard API can return pagination at different nesting levels。
  // 用 ?? 而不是 ||：当列表为空（total: 0）时不要把它当成 missing 而错当后备值。
  const total = Number(
    rawData?.total
    ?? payload?.data?.total
    ?? payload?.total
    ?? 0
  )
  const currentPage = Number(
    rawData?.current_page
    ?? payload?.data?.current_page
    ?? payload?.current_page
    ?? current
  )
  const perPage = Number(
    rawData?.per_page
    ?? payload?.data?.per_page
    ?? payload?.per_page
    ?? pageSize
  )


  return {
    list: listSource.map(function mapUser(user) {
      return normalizeUser(user)
    }),
    pagination: {
      page: currentPage,
      pageSize: perPage,
      total: total,
    },
  }
}

export async function getUserInfoById(id) {
  const apiUrl = buildSecureV2ApiUrl('user/getUserInfoById', [['id', id]])
  const payload = await requestDashboardApi(apiUrl)
  const user = payload?.data
  // 与 user/fetch 不同：后端 getUserInfoById 直接返回原始模型，balance/commission_balance
  // 仍是「分」，没像列表那样 ÷100。这里补偿成「元」，使其与列表口径一致后再交给 normalizeUser。
  if (user && typeof user === 'object') {
    if (user.balance != null) user.balance = Number(user.balance) / 100
    if (user.commission_balance != null) user.commission_balance = Number(user.commission_balance) / 100
  }
  return normalizeUser(user)
}

export async function updateManagedUser(userData) {
  const apiUrl = buildSecureV2ApiUrl('user/update')
  return requestDashboardMutation(apiUrl, userData)
}

export async function generateManagedUser(data) {
  const apiUrl = buildSecureV2ApiUrl('user/generate')
  return requestDashboardMutation(apiUrl, data)
}

export async function banManagedUsers(data) {
  const apiUrl = buildSecureV2ApiUrl('user/ban')
  return requestDashboardMutation(apiUrl, data)
}

/** 邮箱验证：action = verify（标记已验证）| send（重发验证邮件）| reset（重新要求验证） */
export async function emailVerifyManagedUser(id, action) {
  const apiUrl = buildSecureV2ApiUrl('user/emailVerify')
  return requestDashboardMutation(apiUrl, { id: Number(id), action })
}

export async function resetManagedUserSecret(id) {
  const apiUrl = buildSecureV2ApiUrl('user/resetSecret')
  return requestDashboardMutation(apiUrl, { id: Number(id) })
}

export async function sendMailToUsers(data) {
  const apiUrl = buildSecureV2ApiUrl('user/sendMail')
  return requestDashboardMutation(apiUrl, data)
}

export async function dumpUsersCSV(data) {
  const apiUrl = buildSecureV2ApiUrl('user/dumpCSV')
  // CSV 返回 blob，保留原生 fetch，但 401/403 走统一 signalAuthExpired。
  const headers = {
    ...getDashboardApiHeaders(),
    'Content-Type': 'application/json',
  }
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  })

  if (response.status === 401 || response.status === 403) {
    signalAuthExpired(`csv:${response.status}`)
    throw new Error('登录状态已失效，请重新登录')
  }
  if (!response.ok) {
    throw new Error(`导出失败: ${response.status}`)
  }

  const blob = await response.blob()
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `users_${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}

export async function destroyManagedUser(id) {
  const apiUrl = buildSecureV2ApiUrl('user/destroy')
  return requestDashboardMutation(apiUrl, { id: Number(id) })
}

export async function setInviteUser(id, inviteUserEmail) {
  const apiUrl = buildSecureV2ApiUrl('user/setInviteUser')
  return requestDashboardMutation(apiUrl, {
    id: Number(id),
    invite_user_email: inviteUserEmail,
  })
}

export async function fetchUserTrafficStats(userId, options = {}) {
  const current = Number(options.page || 1)
  const pageSize = Number(options.pageSize || 10)
  const queryEntries = [
    ['user_id', userId],
    ['current', current],
    ['pageSize', pageSize],
  ]
  const apiUrl = buildSecureV2ApiUrl('stat/getStatUser', queryEntries)
  const payload = await requestDashboardApi(apiUrl)
  const list = Array.isArray(payload?.data) ? payload.data : []
  const total = Number(payload?.total || 0)

  return {
    list: list.map(item => {
      const u = Number(item.u || 0)
      const d = Number(item.d || 0)
      
      const formatBytes = (val) => {
        const units = ["B", "KB", "MB", "GB", "TB", "PB"]
        let size = Number(val || 0)
        let index = 0
        while (size >= 1024 && index < units.length - 1) {
          size /= 1024
          index++
        }
        return `${size.toFixed(2)} ${units[index]}`
      }

      const date = new Date((item.record_at || 0) * 1000)
      const dateStr = date.getTime() ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '--'

      return {
        id: item.id,
        recordAt: item.record_at,
        date: dateStr,
        serverRate: item.server_rate || '1.0',
        u: u,
        d: d,
        total: u + d,
        uText: formatBytes(u),
        dText: formatBytes(d),
        totalText: formatBytes(u + d)
      }
    }),
    pagination: {
      page: current,
      pageSize,
      total,
    }
  }
}

