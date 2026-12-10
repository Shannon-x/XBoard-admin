import {
  buildSecureV2ApiUrl,
  requestDashboardApi,
  requestDashboardMutation,
} from './api'

// 与后端 CommissionNotifier::FREQUENCIES 一致
const COMMISSION_NOTIFY_FREQUENCIES = ['instant', 'daily', 'weekly']

/**
 * 滥用预警（后端 abuse 组，见 Xboard-sh App\Services\Abuse\AbuseConfig）：
 * [表单键, 后端键, 类型, 默认值]。阈值填 0 表示不看这一条，流量的几个阈值单位是 GB。
 * planOverrides / nodeExempt 两项是数组：某个套餐在某条判定上单独的阈值、某个节点不参与哪几条规则。
 */
const ABUSE_SETTING_FIELDS = [
  ['abuseEnable', 'abuse_enable', 'bool', false],
  ['abuseNotifyTelegram', 'abuse_notify_telegram', 'bool', true],
  ['abuseNotifyEmail', 'abuse_notify_email', 'bool', true],
  ['abuseAlertEmails', 'abuse_alert_emails', 'text', ''],
  ['abuseShareEnable', 'abuse_share_enable', 'bool', true],
  ['abuseShareOnline', 'abuse_share_online', 'int', 6],
  ['abuseShareOnlineMinutes', 'abuse_share_online_minutes', 'int', 30],
  ['abuseShareDaily', 'abuse_share_daily', 'int', 15],
  ['abuseTrafficEnable', 'abuse_traffic_enable', 'bool', true],
  ['abuseTrafficDaily', 'abuse_traffic_daily', 'int', 100],
  ['abuseTrafficSpike', 'abuse_traffic_spike', 'int', 30],
  ['abuseTrafficSpikeMultiple', 'abuse_traffic_spike_multiple', 'int', 5],
  ['abuseScanEnable', 'abuse_scan_enable', 'bool', true],
  ['abuseScanSensitive', 'abuse_scan_sensitive', 'int', 50],
  ['abuseScanSilent', 'abuse_scan_silent', 'int', 300],
  ['abuseScanPorts', 'abuse_scan_ports', 'int', 100],
  ['abuseScanBrute', 'abuse_scan_brute', 'int', 300],
  ['abuseSensitivePorts', 'abuse_sensitive_ports', 'text', '21,22,23,135,139,445,1433,1521,2323,2375,3306,3389,5432,5555,5900,5985,6379,7547,9200,11211,27017'],
  ['abuseSpamEnable', 'abuse_spam_enable', 'bool', true],
  ['abuseSpamConns', 'abuse_spam_conns', 'int', 30],
  ['abuseSpamServers', 'abuse_spam_servers', 'int', 10],
  ['abuseMailPorts', 'abuse_mail_ports', 'text', '25,465,587,2525'],
  ['abuseP2pEnable', 'abuse_p2p_enable', 'bool', true],
  ['abuseP2pPeers', 'abuse_p2p_peers', 'int', 300],
  ['abuseP2pTrackers', 'abuse_p2p_trackers', 'int', 20],
  ['abuseTrackerPorts', 'abuse_tracker_ports', 'text', '6881-6889,6969'],
  ['abuseFloodEnable', 'abuse_flood_enable', 'bool', true],
  ['abuseFloodConns', 'abuse_flood_conns', 'int', 30000],
  ['abuseFloodTarget', 'abuse_flood_target', 'int', 5000],
  ['abuseShareDevices', 'abuse_share_devices', 'int', 2],
  ['abuseTrafficNew', 'abuse_traffic_new', 'int', 20],
  ['abuseTrafficNewDays', 'abuse_traffic_new_days', 'int', 3],
  ['abuseWatchEnable', 'abuse_watch_enable', 'bool', true],
  ['abuseWatchHits', 'abuse_watch_hits', 'int', 1],
  ['abuseWatchDomains', 'abuse_watch_domains', 'text', ''],
  ['abuseMultiEnable', 'abuse_multi_enable', 'bool', true],
  ['abuseMultiAccounts', 'abuse_multi_accounts', 'int', 4],
  ['abuseBotEnable', 'abuse_bot_enable', 'bool', true],
  ['abuseBotHours', 'abuse_bot_hours', 'int', 20],
  ['abuseBotDays', 'abuse_bot_days', 'int', 3],
  ['abuseBotHourMb', 'abuse_bot_hour_mb', 'int', 50],
  ['abusePlanOverrides', 'abuse_plan_overrides', 'planOverrides', []],
  ['abuseNodeExempt', 'abuse_node_exempt', 'nodeExempt', []],
]

export function createEmptySiteSettings() {
  return {
    logo: '',
    forceHttps: false,
    stopRegister: false,
    appName: '',
    appDescription: '',
    appUrl: '',
    subscribeUrl: '',
    tryOutPlanId: 0,
    tryOutHour: 0,
    tosUrl: '',
    currency: '',
    currencySymbol: '',
    emailVerify: false,
    safeModeEnable: false,
    banGmailAlias: true,
    securePath: 'change-me',
    emailWhitelistEnable: false,
    emailWhitelistSuffix: '',
    enableCaptcha: false,
    captchaType: 'recaptcha',
    recaptchaKey: '',
    recaptchaSiteKey: '',
    recaptchaV3SecretKey: '',
    recaptchaV3SiteKey: '',
    recaptchaV3ScoreThreshold: 0.5,
    turnstileSecretKey: '',
    turnstileSiteKey: '',
    googleLoginEnable: false,
    googleClientId: '',
    googleClientSecret: '',
    googleRedirectUri: '',
    googleCallbackUrl: '',
    ipRegisterLimit: true,
    registerLimitCount: 2,
    registerLimitDuration: 60,
    passwordLimit: true,
    passwordTryCount: 5,
    passwordLimitDuration: 60,
    adminSessionDays: 7,
    recaptchaEnable: false,
    planChangeEnable: false,
    resetTrafficMethod: 1,
    surplusEnable: false,
    newOrderEventId: 0,
    renewOrderEventId: 0,
    changeOrderEventId: 0,
    showInfoToServerEnable: false,
    showProtocolToServerEnable: false,
    ticketReplyLimit: false,
    ticketActiveSubscriptionRequired: false,
    defaultRemindExpire: false,
    defaultRemindTraffic: false,
    subscribePath: '',
    addonGroupLabel: '',
    // 续费助手：自动续费开关 / 提前小时 / 宽限小时；仪表盘快捷续费提醒提前天数
    autoRenewEnable: true,
    autoRenewLeadHours: 24,
    autoRenewGraceHours: 72,
    renewPromptDays: 7,
    inviteForce: false,
    inviteCommission: 0,
    inviteGenLimit: 0,
    inviteNeverExpire: false,
    commissionFirstTimeEnable: false,
    commissionAutoCheckEnable: false,
    commissionWithdrawLimit: 0,
    // 提现人数门槛：不同付费被邀请人 ≥ N 才能提现（0 = 不限）；划转余额是否同样受限
    commissionWithdrawMinInvitees: 0,
    commissionTransferRequireInvitees: false,
    // 推广增长：被邀请人首单优惠 / 阶梯比例 / 自动周期返佣 / 入账通知 / 月度榜单
    inviteFirstOrderDiscount: 0,
    commissionTierEnable: false,
    commissionTier2Min: 10,
    commissionTier2Rate: 15,
    commissionTier3Min: 30,
    commissionTier3Rate: 20,
    commissionPeriodAutoEnable: false,
    commissionPeriodAutoMinInvitees: 50,
    commissionNotifyEnable: true,
    // 佣金入账通知多久一封：instant 每轮结算 / daily 每天 12:00 / weekly 每周一 12:00
    commissionNotifyFrequency: 'weekly',
    commissionLeaderboardEnable: false,
    commissionWithdrawMethod: '',
    // 提现工作流（链列表 / 单笔上限 / USDT 参考汇率 / 是否必须二维码 / 结算感谢语）
    commissionWithdrawChains: [],
    commissionWithdrawMax: 0,
    commissionWithdrawRateSource: 'auto',
    commissionWithdrawUsdtRate: 0,
    // 自动行情的上浮：percent 在行情价上加 N%，fixed 在行情价上加 N 元；0 = 不上浮
    commissionWithdrawRateMarkupType: 'percent',
    commissionWithdrawRateMarkup: 0,
    commissionWithdrawRequireQrcode: false,
    commissionWithdrawThanks: '',
    // 只读：后端提供的地址格式预设
    commissionWithdrawPresets: [],
    commissionWithdrawNetworks: [],
    withdrawCloseEnable: false,
    commissionDistributionEnable: false,
    commissionDistributionL1: null,
    commissionDistributionL2: null,
    commissionDistributionL3: null,
    serverToken: '',
    serverPullInterval: 60,
    serverPushInterval: 60,
    deviceLimitMode: 1,
    websocketEnable: false,
    websocketUrl: '',
    emailTemplate: 'default',
    emailHost: '',
    emailPort: 25,
    emailUsername: '',
    emailPassword: '',
    emailEncryption: 'none',
    emailFromAddress: '',
    remindMailEnable: false,
    remindTrafficPercent: 80,
    remindTrafficExhaustedEnable: true,
    telegramBotEnable: false,
    telegramBotToken: '',
    telegramDiscussLink: '',
    windowsVersion: '',
    windowsDownloadUrl: '',
    macosVersion: '',
    macosDownloadUrl: '',
    androidVersion: '',
    androidDownloadUrl: '',
    subscribeTemplateSingbox: '',
    subscribeTemplateClash: '',
    subscribeTemplateClashmeta: '',
    subscribeTemplateStash: '',
    subscribeTemplateSurge: '',
    subscribeTemplateSurfboard: '',
    ticketAttachmentEnable: false,
    ticketAttachmentDriver: 'local',
    ticketAttachmentMaxSizeMb: 5,
    ticketAttachmentMaxCount: 5,
    ticketAttachmentAllowedExtensions: 'jpg,jpeg,png,gif,webp,pdf,txt,log,zip',
    ticketAttachmentDailyQuotaMb: 30,
    ticketAttachmentRetentionDays: 365,
    ticketAttachmentS3Endpoint: '',
    ticketAttachmentS3Region: 'auto',
    ticketAttachmentS3Bucket: '',
    ticketAttachmentS3AccessKey: '',
    ticketAttachmentS3SecretKey: '',
    ticketAttachmentS3PathStyle: true,
    ticketAttachmentS3Prefix: 'ticket-attachments',
    ticketAttachmentS3PublicUrl: '',
    // 只读：后端硬上限，表单用来限制输入范围
    ticketAttachmentHardMaxSizeMb: 20,
    ticketAttachmentHardMaxCount: 10,
    // 用户访问记录（Rust 节点 → 面板 → S3），后端 access_log 组
    accessLogEnable: false,
    accessLogInterval: 300,
    accessLogRetentionDays: 30,
    accessLogS3Endpoint: '',
    accessLogS3Region: 'auto',
    accessLogS3Bucket: '',
    accessLogS3AccessKey: '',
    accessLogS3SecretKey: '',
    accessLogS3PathStyle: true,
    accessLogS3Prefix: 'access-logs',
    // 滥用预警（后端 abuse 组），默认值和后端 AbuseConfig 一致
    ...Object.fromEntries(ABUSE_SETTING_FIELDS.map(function toDefault([formKey, , , defaultValue]) {
      return [formKey, defaultValue]
    })),
    // 工单分类：隐藏哪些分类（用户新建时不可选）、是否开放「建议与反馈」
    ticketCategoryHidden: [],
    ticketFeedbackEnable: true,
    // 收据 / 续费账单 / 到期后邮件（后端 email 组里的 billing_* 键）
    billingReceiptEnable: true,
    billingInvoiceEnable: true,
    billingInvoiceDays: 7,
    // 账单邮件里的免登录付款链接：开关、到期后仍可付款的天数
    billingPayLinkEnable: true,
    billingPayLinkDays: 7,
    billingLocale: 'zh-CN',
    billingIssuer: '',
    billingLogo: '',
    billingRecommendPlanIds: '',
    billingExpiredEnable: true,
    billingWinbackEnable: true,
    billingWinbackDays: '7,30',
    billingWinbackCoupon: '',
    // 已续费 / 已失效的账单记录保留天数（同在后端 email 组），0 = 永久；收据始终保留
    billingInvoiceRetentionDays: 0,
    // 退信日报（只在有失败时发）
    mailDigestEnable: true,
    mailLogRetentionDays: 180,
    notifyOptionalCategories: ['billing', 'usage', 'support', 'announcement', 'marketing'],
    notifyFooterLabel: '',
    notifyListUnsubscribeEnable: true,
    // 邮箱软验证：注册 / 付款后发一次性链接，宽限期过后限制
    emailVerifyNudgeEnable: true,
    emailVerifyGraceDays: 14,
    emailVerifyRestrictMode: 'features',
    emailVerifyRemindDays: 3,
    emailVerifyMxCheck: true,
    // 余额充值（后端 recharge 组，金额单位元）
    rechargeEnable: false,
    rechargeMinAmount: 1,
    rechargeMaxAmount: 99999,
    rechargeBonusTiers: [],
    // 快捷金额：逗号分隔的元，例如 30,50,100；留空用前端默认
    rechargeQuickAmounts: '',
    // 上网按量（后端 payg 组，金额单位元）；默认值与后端 PaygConfig::DEFAULTS 一致
    paygPlanIds: '',
    paygMonthlyFloor: 5,
    paygFirstBonusGb: 10,
    paygBonusTiers: [{ amount: 100, bonus: 10 }, { amount: 300, bonus: 45 }],
    paygAutoTopupEnable: true,
    paygAutoTopupThreshold: 3,
    // 客户 AI 助手（后端 mcp 组）；默认值与后端 McpConfig::DEFAULTS 一致
    mcpEnable: false,
    mcpEndpointUrl: '',
    mcpOrderEnable: true,
    mcpDailyOrderLimit: 10,
    mcpRatePerMinute: 60,
    mcpRatePerDay: 2000,
    mcpTokenIdleDays: 90,
    mcpOauthEnable: true,
  }
}

const SETTINGS_GROUP_CONFIG = {
  site: {
    fetchKey: 'site',
    normalize: normalizeSiteSettings,
    createPayload: createSiteSettingsPayload,
  },
  security: {
    fetchKey: 'safe',
    normalize: normalizeSafeSettings,
    createPayload: createSafeSettingsPayload,
  },
  subscription: {
    fetchKey: 'subscribe',
    normalize: normalizeSubscribeSettings,
    createPayload: createSubscribeSettingsPayload,
  },
  invite: {
    fetchKey: 'invite',
    normalize: normalizeInviteSettings,
    createPayload: createInviteSettingsPayload,
  },
  node: {
    fetchKey: 'server',
    normalize: normalizeServerSettings,
    createPayload: createServerSettingsPayload,
  },
  mail: {
    fetchKey: 'email',
    normalize: normalizeEmailSettings,
    createPayload: createEmailSettingsPayload,
  },
  telegram: {
    fetchKey: 'telegram',
    normalize: normalizeTelegramSettings,
    createPayload: createTelegramSettingsPayload,
  },
  app: {
    fetchKey: 'app',
    normalize: normalizeAppSettings,
    createPayload: createAppSettingsPayload,
  },
  subscribeTemplate: {
    fetchKey: 'subscribe_template',
    normalize: normalizeSubscribeTemplateSettings,
    createPayload: createSubscribeTemplateSettingsPayload,
  },
  ticketAttachment: {
    fetchKey: 'ticket',
    normalize: normalizeTicketAttachmentSettings,
    createPayload: createTicketAttachmentSettingsPayload,
  },
  // 与 ticketAttachment 共用后端 ticket 组，各自只认自己的字段；保存按组 diff，互不覆盖
  ticketWorkflow: {
    fetchKey: 'ticket',
    normalize: normalizeTicketWorkflowSettings,
    createPayload: createTicketWorkflowSettingsPayload,
  },
  accessLog: {
    fetchKey: 'access_log',
    normalize: normalizeAccessLogSettings,
    createPayload: createAccessLogSettingsPayload,
  },
  abuse: {
    fetchKey: 'abuse',
    normalize: normalizeAbuseSettings,
    createPayload: createAbuseSettingsPayload,
  },
  // billing_* 键挂在后端 email 组下
  billing: {
    fetchKey: 'email',
    normalize: normalizeBillingSettings,
    createPayload: createBillingSettingsPayload,
  },
  recharge: {
    fetchKey: 'recharge',
    normalize: normalizeRechargeSettings,
    createPayload: createRechargeSettingsPayload,
  },
  payg: {
    fetchKey: 'payg',
    normalize: normalizePaygSettings,
    createPayload: createPaygSettingsPayload,
  },
  mcp: {
    fetchKey: 'mcp',
    normalize: normalizeMcpSettings,
    createPayload: createMcpSettingsPayload,
  },
}

export function createEmptySiteSettingsGroup(groupKey) {
  return pickSettingsGroupFields(createEmptySiteSettings(), groupKey)
}

export async function fetchSiteSettingsGroup(groupKey) {
  const groupConfig = SETTINGS_GROUP_CONFIG[groupKey]

  if (!groupConfig) {
    return {}
  }

  const payload = await requestDashboardApi(
    buildSecureV2ApiUrl('config/fetch', [['key', groupConfig.fetchKey]])
  )
  const rawGroupData = payload?.data?.[groupConfig.fetchKey]

  return groupConfig.normalize(rawGroupData)
}

export async function fetchSiteSettings() {
  const [sitePayload, safePayload, subscribePayload, invitePayload, serverPayload, emailPayload, telegramPayload, appPayload, subscribeTemplatePayload, ticketPayload, rechargePayload, paygPayload, mcpPayload] = await Promise.all([
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'site']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'safe']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'subscribe']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'invite']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'server']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'email']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'telegram']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'app']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'subscribe_template']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'ticket']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'recharge']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'payg']])),
    requestDashboardApi(buildSecureV2ApiUrl('config/fetch', [['key', 'mcp']])),
  ])
  const site = sitePayload?.data?.site
  const safe = safePayload?.data?.safe
  const subscribe = subscribePayload?.data?.subscribe
  const invite = invitePayload?.data?.invite
  const server = serverPayload?.data?.server
  const email = emailPayload?.data?.email
  const telegram = telegramPayload?.data?.telegram
  const app = appPayload?.data?.app
  const subscribeTemplate = subscribeTemplatePayload?.data?.subscribe_template
  const ticket = ticketPayload?.data?.ticket
  const recharge = rechargePayload?.data?.recharge
  const payg = paygPayload?.data?.payg
  const mcp = mcpPayload?.data?.mcp

  return {
    ...normalizeSiteSettings(site),
    ...normalizeSafeSettings(safe),
    ...normalizeSubscribeSettings(subscribe),
    ...normalizeInviteSettings(invite),
    ...normalizeServerSettings(server),
    ...normalizeEmailSettings(email),
    ...normalizeTelegramSettings(telegram),
    ...normalizeAppSettings(app),
    ...normalizeSubscribeTemplateSettings(subscribeTemplate),
    ...normalizeTicketAttachmentSettings(ticket),
    ...normalizeTicketWorkflowSettings(ticket),
    ...normalizeBillingSettings(email),
    ...normalizeRechargeSettings(recharge),
    ...normalizePaygSettings(payg),
    ...normalizeMcpSettings(mcp),
  }
}

export async function saveSiteSettings(settings, originalSettings = {}, loadedGroupKeys = []) {
  const url = buildSecureV2ApiUrl('config/save')
  const payloadGroups = createSettingsPayloadGroups(settings, originalSettings, loadedGroupKeys)
  const changedPayloadGroups = payloadGroups.filter(function filterChangedGroup(group) {
    return Object.keys(group.changedPayload).length > 0
  })

  if (!changedPayloadGroups.length) {
    return normalizeSettingsCollection(payloadGroups.map(function mapGroup(group) {
      return {
        payload: group.payload,
        normalize: group.normalize,
      }
    }))
  }

  await Promise.all(changedPayloadGroups.map(function saveChangedGroup(group) {
    return requestDashboardMutation(url, group.changedPayload, 'POST')
  }))

  return normalizeSettingsCollection(payloadGroups.map(function mapGroup(group) {
    return {
      payload: group.payload,
      normalize: group.normalize,
    }
  }))
}

function createSettingsPayloadGroups(settings = {}, originalSettings = {}, loadedGroupKeys = []) {
  const groupKeys = loadedGroupKeys.length ? loadedGroupKeys : Object.keys(SETTINGS_GROUP_CONFIG)

  return groupKeys
    .map(function mapGroup(groupKey) {
      const groupConfig = SETTINGS_GROUP_CONFIG[groupKey]

      if (!groupConfig) {
        return null
      }

      const payload = groupConfig.createPayload(settings)
      const initialPayload = groupConfig.createPayload(originalSettings)

      return {
        payload,
        initialPayload,
        changedPayload: createChangedPayload(payload, initialPayload),
        normalize: groupConfig.normalize,
      }
    })
    .filter(Boolean)
}

function normalizeSettingsCollection(groups) {
  return groups.reduce(function mergeSettings(result, group) {
    return {
      ...result,
      ...group.normalize(group.payload),
    }
  }, {})
}

function arePayloadsEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

function createChangedPayload(payload, initialPayload) {
  return Object.keys(payload).reduce(function collectChanges(result, key) {
    if (!arePayloadsEqual(payload[key], initialPayload[key])) {
      result[key] = payload[key]
    }

  return result
  }, {})
}

function pickSettingsGroupFields(settings, groupKey) {
  const groupConfig = SETTINGS_GROUP_CONFIG[groupKey]

  if (!groupConfig) {
    return {}
  }

  return groupConfig.normalize(groupConfig.createPayload(settings))
}

export async function fetchEmailTemplateOptions() {
  const payload = await requestDashboardApi(buildSecureV2ApiUrl('config/getEmailTemplate'))
  const list = Array.isArray(payload?.data) ? payload.data : []

  return list.map(function mapTemplate(template) {
    return String(template)
  })
}

export async function testSendMail() {
  const payload = await requestDashboardMutation(buildSecureV2ApiUrl('config/testSendMail'), null, 'POST')

  return payload?.data || {}
}

/**
 * 工单附件「测试存储连接」：把表单里当前的附件配置（可能尚未保存）一起发过去，
 * 后端用它们覆盖已保存的值做写入 → 读回 → 删除探针。
 */
export async function testTicketAttachmentStorage(settings = {}) {
  const payload = await requestDashboardMutation(
    buildSecureV2ApiUrl('config/testTicketAttachmentStorage'),
    createTicketAttachmentSettingsPayload(settings),
    'POST'
  )

  return payload?.data || {}
}

/**
 * 访问记录「测试存储连接」：用表单当前值（可能尚未保存）写入、按范围读回、删除一个探针对象。
 */
export async function testAccessLogStorage(settings = {}) {
  const payload = await requestDashboardMutation(
    buildSecureV2ApiUrl('accessLog/testStorage'),
    createAccessLogSettingsPayload(settings),
    'POST'
  )

  return payload?.data || {}
}

export async function setupTelegramWebhook() {
  const payload = await requestDashboardMutation(
    buildSecureV2ApiUrl('config/setTelegramWebhook'),
    null,
    'POST'
  )

  return payload?.data
}

function normalizeSiteSettings(site) {
  const fallback = createEmptySiteSettings()

  if (!site || typeof site !== 'object') {
    return fallback
  }

  return {
    logo: String(site.logo || ''),
    forceHttps: Boolean(Number(site.force_https ?? site.forceHttps ?? 0)),
    stopRegister: Boolean(Number(site.stop_register ?? site.stopRegister ?? 0)),
    appName: String(site.app_name ?? site.appName ?? ''),
    appDescription: String(site.app_description ?? site.appDescription ?? ''),
    appUrl: String(site.app_url ?? site.appUrl ?? ''),
    subscribeUrl: String(site.subscribe_url ?? site.subscribeUrl ?? ''),
    tryOutPlanId: Number(site.try_out_plan_id ?? site.tryOutPlanId ?? 0) || 0,
    tryOutHour: Number(site.try_out_hour ?? site.tryOutHour ?? 0) || 0,
    tosUrl: String(site.tos_url ?? site.tosUrl ?? ''),
    currency: String(site.currency ?? ''),
    currencySymbol: String(site.currency_symbol ?? site.currencySymbol ?? ''),
  }
}

function createSiteSettingsPayload(settings = {}) {
  return {
    app_name: String(settings.appName || '').trim(),
    app_description: String(settings.appDescription || '').trim(),
    app_url: String(settings.appUrl || '').trim(),
    force_https: settings.forceHttps ? 1 : 0,
    logo: String(settings.logo || '').trim(),
    subscribe_url: String(settings.subscribeUrl || '').trim(),
    tos_url: String(settings.tosUrl || '').trim(),
    stop_register: settings.stopRegister ? 1 : 0,
    try_out_plan_id: Number(settings.tryOutPlanId || 0),
    currency: String(settings.currency || '').trim(),
    currency_symbol: String(settings.currencySymbol || '').trim(),
    try_out_hour: Number(settings.tryOutHour || 0),
  }
}

function normalizeSafeSettings(safe) {
  const fallback = createEmptySiteSettings()

  if (!safe || typeof safe !== 'object') {
    return {
      emailVerify: fallback.emailVerify,
      safeModeEnable: fallback.safeModeEnable,
      securePath: fallback.securePath,
      emailWhitelistEnable: fallback.emailWhitelistEnable,
      emailWhitelistSuffix: fallback.emailWhitelistSuffix,
      banGmailAlias: fallback.banGmailAlias,
      enableCaptcha: fallback.enableCaptcha,
      captchaType: fallback.captchaType,
      recaptchaKey: fallback.recaptchaKey,
      recaptchaSiteKey: fallback.recaptchaSiteKey,
      recaptchaV3SecretKey: fallback.recaptchaV3SecretKey,
      recaptchaV3SiteKey: fallback.recaptchaV3SiteKey,
      recaptchaV3ScoreThreshold: fallback.recaptchaV3ScoreThreshold,
      turnstileSecretKey: fallback.turnstileSecretKey,
      turnstileSiteKey: fallback.turnstileSiteKey,
      googleLoginEnable: fallback.googleLoginEnable,
      googleClientId: fallback.googleClientId,
      googleClientSecret: fallback.googleClientSecret,
      googleRedirectUri: fallback.googleRedirectUri,
      googleCallbackUrl: fallback.googleCallbackUrl,
      ipRegisterLimit: fallback.ipRegisterLimit,
      registerLimitCount: fallback.registerLimitCount,
      registerLimitDuration: fallback.registerLimitDuration,
      passwordLimit: fallback.passwordLimit,
      passwordTryCount: fallback.passwordTryCount,
      passwordLimitDuration: fallback.passwordLimitDuration,
      adminSessionDays: fallback.adminSessionDays,
      recaptchaEnable: fallback.recaptchaEnable,
    }
  }

  return {
    emailVerify: Boolean(safe.email_verify),
    safeModeEnable: Boolean(safe.safe_mode_enable),
    securePath: String(safe.secure_path ?? fallback.securePath),
    emailWhitelistEnable: Boolean(safe.email_whitelist_enable),
    emailWhitelistSuffix: Array.isArray(safe.email_whitelist_suffix)
      ? safe.email_whitelist_suffix.join(',')
      : String(safe.email_whitelist_suffix || ''),
    banGmailAlias: Boolean(safe.email_gmail_limit_enable),
    enableCaptcha: Boolean(safe.captcha_enable),
    captchaType: normalizeCaptchaType(safe.captcha_type ?? fallback.captchaType),
    recaptchaKey: String(safe.recaptcha_key ?? ''),
    recaptchaSiteKey: String(safe.recaptcha_site_key ?? ''),
    recaptchaV3SecretKey: String(safe.recaptcha_v3_secret_key ?? ''),
    recaptchaV3SiteKey: String(safe.recaptcha_v3_site_key ?? ''),
    recaptchaV3ScoreThreshold:
      Number(safe.recaptcha_v3_score_threshold ?? fallback.recaptchaV3ScoreThreshold) ||
      fallback.recaptchaV3ScoreThreshold,
    turnstileSecretKey: String(safe.turnstile_secret_key ?? ''),
    turnstileSiteKey: String(safe.turnstile_site_key ?? ''),
    googleLoginEnable: Boolean(safe.google_login_enable),
    googleClientId: String(safe.google_client_id ?? ''),
    googleClientSecret: String(safe.google_client_secret ?? ''),
    googleRedirectUri: String(safe.google_redirect_uri ?? ''),
    googleCallbackUrl: String(safe.google_callback_url ?? ''),
    ipRegisterLimit: Boolean(safe.register_limit_by_ip_enable),
    registerLimitCount: Number(safe.register_limit_count ?? fallback.registerLimitCount) || 0,
    registerLimitDuration:
      Number(safe.register_limit_expire ?? fallback.registerLimitDuration) || 0,
    passwordLimit: Boolean(safe.password_limit_enable),
    passwordTryCount: Number(safe.password_limit_count ?? fallback.passwordTryCount) || 0,
    passwordLimitDuration:
      Number(safe.password_limit_expire ?? fallback.passwordLimitDuration) || 0,
    adminSessionDays: Number(safe.admin_session_days ?? fallback.adminSessionDays) || fallback.adminSessionDays,
    recaptchaEnable: Boolean(safe.recaptcha_enable),
  }
}

function createSafeSettingsPayload(settings = {}) {
  return {
    email_verify: settings.emailVerify ? 1 : 0,
    safe_mode_enable: settings.safeModeEnable ? 1 : 0,
    secure_path: String(settings.securePath || '').trim(),
    email_whitelist_enable: settings.emailWhitelistEnable ? 1 : 0,
    email_whitelist_suffix: String(settings.emailWhitelistSuffix || '')
      .split(',')
      .map(function trimSuffix(item) {
        return item.trim()
      })
      .filter(Boolean),
    email_gmail_limit_enable: settings.banGmailAlias ? 1 : 0,
    captcha_enable: settings.enableCaptcha ? 1 : 0,
    captcha_type: normalizeCaptchaType(settings.captchaType || 'recaptcha'),
    // 秘钥字段不 trim：用户偶尔会粘贴带前后空格的 secret，trim 后实际发出去的
    // 值与显示出来的不一致，下一次读回时也再次 trim，难以发现"为什么生效不了"。
    // 让后端自己决定是否容忍空格，这里保持原值。
    recaptcha_key: String(settings.recaptchaKey ?? ''),
    recaptcha_site_key: String(settings.recaptchaSiteKey ?? ''),
    recaptcha_v3_secret_key: String(settings.recaptchaV3SecretKey ?? ''),
    recaptcha_v3_site_key: String(settings.recaptchaV3SiteKey ?? ''),
    recaptcha_v3_score_threshold: Number(settings.recaptchaV3ScoreThreshold || 0.5),
    turnstile_secret_key: String(settings.turnstileSecretKey ?? ''),
    turnstile_site_key: String(settings.turnstileSiteKey ?? ''),
    google_login_enable: settings.googleLoginEnable ? 1 : 0,
    google_client_id: String(settings.googleClientId ?? ''),
    google_client_secret: String(settings.googleClientSecret ?? ''),
    google_redirect_uri: String(settings.googleRedirectUri ?? '').trim(),
    register_limit_by_ip_enable: settings.ipRegisterLimit ? 1 : 0,
    register_limit_count: Number(settings.registerLimitCount || 0),
    register_limit_expire: Number(settings.registerLimitDuration || 0),
    password_limit_enable: settings.passwordLimit ? 1 : 0,
    password_limit_count: Number(settings.passwordTryCount || 0),
    password_limit_expire: Number(settings.passwordLimitDuration || 0),
    admin_session_days: Math.min(90, Math.max(1, Number(settings.adminSessionDays || 7))),
    recaptcha_enable: settings.recaptchaEnable ? 1 : 0,
  }
}

function normalizeSubscribeSettings(subscribe) {
  const fallback = createEmptySiteSettings()

  if (!subscribe || typeof subscribe !== 'object') {
    return {
      planChangeEnable: fallback.planChangeEnable,
      resetTrafficMethod: fallback.resetTrafficMethod,
      surplusEnable: fallback.surplusEnable,
      newOrderEventId: fallback.newOrderEventId,
      renewOrderEventId: fallback.renewOrderEventId,
      changeOrderEventId: fallback.changeOrderEventId,
      showInfoToServerEnable: fallback.showInfoToServerEnable,
      showProtocolToServerEnable: fallback.showProtocolToServerEnable,
      ticketReplyLimit: fallback.ticketReplyLimit,
      ticketActiveSubscriptionRequired: fallback.ticketActiveSubscriptionRequired,
      defaultRemindExpire: fallback.defaultRemindExpire,
      defaultRemindTraffic: fallback.defaultRemindTraffic,
      subscribePath: fallback.subscribePath,
      addonGroupLabel: fallback.addonGroupLabel,
      autoRenewEnable: fallback.autoRenewEnable,
      autoRenewLeadHours: fallback.autoRenewLeadHours,
      autoRenewGraceHours: fallback.autoRenewGraceHours,
      renewPromptDays: fallback.renewPromptDays,
    }
  }

  return {
    planChangeEnable: Boolean(subscribe.plan_change_enable),
    resetTrafficMethod: Number(subscribe.reset_traffic_method ?? fallback.resetTrafficMethod) || 0,
    surplusEnable: Boolean(subscribe.surplus_enable),
    newOrderEventId: Number(subscribe.new_order_event_id ?? fallback.newOrderEventId) || 0,
    renewOrderEventId: Number(subscribe.renew_order_event_id ?? fallback.renewOrderEventId) || 0,
    changeOrderEventId: Number(subscribe.change_order_event_id ?? fallback.changeOrderEventId) || 0,
    showInfoToServerEnable: Boolean(subscribe.show_info_to_server_enable),
    showProtocolToServerEnable: Boolean(subscribe.show_protocol_to_server_enable),
    ticketReplyLimit: Boolean(subscribe.ticket_reply_limit),
    ticketActiveSubscriptionRequired: Boolean(subscribe.ticket_active_subscription_required),
    defaultRemindExpire: Boolean(subscribe.default_remind_expire),
    defaultRemindTraffic: Boolean(subscribe.default_remind_traffic),
    subscribePath: String(subscribe.subscribe_path ?? ''),
    // 增值节点组在用户端的区块标题；空 = 前端回落 i18n 默认
    addonGroupLabel: String(subscribe.addon_group_label ?? ''),
    autoRenewEnable: subscribe.auto_renew_enable === undefined ? fallback.autoRenewEnable : Boolean(subscribe.auto_renew_enable),
    autoRenewLeadHours: Number(subscribe.auto_renew_lead_hours) || fallback.autoRenewLeadHours,
    autoRenewGraceHours: subscribe.auto_renew_grace_hours === undefined || subscribe.auto_renew_grace_hours === null
      ? fallback.autoRenewGraceHours : Math.max(0, Number(subscribe.auto_renew_grace_hours) || 0),
    renewPromptDays: subscribe.renew_prompt_days === undefined || subscribe.renew_prompt_days === null
      ? fallback.renewPromptDays : Math.max(0, Number(subscribe.renew_prompt_days) || 0),
  }
}

function createSubscribeSettingsPayload(settings = {}) {
  return {
    plan_change_enable: settings.planChangeEnable ? 1 : 0,
    reset_traffic_method: Number(settings.resetTrafficMethod || 0),
    surplus_enable: settings.surplusEnable ? 1 : 0,
    new_order_event_id: Number(settings.newOrderEventId || 0),
    renew_order_event_id: Number(settings.renewOrderEventId || 0),
    change_order_event_id: Number(settings.changeOrderEventId || 0),
    show_info_to_server_enable: settings.showInfoToServerEnable ? 1 : 0,
    show_protocol_to_server_enable: settings.showProtocolToServerEnable ? 1 : 0,
    ticket_reply_limit: settings.ticketReplyLimit ? 1 : 0,
    ticket_active_subscription_required: settings.ticketActiveSubscriptionRequired ? 1 : 0,
    default_remind_expire: settings.defaultRemindExpire ? 1 : 0,
    default_remind_traffic: settings.defaultRemindTraffic ? 1 : 0,
    subscribe_path: String(settings.subscribePath || '').trim(),
    addon_group_label: String(settings.addonGroupLabel || '').trim().slice(0, 32),
    auto_renew_enable: settings.autoRenewEnable ? 1 : 0,
    auto_renew_lead_hours: Math.min(168, Math.max(1, Math.round(Number(settings.autoRenewLeadHours) || 24))),
    auto_renew_grace_hours: Math.min(720, Math.max(0, Math.round(Number(settings.autoRenewGraceHours) || 0))),
    renew_prompt_days: Math.min(60, Math.max(0, Math.round(Number(settings.renewPromptDays) || 0))),
  }
}

function normalizeInviteSettings(invite) {
  const fallback = createEmptySiteSettings()

  if (!invite || typeof invite !== 'object') {
    return {
      inviteForce: fallback.inviteForce,
      inviteCommission: fallback.inviteCommission,
      inviteGenLimit: fallback.inviteGenLimit,
      inviteNeverExpire: fallback.inviteNeverExpire,
      commissionFirstTimeEnable: fallback.commissionFirstTimeEnable,
      commissionAutoCheckEnable: fallback.commissionAutoCheckEnable,
      commissionWithdrawLimit: fallback.commissionWithdrawLimit,
      commissionWithdrawMinInvitees: fallback.commissionWithdrawMinInvitees,
      commissionTransferRequireInvitees: fallback.commissionTransferRequireInvitees,
      inviteFirstOrderDiscount: fallback.inviteFirstOrderDiscount,
      commissionTierEnable: fallback.commissionTierEnable,
      commissionTier2Min: fallback.commissionTier2Min,
      commissionTier2Rate: fallback.commissionTier2Rate,
      commissionTier3Min: fallback.commissionTier3Min,
      commissionTier3Rate: fallback.commissionTier3Rate,
      commissionPeriodAutoEnable: fallback.commissionPeriodAutoEnable,
      commissionPeriodAutoMinInvitees: fallback.commissionPeriodAutoMinInvitees,
      commissionNotifyEnable: fallback.commissionNotifyEnable,
      commissionNotifyFrequency: fallback.commissionNotifyFrequency,
      commissionLeaderboardEnable: fallback.commissionLeaderboardEnable,
      commissionWithdrawMethod: fallback.commissionWithdrawMethod,
      commissionWithdrawChains: fallback.commissionWithdrawChains,
      commissionWithdrawMax: fallback.commissionWithdrawMax,
      commissionWithdrawRateSource: fallback.commissionWithdrawRateSource,
      commissionWithdrawUsdtRate: fallback.commissionWithdrawUsdtRate,
      commissionWithdrawRateMarkupType: fallback.commissionWithdrawRateMarkupType,
      commissionWithdrawRateMarkup: fallback.commissionWithdrawRateMarkup,
      commissionWithdrawRequireQrcode: fallback.commissionWithdrawRequireQrcode,
      commissionWithdrawThanks: fallback.commissionWithdrawThanks,
      commissionWithdrawPresets: fallback.commissionWithdrawPresets,
      commissionWithdrawNetworks: fallback.commissionWithdrawNetworks,
      withdrawCloseEnable: fallback.withdrawCloseEnable,
      commissionDistributionEnable: fallback.commissionDistributionEnable,
      commissionDistributionL1: fallback.commissionDistributionL1,
      commissionDistributionL2: fallback.commissionDistributionL2,
      commissionDistributionL3: fallback.commissionDistributionL3,
    }
  }

  return {
    inviteForce: Boolean(invite.invite_force),
    inviteCommission: Number(invite.invite_commission ?? fallback.inviteCommission) || 0,
    inviteGenLimit: Number(invite.invite_gen_limit ?? fallback.inviteGenLimit) || 0,
    inviteNeverExpire: Boolean(invite.invite_never_expire),
    commissionFirstTimeEnable: Boolean(invite.commission_first_time_enable),
    commissionAutoCheckEnable: Boolean(invite.commission_auto_check_enable),
    commissionWithdrawLimit:
      Number(invite.commission_withdraw_limit ?? fallback.commissionWithdrawLimit) || 0,
    commissionWithdrawMinInvitees: Number(invite.commission_withdraw_min_invitees ?? 0) || 0,
    commissionTransferRequireInvitees: Boolean(Number(invite.commission_transfer_require_invitees ?? 0)),
    inviteFirstOrderDiscount: Number(invite.invite_first_order_discount ?? 0) || 0,
    commissionTierEnable: Boolean(Number(invite.commission_tier_enable ?? 0)),
    commissionTier2Min: Number(invite.commission_tier_2_min ?? fallback.commissionTier2Min) || 0,
    commissionTier2Rate: Number(invite.commission_tier_2_rate ?? fallback.commissionTier2Rate) || 0,
    commissionTier3Min: Number(invite.commission_tier_3_min ?? fallback.commissionTier3Min) || 0,
    commissionTier3Rate: Number(invite.commission_tier_3_rate ?? fallback.commissionTier3Rate) || 0,
    commissionPeriodAutoEnable: Boolean(Number(invite.commission_period_auto_enable ?? 0)),
    commissionPeriodAutoMinInvitees:
      Number(invite.commission_period_auto_min_invitees ?? fallback.commissionPeriodAutoMinInvitees) || 0,
    commissionNotifyEnable: Boolean(Number(invite.commission_notify_enable ?? 1)),
    commissionNotifyFrequency: COMMISSION_NOTIFY_FREQUENCIES.includes(String(invite.commission_notify_frequency))
      ? String(invite.commission_notify_frequency)
      : fallback.commissionNotifyFrequency,
    commissionLeaderboardEnable: Boolean(Number(invite.commission_leaderboard_enable ?? 0)),
    commissionWithdrawMethod: Array.isArray(invite.commission_withdraw_method)
      ? invite.commission_withdraw_method.join(',')
      : String(invite.commission_withdraw_method || ''),
    commissionWithdrawChains: normalizeWithdrawChains(invite.commission_withdraw_chains),
    commissionWithdrawMax: Number(invite.commission_withdraw_max ?? 0) || 0,
    commissionWithdrawRateSource:
      invite.commission_withdraw_rate_source === 'manual' ? 'manual' : 'auto',
    commissionWithdrawUsdtRate: Number(invite.commission_withdraw_usdt_rate ?? fallback.commissionWithdrawUsdtRate) || 0,
    commissionWithdrawRateMarkupType:
      invite.commission_withdraw_rate_markup_type === 'fixed' ? 'fixed' : 'percent',
    commissionWithdrawRateMarkup: Math.max(0, Number(invite.commission_withdraw_rate_markup ?? 0) || 0),
    commissionWithdrawRequireQrcode: Boolean(Number(invite.commission_withdraw_require_qrcode ?? 0)),
    commissionWithdrawThanks: String(invite.commission_withdraw_thanks ?? ''),
    commissionWithdrawNetworks: Array.isArray(invite.commission_withdraw_networks)
      ? invite.commission_withdraw_networks
      : fallback.commissionWithdrawNetworks,
    commissionWithdrawPresets: Array.isArray(invite.commission_withdraw_presets)
      ? invite.commission_withdraw_presets
      : fallback.commissionWithdrawPresets,
    withdrawCloseEnable: Boolean(invite.withdraw_close_enable),
    commissionDistributionEnable: Boolean(invite.commission_distribution_enable),
    commissionDistributionL1:
      invite.commission_distribution_l1 === null
        ? null
        : Number(invite.commission_distribution_l1 || 0),
    commissionDistributionL2:
      invite.commission_distribution_l2 === null
        ? null
        : Number(invite.commission_distribution_l2 || 0),
    commissionDistributionL3:
      invite.commission_distribution_l3 === null
        ? null
        : Number(invite.commission_distribution_l3 || 0),
  }
}

function createInviteSettingsPayload(settings = {}) {
  return {
    invite_force: settings.inviteForce ? 1 : 0,
    invite_commission: Number(settings.inviteCommission || 0),
    invite_gen_limit: Number(settings.inviteGenLimit || 0),
    invite_never_expire: settings.inviteNeverExpire ? 1 : 0,
    commission_first_time_enable: settings.commissionFirstTimeEnable ? 1 : 0,
    commission_auto_check_enable: settings.commissionAutoCheckEnable ? 1 : 0,
    commission_withdraw_limit: Number(settings.commissionWithdrawLimit || 0),
    commission_withdraw_min_invitees: Math.max(0, Math.floor(Number(settings.commissionWithdrawMinInvitees || 0))),
    commission_transfer_require_invitees: settings.commissionTransferRequireInvitees ? 1 : 0,
    invite_first_order_discount: Math.min(100, Math.max(0, Math.floor(Number(settings.inviteFirstOrderDiscount || 0)))),
    commission_tier_enable: settings.commissionTierEnable ? 1 : 0,
    commission_tier_2_min: Math.max(0, Math.floor(Number(settings.commissionTier2Min || 0))),
    commission_tier_2_rate: Math.min(100, Math.max(0, Math.floor(Number(settings.commissionTier2Rate || 0)))),
    commission_tier_3_min: Math.max(0, Math.floor(Number(settings.commissionTier3Min || 0))),
    commission_tier_3_rate: Math.min(100, Math.max(0, Math.floor(Number(settings.commissionTier3Rate || 0)))),
    commission_period_auto_enable: settings.commissionPeriodAutoEnable ? 1 : 0,
    commission_period_auto_min_invitees: Math.max(0, Math.floor(Number(settings.commissionPeriodAutoMinInvitees || 0))),
    commission_notify_enable: settings.commissionNotifyEnable ? 1 : 0,
    commission_notify_frequency: COMMISSION_NOTIFY_FREQUENCIES.includes(String(settings.commissionNotifyFrequency))
      ? String(settings.commissionNotifyFrequency)
      : 'weekly',
    commission_leaderboard_enable: settings.commissionLeaderboardEnable ? 1 : 0,
    commission_withdraw_method: String(settings.commissionWithdrawMethod || '')
      .split(',')
      .map(function trimMethod(item) {
        return item.trim()
      })
      .filter(Boolean),
    // 预设列表是只读的，不回传；链列表只发有效行
    commission_withdraw_chains: normalizeWithdrawChains(settings.commissionWithdrawChains).map(function toPayload(chain) {
      return {
        code: chain.code,
        name: chain.name,
        network_key: chain.networkKey,
        network: chain.network,
        preset: chain.preset,
        explorer_tx: chain.explorerTx,
        fee: chain.fee,
      }
    }),
    commission_withdraw_max: Number(settings.commissionWithdrawMax || 0),
    commission_withdraw_rate_source:
      settings.commissionWithdrawRateSource === 'manual' ? 'manual' : 'auto',
    commission_withdraw_usdt_rate: Number(settings.commissionWithdrawUsdtRate || 0),
    commission_withdraw_rate_markup_type:
      settings.commissionWithdrawRateMarkupType === 'fixed' ? 'fixed' : 'percent',
    commission_withdraw_rate_markup: Math.max(0, Number(settings.commissionWithdrawRateMarkup || 0)),
    commission_withdraw_require_qrcode: settings.commissionWithdrawRequireQrcode ? 1 : 0,
    commission_withdraw_thanks: String(settings.commissionWithdrawThanks || '').trim(),
    withdraw_close_enable: settings.withdrawCloseEnable ? 1 : 0,
    commission_distribution_enable: settings.commissionDistributionEnable ? 1 : 0,
    commission_distribution_l1:
      settings.commissionDistributionL1 === null || settings.commissionDistributionL1 === ''
        ? null
        : Number(settings.commissionDistributionL1 || 0),
    commission_distribution_l2:
      settings.commissionDistributionL2 === null || settings.commissionDistributionL2 === ''
        ? null
        : Number(settings.commissionDistributionL2 || 0),
    commission_distribution_l3:
      settings.commissionDistributionL3 === null || settings.commissionDistributionL3 === ''
        ? null
        : Number(settings.commissionDistributionL3 || 0),
  }
}

function normalizeServerSettings(server) {
  const fallback = createEmptySiteSettings()

  if (!server || typeof server !== 'object') {
    return {
      serverToken: fallback.serverToken,
      serverPullInterval: fallback.serverPullInterval,
      serverPushInterval: fallback.serverPushInterval,
      deviceLimitMode: fallback.deviceLimitMode,
      websocketEnable: fallback.websocketEnable,
      websocketUrl: fallback.websocketUrl,
    }
  }

  return {
    serverToken: String(server.server_token ?? ''),
    serverPullInterval: Number(server.server_pull_interval ?? fallback.serverPullInterval) || 0,
    serverPushInterval: Number(server.server_push_interval ?? fallback.serverPushInterval) || 0,
    deviceLimitMode: Number(server.device_limit_mode ?? fallback.deviceLimitMode) || 0,
    websocketEnable: Boolean(server.websocket_enable),
    websocketUrl: String(server.websocket_url ?? ''),
  }
}

function createServerSettingsPayload(settings = {}) {
  return {
    server_token: String(settings.serverToken || '').trim(),
    server_pull_interval: Number(settings.serverPullInterval || 0),
    server_push_interval: Number(settings.serverPushInterval || 0),
    device_limit_mode: Number(settings.deviceLimitMode || 0),
    websocket_enable: settings.websocketEnable ? 1 : 0,
    websocket_url: String(settings.websocketUrl || '').trim(),
  }
}

function normalizeEmailSettings(email) {
  const fallback = createEmptySiteSettings()

  if (!email || typeof email !== 'object') {
    return {
      emailTemplate: fallback.emailTemplate,
      emailHost: fallback.emailHost,
      emailPort: fallback.emailPort,
      emailUsername: fallback.emailUsername,
      emailPassword: fallback.emailPassword,
      emailEncryption: fallback.emailEncryption,
      emailFromAddress: fallback.emailFromAddress,
      remindMailEnable: fallback.remindMailEnable,
      remindTrafficPercent: fallback.remindTrafficPercent,
      remindTrafficExhaustedEnable: fallback.remindTrafficExhaustedEnable,
      mailDigestEnable: fallback.mailDigestEnable,
      mailLogRetentionDays: fallback.mailLogRetentionDays,
      notifyOptionalCategories: fallback.notifyOptionalCategories,
      notifyFooterLabel: fallback.notifyFooterLabel,
      notifyListUnsubscribeEnable: fallback.notifyListUnsubscribeEnable,
      emailVerifyNudgeEnable: fallback.emailVerifyNudgeEnable,
      emailVerifyGraceDays: fallback.emailVerifyGraceDays,
      emailVerifyRestrictMode: fallback.emailVerifyRestrictMode,
      emailVerifyRemindDays: fallback.emailVerifyRemindDays,
      emailVerifyMxCheck: fallback.emailVerifyMxCheck,
    }
  }

  return {
    emailTemplate: String(email.email_template ?? fallback.emailTemplate),
    emailHost: String(email.email_host ?? ''),
    emailPort: Number(email.email_port ?? fallback.emailPort) || 0,
    emailUsername: String(email.email_username ?? ''),
    emailPassword: String(email.email_password ?? ''),
    emailEncryption: normalizeEmailEncryption(email.email_encryption ?? fallback.emailEncryption),
    emailFromAddress: String(email.email_from_address ?? ''),
    remindMailEnable: Boolean(email.remind_mail_enable),
    // 流量提醒：预警阈值 50–99，「用完」开关缺省开
    remindTrafficPercent: Math.min(99, Math.max(50, Number(email.remind_traffic_percent ?? fallback.remindTrafficPercent) || fallback.remindTrafficPercent)),
    remindTrafficExhaustedEnable: email.remind_traffic_exhausted_enable === undefined
      ? fallback.remindTrafficExhaustedEnable
      : Boolean(Number(email.remind_traffic_exhausted_enable)),
    mailDigestEnable: email.mail_digest_enable === undefined
      ? fallback.mailDigestEnable
      : Boolean(Number(email.mail_digest_enable)),
    mailLogRetentionDays: normalizeRetentionDays(email.mail_log_retention_days, fallback.mailLogRetentionDays),
    // 通知偏好：后端留空 = 全部类别都允许用户关闭
    notifyOptionalCategories: email.notify_optional_categories === undefined
      ? fallback.notifyOptionalCategories
      : splitCodeList(email.notify_optional_categories),
    notifyFooterLabel: String(email.notify_footer_label ?? ''),
    notifyListUnsubscribeEnable: email.notify_list_unsubscribe_enable === undefined
      ? fallback.notifyListUnsubscribeEnable
      : Boolean(Number(email.notify_list_unsubscribe_enable)),
    // 邮箱软验证
    emailVerifyNudgeEnable: email.email_verify_nudge_enable === undefined
      ? fallback.emailVerifyNudgeEnable
      : Boolean(Number(email.email_verify_nudge_enable)),
    emailVerifyGraceDays: Math.min(90, Math.max(1, Number(email.email_verify_grace_days ?? fallback.emailVerifyGraceDays) || fallback.emailVerifyGraceDays)),
    emailVerifyRestrictMode: ['features', 'subscribe', 'none'].includes(String(email.email_verify_restrict_mode))
      ? String(email.email_verify_restrict_mode)
      : fallback.emailVerifyRestrictMode,
    emailVerifyRemindDays: Math.min(30, Math.max(0, Number(email.email_verify_remind_days ?? fallback.emailVerifyRemindDays) || 0)),
    emailVerifyMxCheck: email.email_verify_mx_check === undefined
      ? fallback.emailVerifyMxCheck
      : Boolean(Number(email.email_verify_mx_check)),
  }
}

/** 保留天数：0–3650 的整数，0 = 永久保留；非法值回落默认 */
function normalizeRetentionDays(value, fallback) {
  const days = Number(value)
  if (value === undefined || value === null || value === '' || !Number.isFinite(days)) {
    return fallback
  }
  return Math.max(0, Math.min(3650, Math.round(days)))
}

function createEmailSettingsPayload(settings = {}) {
  return {
    email_template: String(settings.emailTemplate || 'default').trim(),
    email_host: String(settings.emailHost || '').trim(),
    email_port: Number(settings.emailPort || 0),
    email_username: String(settings.emailUsername || '').trim(),
    email_password: String(settings.emailPassword || '').trim(),
    email_encryption: normalizeEmailEncryption(settings.emailEncryption || 'none'),
    email_from_address: String(settings.emailFromAddress || '').trim(),
    remind_mail_enable: settings.remindMailEnable ? 1 : 0,
    remind_traffic_percent: Math.min(99, Math.max(50, Number(settings.remindTrafficPercent) || 80)),
    remind_traffic_exhausted_enable: settings.remindTrafficExhaustedEnable ? 1 : 0,
    mail_digest_enable: settings.mailDigestEnable ? 1 : 0,
    mail_log_retention_days: normalizeRetentionDays(settings.mailLogRetentionDays, 180),
    notify_optional_categories: splitCodeList(settings.notifyOptionalCategories).join(','),
    notify_footer_label: String(settings.notifyFooterLabel || '').trim(),
    notify_list_unsubscribe_enable: settings.notifyListUnsubscribeEnable ? 1 : 0,
    email_verify_nudge_enable: settings.emailVerifyNudgeEnable ? 1 : 0,
    email_verify_grace_days: Math.min(90, Math.max(1, Number(settings.emailVerifyGraceDays) || 14)),
    email_verify_restrict_mode: ['features', 'subscribe', 'none'].includes(String(settings.emailVerifyRestrictMode)) ? String(settings.emailVerifyRestrictMode) : 'features',
    email_verify_remind_days: Math.min(30, Math.max(0, Number(settings.emailVerifyRemindDays) || 0)),
    email_verify_mx_check: settings.emailVerifyMxCheck ? 1 : 0,
  }
}

function normalizeTelegramSettings(telegram) {
  const fallback = createEmptySiteSettings()

  if (!telegram || typeof telegram !== 'object') {
    return {
      telegramBotEnable: fallback.telegramBotEnable,
      telegramBotToken: fallback.telegramBotToken,
      telegramDiscussLink: fallback.telegramDiscussLink,
    }
  }

  return {
    telegramBotEnable: Boolean(telegram.telegram_bot_enable),
    telegramBotToken: String(telegram.telegram_bot_token ?? ''),
    telegramDiscussLink: String(telegram.telegram_discuss_link ?? ''),
  }
}

function createTelegramSettingsPayload(settings = {}) {
  return {
    telegram_bot_enable: settings.telegramBotEnable ? 1 : 0,
    telegram_bot_token: String(settings.telegramBotToken || '').trim(),
    telegram_discuss_link: String(settings.telegramDiscussLink || '').trim(),
  }
}

function normalizeAppSettings(app) {
  const fallback = createEmptySiteSettings()

  if (!app || typeof app !== 'object') {
    return {
      windowsVersion: fallback.windowsVersion,
      windowsDownloadUrl: fallback.windowsDownloadUrl,
      macosVersion: fallback.macosVersion,
      macosDownloadUrl: fallback.macosDownloadUrl,
      androidVersion: fallback.androidVersion,
      androidDownloadUrl: fallback.androidDownloadUrl,
    }
  }

  return {
    windowsVersion: String(app.windows_version ?? ''),
    windowsDownloadUrl: String(app.windows_download_url ?? ''),
    macosVersion: String(app.macos_version ?? ''),
    macosDownloadUrl: String(app.macos_download_url ?? ''),
    androidVersion: String(app.android_version ?? ''),
    androidDownloadUrl: String(app.android_download_url ?? ''),
  }
}

function createAppSettingsPayload(settings = {}) {
  return {
    windows_version: String(settings.windowsVersion || '').trim(),
    windows_download_url: String(settings.windowsDownloadUrl || '').trim(),
    macos_version: String(settings.macosVersion || '').trim(),
    macos_download_url: String(settings.macosDownloadUrl || '').trim(),
    android_version: String(settings.androidVersion || '').trim(),
    android_download_url: String(settings.androidDownloadUrl || '').trim(),
  }
}

function normalizeSubscribeTemplateSettings(subscribeTemplate) {
  const fallback = createEmptySiteSettings()

  if (!subscribeTemplate || typeof subscribeTemplate !== 'object') {
    return {
      subscribeTemplateSingbox: fallback.subscribeTemplateSingbox,
      subscribeTemplateClash: fallback.subscribeTemplateClash,
      subscribeTemplateClashmeta: fallback.subscribeTemplateClashmeta,
      subscribeTemplateStash: fallback.subscribeTemplateStash,
      subscribeTemplateSurge: fallback.subscribeTemplateSurge,
      subscribeTemplateSurfboard: fallback.subscribeTemplateSurfboard,
    }
  }

  return {
    subscribeTemplateSingbox: String(subscribeTemplate.subscribe_template_singbox ?? ''),
    subscribeTemplateClash: String(subscribeTemplate.subscribe_template_clash ?? ''),
    subscribeTemplateClashmeta: String(subscribeTemplate.subscribe_template_clashmeta ?? ''),
    subscribeTemplateStash: String(subscribeTemplate.subscribe_template_stash ?? ''),
    subscribeTemplateSurge: String(subscribeTemplate.subscribe_template_surge ?? ''),
    subscribeTemplateSurfboard: String(subscribeTemplate.subscribe_template_surfboard ?? ''),
  }
}

function createSubscribeTemplateSettingsPayload(settings = {}) {
  return {
    subscribe_template_singbox: String(settings.subscribeTemplateSingbox || ''),
    subscribe_template_clash: String(settings.subscribeTemplateClash || ''),
    subscribe_template_clashmeta: String(settings.subscribeTemplateClashmeta || ''),
    subscribe_template_stash: String(settings.subscribeTemplateStash || ''),
    subscribe_template_surge: String(settings.subscribeTemplateSurge || ''),
    subscribe_template_surfboard: String(settings.subscribeTemplateSurfboard || ''),
  }
}

function normalizeCaptchaType(value) {
  const normalizedValue = String(value || '').trim().toLowerCase()

  if (normalizedValue === 'recaptcha-v3' || normalizedValue === 'recaptcha_v3') {
    return 'recaptcha-v3'
  }

  if (normalizedValue === 'turnstile') {
    return 'turnstile'
  }

  return 'recaptcha'
}

function normalizeEmailEncryption(value) {
  const normalizedValue = String(value || '').trim().toLowerCase()

  if (normalizedValue === 'ssl') {
    return 'ssl'
  }

  if (normalizedValue === 'tls') {
    return 'tls'
  }

  return 'none'
}

function normalizeTicketAttachmentSettings(ticket) {
  const fallback = createEmptySiteSettings()
  const pick = function pick(key) {
    return fallback[key]
  }

  if (!ticket || typeof ticket !== 'object') {
    return {
      ticketAttachmentEnable: pick('ticketAttachmentEnable'),
      ticketAttachmentDriver: pick('ticketAttachmentDriver'),
      ticketAttachmentMaxSizeMb: pick('ticketAttachmentMaxSizeMb'),
      ticketAttachmentMaxCount: pick('ticketAttachmentMaxCount'),
      ticketAttachmentAllowedExtensions: pick('ticketAttachmentAllowedExtensions'),
      ticketAttachmentDailyQuotaMb: pick('ticketAttachmentDailyQuotaMb'),
      ticketAttachmentRetentionDays: pick('ticketAttachmentRetentionDays'),
      ticketAttachmentS3Endpoint: pick('ticketAttachmentS3Endpoint'),
      ticketAttachmentS3Region: pick('ticketAttachmentS3Region'),
      ticketAttachmentS3Bucket: pick('ticketAttachmentS3Bucket'),
      ticketAttachmentS3AccessKey: pick('ticketAttachmentS3AccessKey'),
      ticketAttachmentS3SecretKey: pick('ticketAttachmentS3SecretKey'),
      ticketAttachmentS3PathStyle: pick('ticketAttachmentS3PathStyle'),
      ticketAttachmentS3Prefix: pick('ticketAttachmentS3Prefix'),
      ticketAttachmentS3PublicUrl: pick('ticketAttachmentS3PublicUrl'),
      ticketAttachmentHardMaxSizeMb: pick('ticketAttachmentHardMaxSizeMb'),
      ticketAttachmentHardMaxCount: pick('ticketAttachmentHardMaxCount'),
    }
  }

  const numberOr = function numberOr(value, defaultValue) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : defaultValue
  }

  return {
    ticketAttachmentEnable: Boolean(Number(ticket.ticket_attachment_enable ?? 0)),
    ticketAttachmentDriver: ticket.ticket_attachment_driver === 's3' ? 's3' : 'local',
    ticketAttachmentMaxSizeMb: numberOr(ticket.ticket_attachment_max_size_mb, pick('ticketAttachmentMaxSizeMb')),
    ticketAttachmentMaxCount: numberOr(ticket.ticket_attachment_max_count, pick('ticketAttachmentMaxCount')),
    ticketAttachmentAllowedExtensions: String(ticket.ticket_attachment_allowed_extensions ?? pick('ticketAttachmentAllowedExtensions')),
    ticketAttachmentDailyQuotaMb: numberOr(ticket.ticket_attachment_daily_quota_mb, pick('ticketAttachmentDailyQuotaMb')),
    ticketAttachmentRetentionDays: numberOr(ticket.ticket_attachment_retention_days, pick('ticketAttachmentRetentionDays')),
    ticketAttachmentS3Endpoint: String(ticket.ticket_attachment_s3_endpoint ?? ''),
    ticketAttachmentS3Region: String(ticket.ticket_attachment_s3_region ?? 'auto'),
    ticketAttachmentS3Bucket: String(ticket.ticket_attachment_s3_bucket ?? ''),
    ticketAttachmentS3AccessKey: String(ticket.ticket_attachment_s3_access_key ?? ''),
    ticketAttachmentS3SecretKey: String(ticket.ticket_attachment_s3_secret_key ?? ''),
    ticketAttachmentS3PathStyle: Boolean(Number(ticket.ticket_attachment_s3_path_style ?? 1)),
    ticketAttachmentS3Prefix: String(ticket.ticket_attachment_s3_prefix ?? 'ticket-attachments'),
    ticketAttachmentS3PublicUrl: String(ticket.ticket_attachment_s3_public_url ?? ''),
    ticketAttachmentHardMaxSizeMb: numberOr(ticket.ticket_attachment_hard_max_size_mb, pick('ticketAttachmentHardMaxSizeMb')),
    ticketAttachmentHardMaxCount: numberOr(ticket.ticket_attachment_hard_max_count, pick('ticketAttachmentHardMaxCount')),
  }
}

function normalizeAccessLogSettings(group) {
  const fallback = createEmptySiteSettings()
  const value = group && typeof group === 'object' ? group : {}
  const numberOr = function numberOr(raw, defaultValue) {
    const parsed = Number(raw)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultValue
  }

  return {
    accessLogEnable: Boolean(Number(value.access_log_enable ?? 0)),
    accessLogInterval: numberOr(value.access_log_interval, fallback.accessLogInterval),
    accessLogRetentionDays: numberOr(value.access_log_retention_days, fallback.accessLogRetentionDays),
    accessLogS3Endpoint: String(value.access_log_s3_endpoint ?? ''),
    accessLogS3Region: String(value.access_log_s3_region ?? 'auto'),
    accessLogS3Bucket: String(value.access_log_s3_bucket ?? ''),
    accessLogS3AccessKey: String(value.access_log_s3_access_key ?? ''),
    accessLogS3SecretKey: String(value.access_log_s3_secret_key ?? ''),
    accessLogS3PathStyle: Boolean(Number(value.access_log_s3_path_style ?? 1)),
    accessLogS3Prefix: String(value.access_log_s3_prefix ?? fallback.accessLogS3Prefix),
  }
}

function createAccessLogSettingsPayload(settings = {}) {
  return {
    access_log_enable: settings.accessLogEnable ? 1 : 0,
    access_log_interval: Number(settings.accessLogInterval || 300),
    access_log_retention_days: Number(settings.accessLogRetentionDays || 30),
    access_log_s3_endpoint: String(settings.accessLogS3Endpoint || '').trim(),
    access_log_s3_region: String(settings.accessLogS3Region || '').trim(),
    access_log_s3_bucket: String(settings.accessLogS3Bucket || '').trim(),
    access_log_s3_access_key: String(settings.accessLogS3AccessKey || '').trim(),
    access_log_s3_secret_key: String(settings.accessLogS3SecretKey || '').trim(),
    access_log_s3_path_style: settings.accessLogS3PathStyle ? 1 : 0,
    access_log_s3_prefix: String(settings.accessLogS3Prefix || '').trim(),
  }
}

function normalizeAbuseSettings(group) {
  const value = group && typeof group === 'object' ? group : {}

  return Object.fromEntries(ABUSE_SETTING_FIELDS.map(function normalizeField([formKey, backendKey, kind, defaultValue]) {
    const raw = value[backendKey]

    if (kind === 'bool') {
      return [formKey, raw === undefined || raw === null ? defaultValue : Boolean(Number(raw))]
    }

    if (kind === 'int') {
      // 0 是有效值：表示不看这一条判定
      const parsed = Number(raw)
      return [formKey, raw !== undefined && raw !== null && raw !== '' && Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : defaultValue]
    }

    if (kind === 'planOverrides') {
      return [formKey, (Array.isArray(raw) ? raw : []).map(function mapOverride(row) {
        return { planId: Number(row?.plan_id || 0), metric: String(row?.metric || ''), value: Math.max(0, Math.floor(Number(row?.value || 0))) }
      })]
    }

    if (kind === 'nodeExempt') {
      return [formKey, (Array.isArray(raw) ? raw : []).map(function mapExempt(row) {
        return { nodeId: Number(row?.node_id || 0), rules: Array.isArray(row?.rules) ? row.rules.map(String) : [] }
      })]
    }

    return [formKey, raw === undefined || raw === null ? defaultValue : String(raw)]
  }))
}

function createAbuseSettingsPayload(settings = {}) {
  return Object.fromEntries(ABUSE_SETTING_FIELDS.map(function createField([formKey, backendKey, kind, defaultValue]) {
    const raw = settings[formKey]

    if (kind === 'bool') {
      return [backendKey, (raw === undefined ? defaultValue : raw) ? 1 : 0]
    }

    if (kind === 'int') {
      const parsed = Number(raw)
      return [backendKey, raw !== undefined && raw !== null && raw !== '' && Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : defaultValue]
    }

    // 没选全的行（没选套餐、没选判定、没选节点或规则）不提交
    if (kind === 'planOverrides') {
      return [backendKey, (Array.isArray(raw) ? raw : [])
        .filter(function complete(row) { return Number(row?.planId) > 0 && row?.metric })
        .map(function toOverride(row) {
          return { plan_id: Number(row.planId), metric: String(row.metric), value: Math.max(0, Math.floor(Number(row.value || 0))) }
        })]
    }

    if (kind === 'nodeExempt') {
      return [backendKey, (Array.isArray(raw) ? raw : [])
        .filter(function complete(row) { return Number(row?.nodeId) > 0 && Array.isArray(row?.rules) && row.rules.length })
        .map(function toExempt(row) {
          return { node_id: Number(row.nodeId), rules: row.rules.map(String) }
        })]
    }

    return [backendKey, String(raw ?? defaultValue).trim()]
  }))
}

function createTicketAttachmentSettingsPayload(settings = {}) {
  // hard max 两个键是只读的，不回传
  return {
    ticket_attachment_enable: settings.ticketAttachmentEnable ? 1 : 0,
    ticket_attachment_driver: settings.ticketAttachmentDriver === 's3' ? 's3' : 'local',
    ticket_attachment_max_size_mb: Number(settings.ticketAttachmentMaxSizeMb || 1),
    ticket_attachment_max_count: Number(settings.ticketAttachmentMaxCount || 1),
    ticket_attachment_allowed_extensions: String(settings.ticketAttachmentAllowedExtensions || '').trim(),
    ticket_attachment_daily_quota_mb: Number(settings.ticketAttachmentDailyQuotaMb || 0),
    ticket_attachment_retention_days: Number(settings.ticketAttachmentRetentionDays || 0),
    ticket_attachment_s3_endpoint: String(settings.ticketAttachmentS3Endpoint || '').trim(),
    ticket_attachment_s3_region: String(settings.ticketAttachmentS3Region || '').trim(),
    ticket_attachment_s3_bucket: String(settings.ticketAttachmentS3Bucket || '').trim(),
    ticket_attachment_s3_access_key: String(settings.ticketAttachmentS3AccessKey || '').trim(),
    ticket_attachment_s3_secret_key: String(settings.ticketAttachmentS3SecretKey || '').trim(),
    ticket_attachment_s3_path_style: settings.ticketAttachmentS3PathStyle ? 1 : 0,
    ticket_attachment_s3_prefix: String(settings.ticketAttachmentS3Prefix || '').trim(),
    ticket_attachment_s3_public_url: String(settings.ticketAttachmentS3PublicUrl || '').trim(),
  }
}

/**
 * 提现链列表归一化：后端 / 表单两种形态都收（explorer_tx ↔ explorerTx），
 * 丢掉没有名称的空行；code 为空时按名称+网络自动生成，与后端 WithdrawalConfig::slug 一致。
 */
export function normalizeWithdrawChains(raw) {
  const list = Array.isArray(raw) ? raw : []
  const seen = new Set()

  return list
    .map(function mapChain(item) {
      if (!item || typeof item !== 'object') {
        return null
      }
      const name = String(item.name || '').trim()
      const network = String(item.network || '').trim()
      const networkKey = String(item.network_key ?? item.networkKey ?? '').trim() || 'custom'
      // code 跟随网络 key 而不是展示名：展示名随时可能改，而 code 写进了每条提现记录
      const auto =
        networkKey && networkKey !== 'custom' ? `${name}_${networkKey}` : `${name} ${network}`
      const code = slugifyChainCode(String(item.code || '').trim() || auto)
      if (!name || !code || seen.has(code)) {
        return null
      }
      seen.add(code)
      return {
        code,
        name,
        networkKey,
        network,
        preset: String(item.preset || 'none'),
        explorerTx: String(item.explorer_tx ?? item.explorerTx ?? '').trim(),
        fee: Number(item.fee ?? 0) || 0,
      }
    })
    .filter(Boolean)
}

export function slugifyChainCode(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32)
}

// ===== 工单分类（后端 ticket 组的 ticket_category_hidden / ticket_feedback_enable） =====

function splitCodeList(value) {
  if (Array.isArray(value)) {
    return value.map(function toCode(item) { return String(item || '').trim() }).filter(Boolean)
  }
  return String(value || '')
    .split(/[\s,，;]+/)
    .map(function trimCode(item) { return item.trim() })
    .filter(Boolean)
}

function normalizeTicketWorkflowSettings(ticket) {
  const fallback = createEmptySiteSettings()

  if (!ticket || typeof ticket !== 'object') {
    return {
      ticketCategoryHidden: fallback.ticketCategoryHidden,
      ticketFeedbackEnable: fallback.ticketFeedbackEnable,
    }
  }

  return {
    ticketCategoryHidden: splitCodeList(ticket.ticket_category_hidden),
    ticketFeedbackEnable: ticket.ticket_feedback_enable === undefined
      ? fallback.ticketFeedbackEnable
      : Boolean(Number(ticket.ticket_feedback_enable)),
  }
}

function createTicketWorkflowSettingsPayload(settings = {}) {
  return {
    ticket_category_hidden: splitCodeList(settings.ticketCategoryHidden).join(','),
    ticket_feedback_enable: settings.ticketFeedbackEnable ? 1 : 0,
  }
}

// ===== 收据 / 账单 / 到期后邮件（后端 email 组的 billing_* 键） =====

function normalizeBillingLocale(value) {
  const normalized = String(value || '').trim()
  return ['zh-CN', 'zh-TW', 'en-US'].includes(normalized) ? normalized : 'zh-CN'
}

function normalizeDayList(value, fallbackValue) {
  const days = String(value ?? '')
    .split(/[\s,，;]+/)
    .map(function toDay(item) { return Number(item) })
    .filter(function isDay(item) { return Number.isInteger(item) && item > 0 })
  return days.length ? days.join(',') : fallbackValue
}

function normalizeBillingSettings(email) {
  const fallback = createEmptySiteSettings()
  const flag = function flag(value, defaultValue) {
    return value === undefined || value === null ? defaultValue : Boolean(Number(value))
  }

  if (!email || typeof email !== 'object') {
    return {
      billingReceiptEnable: fallback.billingReceiptEnable,
      billingInvoiceEnable: fallback.billingInvoiceEnable,
      billingInvoiceDays: fallback.billingInvoiceDays,
      billingPayLinkEnable: fallback.billingPayLinkEnable,
      billingPayLinkDays: fallback.billingPayLinkDays,
      billingLocale: fallback.billingLocale,
      billingIssuer: fallback.billingIssuer,
      billingLogo: fallback.billingLogo,
      billingRecommendPlanIds: fallback.billingRecommendPlanIds,
      billingExpiredEnable: fallback.billingExpiredEnable,
      billingWinbackEnable: fallback.billingWinbackEnable,
      billingWinbackDays: fallback.billingWinbackDays,
      billingWinbackCoupon: fallback.billingWinbackCoupon,
      billingInvoiceRetentionDays: fallback.billingInvoiceRetentionDays,
    }
  }

  const invoiceDays = Number(email.billing_invoice_days)
  const payLinkDays = Number(email.billing_pay_link_days)

  return {
    billingReceiptEnable: flag(email.billing_receipt_enable, fallback.billingReceiptEnable),
    billingInvoiceEnable: flag(email.billing_invoice_enable, fallback.billingInvoiceEnable),
    billingInvoiceDays: Number.isFinite(invoiceDays) ? Math.max(0, Math.min(30, Math.round(invoiceDays))) : fallback.billingInvoiceDays,
    billingPayLinkEnable: flag(email.billing_pay_link_enable, fallback.billingPayLinkEnable),
    billingPayLinkDays: Number.isFinite(payLinkDays) ? Math.max(0, Math.min(30, Math.round(payLinkDays))) : fallback.billingPayLinkDays,
    billingLocale: normalizeBillingLocale(email.billing_locale ?? fallback.billingLocale),
    billingIssuer: String(email.billing_issuer ?? ''),
    billingLogo: String(email.billing_logo ?? ''),
    billingRecommendPlanIds: String(email.billing_recommend_plan_ids ?? ''),
    billingExpiredEnable: flag(email.billing_expired_enable, fallback.billingExpiredEnable),
    billingWinbackEnable: flag(email.billing_winback_enable, fallback.billingWinbackEnable),
    billingWinbackDays: email.billing_winback_days === undefined
      ? fallback.billingWinbackDays
      : normalizeDayList(email.billing_winback_days, ''),
    billingWinbackCoupon: String(email.billing_winback_coupon ?? ''),
    billingInvoiceRetentionDays: normalizeRetentionDays(email.billing_invoice_retention_days, fallback.billingInvoiceRetentionDays),
  }
}

function createBillingSettingsPayload(settings = {}) {
  return {
    billing_receipt_enable: settings.billingReceiptEnable ? 1 : 0,
    billing_invoice_enable: settings.billingInvoiceEnable ? 1 : 0,
    billing_invoice_days: Math.max(0, Math.min(30, Math.round(Number(settings.billingInvoiceDays) || 0))),
    billing_pay_link_enable: settings.billingPayLinkEnable ? 1 : 0,
    billing_pay_link_days: Math.max(0, Math.min(30, Math.round(Number(settings.billingPayLinkDays) || 0))),
    billing_locale: normalizeBillingLocale(settings.billingLocale),
    billing_issuer: String(settings.billingIssuer || '').trim(),
    billing_logo: String(settings.billingLogo || '').trim(),
    // 后端只认「1,2,3」这种逗号分隔的数字串
    billing_recommend_plan_ids: String(settings.billingRecommendPlanIds || '')
      .split(/[\s,，;]+/)
      .map(function toId(item) { return item.trim() })
      .filter(function isId(item) { return /^\d+$/.test(item) })
      .join(','),
    billing_expired_enable: settings.billingExpiredEnable ? 1 : 0,
    billing_winback_enable: settings.billingWinbackEnable ? 1 : 0,
    billing_winback_days: normalizeDayList(settings.billingWinbackDays, ''),
    billing_winback_coupon: String(settings.billingWinbackCoupon || '').trim(),
    billing_invoice_retention_days: normalizeRetentionDays(settings.billingInvoiceRetentionDays, 0),
  }
}

/** 元 → 保留两位小数的数字；非法输入返回 null */
function toYuan(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null
  }
  return Math.round(parsed * 100) / 100
}

// 与 toYuan 相同，但 0 是有效值（按量保底 / 自动补充门槛填 0 = 关掉这一项）
function toYuanOrZero(value) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null
  }
  return Math.round(parsed * 100) / 100
}

function normalizeRechargeTiers(raw) {
  if (!Array.isArray(raw)) {
    return []
  }
  return raw
    .map(function mapTier(tier) {
      return { amount: toYuan(tier?.amount), bonus: toYuan(tier?.bonus) }
    })
    .filter(function keepValid(tier) {
      return tier.amount !== null && tier.bonus !== null
    })
}

function normalizeRechargeSettings(recharge) {
  const fallback = createEmptySiteSettings()

  if (!recharge || typeof recharge !== 'object') {
    return {
      rechargeEnable: fallback.rechargeEnable,
      rechargeMinAmount: fallback.rechargeMinAmount,
      rechargeMaxAmount: fallback.rechargeMaxAmount,
      rechargeBonusTiers: fallback.rechargeBonusTiers,
      rechargeQuickAmounts: fallback.rechargeQuickAmounts,
    }
  }

  return {
    rechargeEnable: Boolean(recharge.recharge_enable),
    rechargeMinAmount: toYuan(recharge.recharge_min_amount) ?? fallback.rechargeMinAmount,
    rechargeMaxAmount: toYuan(recharge.recharge_max_amount) ?? fallback.rechargeMaxAmount,
    rechargeBonusTiers: normalizeRechargeTiers(recharge.recharge_bonus_tiers),
    rechargeQuickAmounts: Array.isArray(recharge.recharge_quick_amounts)
      ? recharge.recharge_quick_amounts.map(toYuan).filter(Boolean).join(',')
      : String(recharge.recharge_quick_amounts || ''),
  }
}

function createRechargeSettingsPayload(settings = {}) {
  const quickAmounts = String(settings.rechargeQuickAmounts || '')
    .split(/[\s,，;；]+/)
    .map(toYuan)
    .filter(Boolean)

  return {
    recharge_enable: settings.rechargeEnable ? 1 : 0,
    recharge_min_amount: toYuan(settings.rechargeMinAmount) ?? 1,
    recharge_max_amount: toYuan(settings.rechargeMaxAmount) ?? 99999,
    recharge_bonus_tiers: normalizeRechargeTiers(settings.rechargeBonusTiers),
    recharge_quick_amounts: Array.from(new Set(quickAmounts)),
  }
}

function parsePaygPlanIds(raw) {
  const list = Array.isArray(raw) ? raw : String(raw || '').split(/[\s,，;；]+/)
  const ids = list
    .map(function toId(value) {
      return Number.parseInt(String(value).replace(/^#/, ''), 10)
    })
    .filter(function keepPositive(id) {
      return Number.isInteger(id) && id > 0
    })
  return Array.from(new Set(ids))
}

function normalizePaygSettings(payg) {
  const fallback = createEmptySiteSettings()

  if (!payg || typeof payg !== 'object') {
    return {
      paygPlanIds: fallback.paygPlanIds,
      paygMonthlyFloor: fallback.paygMonthlyFloor,
      paygFirstBonusGb: fallback.paygFirstBonusGb,
      paygBonusTiers: fallback.paygBonusTiers,
      paygAutoTopupEnable: fallback.paygAutoTopupEnable,
      paygAutoTopupThreshold: fallback.paygAutoTopupThreshold,
    }
  }

  const firstBonusGb = Number.parseInt(payg.payg_first_bonus_gb, 10)

  return {
    paygPlanIds: parsePaygPlanIds(payg.payg_plan_ids).join(','),
    // 0 是有效值（不设保底 / 不送 / 门槛 0），不能用 || 回落默认
    paygMonthlyFloor: toYuanOrZero(payg.payg_monthly_floor) ?? fallback.paygMonthlyFloor,
    paygFirstBonusGb: Number.isInteger(firstBonusGb) && firstBonusGb >= 0 ? firstBonusGb : fallback.paygFirstBonusGb,
    paygBonusTiers: normalizeRechargeTiers(payg.payg_bonus_tiers),
    paygAutoTopupEnable: Boolean(Number(payg.payg_auto_topup_enable ?? 0)),
    paygAutoTopupThreshold: toYuanOrZero(payg.payg_auto_topup_threshold) ?? fallback.paygAutoTopupThreshold,
  }
}

function createPaygSettingsPayload(settings = {}) {
  const firstBonusGb = Number.parseInt(settings.paygFirstBonusGb, 10)

  return {
    payg_plan_ids: parsePaygPlanIds(settings.paygPlanIds),
    payg_monthly_floor: toYuanOrZero(settings.paygMonthlyFloor) ?? 0,
    payg_first_bonus_gb: Number.isInteger(firstBonusGb) && firstBonusGb >= 0 ? firstBonusGb : 0,
    payg_bonus_tiers: normalizeRechargeTiers(settings.paygBonusTiers),
    payg_auto_topup_enable: settings.paygAutoTopupEnable ? 1 : 0,
    payg_auto_topup_threshold: toYuanOrZero(settings.paygAutoTopupThreshold) ?? 0,
  }
}

function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(value, 10)
  return Number.isInteger(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback
}

// 客户 AI 助手：总开关、接入地址、一键授权、AI 下单总闸与各项上限（范围与后端 McpConfig 一致）
function normalizeMcpSettings(mcp) {
  const fallback = createEmptySiteSettings()

  if (!mcp || typeof mcp !== 'object') {
    return {
      mcpEnable: fallback.mcpEnable,
      mcpEndpointUrl: fallback.mcpEndpointUrl,
      mcpOrderEnable: fallback.mcpOrderEnable,
      mcpDailyOrderLimit: fallback.mcpDailyOrderLimit,
      mcpRatePerMinute: fallback.mcpRatePerMinute,
      mcpRatePerDay: fallback.mcpRatePerDay,
      mcpTokenIdleDays: fallback.mcpTokenIdleDays,
      mcpOauthEnable: fallback.mcpOauthEnable,
    }
  }

  return {
    mcpEnable: Boolean(Number(mcp.mcp_enable ?? 0)),
    mcpEndpointUrl: String(mcp.mcp_endpoint_url ?? ''),
    mcpOrderEnable: Boolean(Number(mcp.mcp_order_enable ?? 1)),
    mcpDailyOrderLimit: clampInt(mcp.mcp_daily_order_limit, 0, 100, fallback.mcpDailyOrderLimit),
    mcpRatePerMinute: clampInt(mcp.mcp_rate_per_minute, 1, 600, fallback.mcpRatePerMinute),
    mcpRatePerDay: clampInt(mcp.mcp_rate_per_day, 1, 100000, fallback.mcpRatePerDay),
    mcpTokenIdleDays: clampInt(mcp.mcp_token_idle_days, 1, 365, fallback.mcpTokenIdleDays),
    mcpOauthEnable: Boolean(Number(mcp.mcp_oauth_enable ?? 1)),
  }
}

function createMcpSettingsPayload(settings = {}) {
  const fallback = createEmptySiteSettings()

  return {
    mcp_enable: settings.mcpEnable ? 1 : 0,
    mcp_endpoint_url: String(settings.mcpEndpointUrl ?? '').trim(),
    mcp_order_enable: settings.mcpOrderEnable ? 1 : 0,
    mcp_daily_order_limit: clampInt(settings.mcpDailyOrderLimit, 0, 100, fallback.mcpDailyOrderLimit),
    mcp_rate_per_minute: clampInt(settings.mcpRatePerMinute, 1, 600, fallback.mcpRatePerMinute),
    mcp_rate_per_day: clampInt(settings.mcpRatePerDay, 1, 100000, fallback.mcpRatePerDay),
    mcp_token_idle_days: clampInt(settings.mcpTokenIdleDays, 1, 365, fallback.mcpTokenIdleDays),
    mcp_oauth_enable: settings.mcpOauthEnable ? 1 : 0,
  }
}
