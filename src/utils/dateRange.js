/** 日期范围的小工具：后台的统计页都按面板日期（YYYY-MM-DD）取数。 */

export function dateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function today() {
  return dateString(new Date())
}

export function daysAgo(n) {
  const date = new Date()
  date.setDate(date.getDate() - n)
  return dateString(date)
}

/** 最近 days 天（含今天）的起止日期 */
export function lastDays(days) {
  return [daysAgo(Math.max(1, Number(days) || 1) - 1), today()]
}

/** 起止日期之间有几天（含两端） */
export function countDays(from, to) {
  if (!from || !to) return 0
  return Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86400000) + 1
}
