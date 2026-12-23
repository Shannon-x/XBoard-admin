/**
 * 跨实体跳转（cross-entity deep-link）的统一契约。
 *
 * 这里是「query 键名」的唯一来源 —— 每个目标页面的 onMounted 读取器必须
 * 使用与此处完全一致的键名，否则跳转过去不会自动筛选。改键名只需改这一处
 * 和对应的 5 个读取器（Users / Coupons / NodeGroups / Plans 高亮）。
 *
 * 设计取舍：
 *  - 一律使用具名路由 { name }，绝不用 { path }。整个后台都挂在
 *    `frontendSecurePath`(basePath) 前缀下，相对 path 只在「兄弟路由之间」
 *    碰巧能用，换个深度或改了安全路径就会静默失效（见 router/index.js:117）。
 *  - 每个 builder 返回一个「路由位置对象」或 null。null 表示「无可跳转目标」，
 *    模板应渲染为纯文本而不是链接 —— 由 isLinkable() 统一兜底 '--' / 空值。
 *  - 不在此处捕获 router 实例：调用方自己持有 router，详情弹窗里的链接可选择
 *    新标签页打开（router.resolve(loc).href + window.open），列表单元格走
 *    同标签 router.push(loc)。把这个分支留给调用方，意图更清晰。
 */

/** 值是否值得做成可点击链接（排除 null/undefined/空串/占位符 '--'）。 */
export function isLinkable(v) {
  return v != null && v !== '' && v !== '--'
}

/**
 * 跳转到「用户管理」并定位某用户。
 * 有数字 id 时按 id 精确筛选（并把 email 作为展示伴随项）；
 * 只有 email 时退化为邮箱 LIKE 搜索。
 */
export function toUser(id, email) {
  if (isLinkable(id)) {
    const query = { user_id: String(id) }
    if (isLinkable(email)) query.user_email = String(email)
    return { name: 'users', query }
  }
  if (isLinkable(email)) {
    return { name: 'users', query: { email: String(email) } }
  }
  return null
}

/** 跳转到「订单管理」并按某用户筛选（订单页按 user_id 精确筛选）。 */
export function toOrdersByUser(id, email) {
  if (!isLinkable(id)) return null
  const query = { user_id: String(id) }
  if (isLinkable(email)) query.user_email = String(email)
  return { name: 'orders', query }
}

/** 跳转到「工单管理」并按用户邮箱筛选。 */
export function toTicketsByUser(email) {
  return isLinkable(email) ? { name: 'tickets', query: { user_email: String(email) } } : null
}

/** 跳转到「套餐管理」并高亮某套餐行（套餐页无搜索框，落地后高亮+滚动）。 */
export function toPlan(id) {
  return isLinkable(id) ? { name: 'plans', query: { plan_id: String(id) } } : null
}

/**
 * 跳转到「优惠券管理」并筛选。优先用名称；只有券码时传 coupon_code，
 * 目标页会把搜索字段一并切到 code —— 两者是不同的 filter 列，
 * 传哪个 query 键就必须搜对应的列，否则必然 0 条。
 */
export function toCoupon(name, code) {
  if (isLinkable(name)) return { name: 'coupons', query: { coupon_name: String(name) } }
  if (isLinkable(code)) return { name: 'coupons', query: { coupon_code: String(code) } }
  return null
}

/** 跳转到「权限组」并按组 id 精确定位。 */
export function toNodeGroup(id) {
  return isLinkable(id) ? { name: 'nodeGroups', query: { group_id: String(id) } } : null
}

/** 跳转到「订单管理」并按订单号精确定位（订单页读取 trade_no 填入搜索框）。 */
export function toOrder(tradeNo) {
  return isLinkable(tradeNo) ? { name: 'orders', query: { trade_no: String(tradeNo) } } : null
}

/** 跳转到「账单与收据」，按订单 / 用户 / 邮箱筛选归档文档。 */
export function toBillingDocuments({ orderId, userId, email } = {}) {
  const query = {}
  if (isLinkable(orderId)) query.order_id = String(orderId)
  if (isLinkable(userId)) query.user_id = String(userId)
  if (isLinkable(email)) query.email = String(email)
  return { name: 'billingDocuments', query }
}

/** 跳转到「充值记录」，按充值单号 / 用户筛选。 */
export function toRecharges({ tradeNo, userId, email } = {}) {
  const query = {}
  if (isLinkable(tradeNo)) query.trade_no = String(tradeNo)
  if (isLinkable(userId)) query.user_id = String(userId)
  if (isLinkable(email)) query.email = String(email)
  return { name: 'recharges', query }
}

/** 跳转到「AI 助手」并只看某位客户（AiAssistantPage 读 user_id / user_email / email / tab）。 */
export function toAiAssistant(id, email, tab) {
  const query = {}
  if (isLinkable(id)) {
    query.user_id = String(id)
    if (isLinkable(email)) query.user_email = String(email)
  } else if (isLinkable(email)) {
    query.email = String(email)
  }
  if (isLinkable(tab)) query.tab = String(tab)
  return { name: 'aiAssistant', query }
}

/** 跳转到「邮件投递」并按邮箱筛选投递日志。 */
export function toMailDelivery(email) {
  return { name: 'mailDelivery', query: isLinkable(email) ? { email: String(email) } : {} }
}

/**
 * 跳转到「用户访问记录」并打开某用户的日汇总。
 * 带上 from / to（YYYY-MM-DD）时汇总和明细的日期都预先选好；host 预填进明细的「目标包含」。
 */
export function toAccessLogs(id, { from, to, host } = {}) {
  const query = {}
  if (isLinkable(id)) query.user_id = String(id)
  if (isLinkable(from)) query.from = String(from)
  if (isLinkable(to || from)) query.to = String(to || from)
  if (isLinkable(host)) query.host = String(host)
  return { name: 'accessLogs', query }
}

/** 跳转到「访问分析」（全站的网站、节点、用户排行）。 */
export function toAccessStats(tab) {
  return { name: 'accessStats', query: isLinkable(tab) ? { tab: String(tab) } : {} }
}

/** 跳转到「节点流量」，带节点 ID 时直接打开这个节点的详情。 */
export function toNodeTraffic(id) {
  return { name: 'nodeTraffic', query: isLinkable(id) ? { node_id: String(id) } : {} }
}

/** 跳转到「滥用预警」并列出某用户的全部预警（含已处理的）。 */
export function toAbuseAlerts(id) {
  return { name: 'abuseAlerts', query: isLinkable(id) ? { user_id: String(id) } : {} }
}

/** 跳转到「封禁与申诉」并打开某用户的封禁详情（BansPage 读 user_id / user_email）。 */
export function toBans(id, email) {
  const query = {}
  if (isLinkable(id)) query.user_id = String(id)
  if (isLinkable(email)) query.user_email = String(email)
  return { name: 'bans', query }
}

/** 跳转到「系统设置」的某个分组（如 'security'），与 SettingsPage 的 :category 路由参数对应。 */
export function toSettings(category) {
  return { name: 'settings', params: isLinkable(category) ? { category } : {} }
}

/**
 * 跳转到「用户管理」并带上高级筛选（仪表盘的续费漏斗、套餐分布用）。
 * 读取器在 UsersPage.applyQueryFilter：plan_id / expired_after / expired_before /
 * auto_renew / active_only。时间是 unix 秒。
 */
export function toUsersFiltered({ planId, expiredAfter, expiredBefore, autoRenew, activeOnly } = {}) {
  const query = {}
  if (isLinkable(planId)) query.plan_id = String(planId)
  if (isLinkable(expiredAfter)) query.expired_after = String(expiredAfter)
  if (isLinkable(expiredBefore)) query.expired_before = String(expiredBefore)
  if (autoRenew) query.auto_renew = '1'
  if (activeOnly) query.active_only = '1'
  return Object.keys(query).length ? { name: 'users', query } : null
}
