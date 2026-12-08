<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Copy, Download, RefreshCw, Search, Settings2 } from 'lucide-vue-next'
import SectionCard from '../components/common/SectionCard.vue'
import {
  createEmptyDeletionsPagination,
  fetchAccountDeletionConfig,
  fetchAccountDeletionDetail,
  fetchAccountDeletions,
  fetchAccountDeletionStats,
  saveAccountDeletionConfig,
} from '../services/accountDeletions'
import { copyText } from '../utils/clipboard'
import { toOrder, toUser } from '../utils/crossLink'
import { createPageSizePreference } from '../utils/pageSizePreference'
import { createSequence } from '../utils/sequence'

const route = useRoute()
const router = useRouter()

const list = ref([])
const pageSizePreference = createPageSizePreference('accountDeletions', 15, [15, 30, 50, 100])
const pagination = ref({ ...createEmptyDeletionsPagination(), pageSize: pageSizePreference.initialSize })
const loading = ref(false)
const errorMsg = ref('')
// 这页多半是拿邮箱来查证的，默认看全部
const statusFilter = ref('')
const keyword = ref('')
const stats = ref(null)

const statusOptions = [
  { label: '全部', value: '' },
  { label: '冷静期', value: 'pending' },
  { label: '已注销', value: 'completed' },
  { label: '已撤回', value: 'cancelled' },
  { label: '存档已清除', value: 'purged' },
]

const listSeq = createSequence()

async function loadList() {
  const my = listSeq.next()
  loading.value = true
  errorMsg.value = ''
  try {
    const result = await fetchAccountDeletions({
      page: pagination.value.page,
      pageSize: pagination.value.pageSize,
      status: statusFilter.value,
      keyword: keyword.value.trim(),
    })
    if (!listSeq.isCurrent(my)) return
    list.value = result.list
    pagination.value = result.pagination
  } catch (err) {
    if (!listSeq.isCurrent(my)) return
    errorMsg.value = err?.message || '加载注销记录失败'
  } finally {
    if (listSeq.isCurrent(my)) loading.value = false
  }
}

async function loadStats() {
  try {
    stats.value = await fetchAccountDeletionStats()
  } catch (err) {
    console.warn('[AccountDeletionsPage] 加载统计失败', err)
  }
}

function refreshAll() {
  loadList()
  loadStats()
}

function handleSearch() {
  pagination.value.page = 1
  loadList()
}

function pickStatus(value) {
  statusFilter.value = value
  handleSearch()
}

function handlePageChange(page) {
  pagination.value.page = page
  loadList()
}

function handlePageSizeChange(size) {
  pageSizePreference.save(size)
  pagination.value.pageSize = size
  pagination.value.page = 1
  loadList()
}

async function handleCopy(text, label = '已复制') {
  if (!text) return
  if (await copyText(text)) ElMessage.success(label)
  else ElMessage.error('复制失败，浏览器拒绝访问剪贴板')
}

function openInNewTab(location) {
  if (!location) return
  window.open(router.resolve(location).href, '_blank', 'noopener,noreferrer')
}

// 存档清除后用户行也删掉了，没有可跳的地方
function openUser(row) {
  if (!row?.userId || row.status === 'purged') return
  openInNewTab(toUser(row.userId))
}

function statusHint(row) {
  if (row.status === 'pending') return row.lastSkip ? '到期暂缓' : `${row.dueShort} 到期`
  if (row.status === 'completed') return `保留至 ${row.purgeShort.slice(0, -6) || row.purgeShort}`
  if (row.status === 'cancelled') return `${row.cancelledAt.slice(5)} 撤回`
  if (row.status === 'purged') return row.purgedAt.slice(0, 10)
  return ''
}

// ===== 详情 =====
const detailVisible = ref(false)
const detail = ref(null)
const detailLoading = ref(false)
const detailTab = ref('overview')

async function openDetail(row) {
  detailVisible.value = true
  detailLoading.value = true
  detailTab.value = 'overview'
  detail.value = null
  try {
    detail.value = await fetchAccountDeletionDetail(row.id)
  } catch (err) {
    ElMessage.error(err?.message || '加载详情失败')
    detailVisible.value = false
  } finally {
    detailLoading.value = false
  }
}

const evidence = computed(function evidence() {
  return detail.value?.evidence || null
})

const detailTitle = computed(function detailTitle() {
  if (!detail.value) return '注销记录'
  return `注销记录 #${detail.value.id} · 用户 ${detail.value.userId}`
})

/** 把存档原样导出成 JSON：纠纷、拒付时直接交给支付渠道或附在申诉里 */
function downloadEvidence() {
  const d = detail.value
  if (!d?.evidence) return
  const payload = {
    deletion_id: d.id,
    user_id: d.userId,
    status: d.status,
    exported_at: new Date().toISOString(),
    evidence: d.evidence.raw,
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `account-deletion-${d.id}-user-${d.userId}.json`
  a.click()
  setTimeout(function revoke() { URL.revokeObjectURL(url) }, 1000)
}

// ===== 设置 =====
const settingsVisible = ref(false)
const settingsLoading = ref(false)
const settingsSaving = ref(false)
const settingsForm = reactive({
  enabled: false,
  coolingDays: 7,
  retentionDays: 1095,
  rejoinNoNewbie: true,
})

async function openSettings() {
  settingsVisible.value = true
  settingsLoading.value = true
  try {
    Object.assign(settingsForm, await fetchAccountDeletionConfig())
  } catch (err) {
    ElMessage.error(err?.message || '加载注销设置失败')
    settingsVisible.value = false
  } finally {
    settingsLoading.value = false
  }
}

const retentionText = computed(function retentionText() {
  const days = Number(settingsForm.retentionDays || 0)
  if (days > 0 && days % 365 === 0) return `= ${days / 365} 年`
  return days >= 365 ? `≈ ${(days / 365).toFixed(1)} 年` : '天'
})

async function saveSettings() {
  if (settingsSaving.value) return
  settingsSaving.value = true
  try {
    Object.assign(settingsForm, await saveAccountDeletionConfig(settingsForm))
    ElMessage.success('注销设置已保存')
  } catch (err) {
    ElMessage.error(err?.message || '保存失败')
  } finally {
    settingsSaving.value = false
  }
}

onMounted(function onMounted() {
  // 支持从用户管理等处带参数跳过来：?keyword=邮箱或用户 ID，?settings=1 直接打开设置
  if (typeof route.query.keyword === 'string' && route.query.keyword) {
    keyword.value = route.query.keyword
  }
  refreshAll()
  if (route.query.settings) openSettings()
})
</script>

<template>
  <section class="page-stack">
    <SectionCard
      title="账号注销"
      description="用户在设置页自助申请注销：验证身份后套餐立即停用，进入冷静期，期间登录即可撤回；冷静期满系统每小时自动执行。注销后账号匿名化，原邮箱、订单、支付、退款、工单等证据存在这里，保留期满自动清除。这里只能查看和改设置，执行和撤回都不经过管理员。"
    >
      <template #actions>
        <el-space wrap>
          <el-input
            v-model="keyword"
            :prefix-icon="Search"
            clearable
            placeholder="原邮箱 / 用户 ID / 记录 ID"
            style="width: 240px"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <el-button :icon="RefreshCw" class="ghost-btn small" plain type="info" @click="refreshAll">刷新</el-button>
          <el-button :icon="Settings2" type="primary" plain @click="openSettings">注销设置</el-button>
        </el-space>
      </template>

      <div v-if="stats" class="deletion-stats">
        <div class="deletion-stat" :class="{ 'deletion-stat--warn': stats.pending > 0 }">
          <span class="deletion-stat__label">冷静期中</span>
          <strong class="deletion-stat__value">{{ stats.pending }}</strong>
          <span class="deletion-stat__sub">{{ stats.nextDueAt ? `最早一个 ${stats.nextDueAt} 到期` : '没有待执行的申请' }}</span>
        </div>
        <div class="deletion-stat">
          <span class="deletion-stat__label">已注销（存档保留中）</span>
          <strong class="deletion-stat__value">{{ stats.completed }}</strong>
          <span class="deletion-stat__sub">按原邮箱可查</span>
        </div>
        <div class="deletion-stat">
          <span class="deletion-stat__label">用户撤回</span>
          <strong class="deletion-stat__value">{{ stats.cancelled }}</strong>
          <span class="deletion-stat__sub">套餐已恢复</span>
        </div>
        <div class="deletion-stat">
          <span class="deletion-stat__label">存档已清除</span>
          <strong class="deletion-stat__value">{{ stats.purged }}</strong>
          <span class="deletion-stat__sub">只剩日期，不含个人信息</span>
        </div>
      </div>

      <div class="order-filter-bar">
        <el-space wrap :size="6">
          <el-tag
            v-for="opt in statusOptions"
            :key="opt.value"
            :effect="statusFilter === opt.value ? 'dark' : 'plain'"
            class="order-filter-tag"
            @click="pickStatus(opt.value)"
          >{{ opt.label }}</el-tag>
        </el-space>
      </div>

      <el-alert
        v-if="errorMsg"
        :title="errorMsg"
        closable
        show-icon
        type="error"
        style="margin-bottom: 16px"
        @close="errorMsg = ''"
      />

      <el-table
        v-loading="loading"
        :data="list"
        stripe
        style="width: 100%"
        class="deletions-table"
        @row-click="openDetail"
      >
        <el-table-column label="原邮箱" min-width="200">
          <template #default="{ row }">
            <span class="deletion-email" :class="{ muted: !row.email }" :title="row.email">{{ row.emailText }}</span>
            <div class="muted small">记录 #{{ row.id }} · 用户 {{ row.userId }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="132">
          <template #default="{ row }">
            <el-tag :type="row.statusType" size="small" effect="dark">{{ row.statusText }}</el-tag>
            <div class="muted small deletion-hint" :class="{ 'deletion-hint--warn': row.lastSkip }" :title="row.lastSkipText">{{ statusHint(row) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="申请时间" width="150">
          <template #default="{ row }">
            <span :title="row.requestedAt">{{ row.requestedShort }}</span>
            <div class="muted small">{{ row.verifyText }}</div>
          </template>
        </el-table-column>
        <el-table-column label="已付订单" width="120">
          <template #default="{ row }">
            <template v-if="row.status === 'completed'">
              <span>{{ row.paidCount }} 单</span>
              <div class="muted small">{{ row.paidTotalText }}</div>
            </template>
            <span v-else-if="row.status === 'purged'" class="muted">已随存档清除</span>
            <span v-else-if="row.status === 'pending'" class="muted">执行时整理</span>
            <span v-else class="muted">--</span>
          </template>
        </el-table-column>
        <el-table-column label="作废金额" width="128">
          <template #default="{ row }">
            <template v-if="row.hasForfeit">
              <div v-if="row.forfeitedBalance > 0" class="small-line">余额 {{ row.forfeitedBalanceText }}</div>
              <div v-if="row.forfeitedCommission > 0" class="small-line">佣金 {{ row.forfeitedCommissionText }}</div>
            </template>
            <span v-else class="muted">无</span>
          </template>
        </el-table-column>
        <el-table-column label="原因" min-width="140">
          <template #default="{ row }">
            <span>{{ row.reasonText || '未填写' }}</span>
          </template>
        </el-table-column>
        <el-table-column fixed="right" label="操作" width="80">
          <template #default="{ row }">
            <el-button link size="small" type="primary" @click.stop="openDetail(row)">详情</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty :description="keyword ? '没有找到这个邮箱或用户的注销记录' : '还没有注销记录'" :image-size="72" />
        </template>
      </el-table>

      <el-pagination
        :current-page="pagination.page"
        :page-size="pagination.pageSize"
        :page-sizes="pageSizePreference.pageSizes"
        :total="pagination.total"
        background
        layout="total, sizes, prev, pager, next, jumper"
        style="margin-top: 16px; justify-content: flex-end"
        @current-change="handlePageChange"
        @size-change="handlePageSizeChange"
      />
    </SectionCard>

    <!-- 详情 -->
    <el-dialog v-model="detailVisible" width="min(860px, calc(100vw - 32px))" :title="detailTitle" destroy-on-close>
      <div v-loading="detailLoading" class="deletion-detail">
        <template v-if="detail">
          <el-alert
            v-for="warning in detail.warnings"
            :key="warning"
            :title="warning"
            type="warning"
            show-icon
            :closable="false"
            style="margin-bottom: 10px"
          />
          <el-alert
            v-if="detail.status === 'pending' && detail.lastSkip"
            :title="`冷静期已满，但${detail.lastSkipText}。系统每小时重试一次，不需要手动处理。`"
            type="warning"
            show-icon
            :closable="false"
            style="margin-bottom: 10px"
          />
          <el-alert
            v-else-if="detail.status === 'pending'"
            :title="`冷静期内：用户的套餐和订阅已停用，${detail.dueAt} 之前登录可以撤回，之后系统自动注销。`"
            type="info"
            show-icon
            :closable="false"
            style="margin-bottom: 10px"
          />
          <el-alert
            v-else-if="detail.status === 'purged'"
            :title="`保留期已满，${detail.purgedAt} 起存档和匿名账号都已清除，只剩下这条记录的日期。`"
            type="info"
            show-icon
            :closable="false"
            style="margin-bottom: 10px"
          />

          <el-tabs v-model="detailTab" class="deletion-tabs">
            <el-tab-pane label="申请与执行" name="overview">
              <div class="deletion-grid">
                <span class="deletion-grid__label">状态</span>
                <span class="deletion-grid__val">
                  <el-tag :type="detail.statusType" size="small" effect="dark">{{ detail.statusText }}</el-tag>
                  <span v-if="detail.status === 'completed'" class="muted">存档保留至 {{ detail.purgeAt }}</span>
                </span>

                <span class="deletion-grid__label">原邮箱</span>
                <span class="deletion-grid__val">
                  <template v-if="detail.email">
                    <span class="mono">{{ detail.email }}</span>
                    <el-button link size="small" :icon="Copy" @click="handleCopy(detail.email, '邮箱已复制')">复制</el-button>
                  </template>
                  <span v-else class="muted">{{ detail.emailText }}</span>
                </span>

                <span class="deletion-grid__label">用户</span>
                <span class="deletion-grid__val">
                  <span v-if="detail.status !== 'purged'" class="x-link" @click="openUser(detail)">#{{ detail.userId }}</span>
                  <span v-else>#{{ detail.userId }}</span>
                  <span v-if="detail.status === 'completed'" class="muted">用户表里这一行已匿名，只能查看</span>
                </span>

                <span class="deletion-grid__label">申请</span>
                <span class="deletion-grid__val">
                  {{ detail.requestedAt }} · {{ detail.verifyText }}验证
                  <span v-if="detail.termsVersion" class="muted">同意的注销须知版本 {{ detail.termsVersion }}</span>
                </span>

                <span class="deletion-grid__label">来源</span>
                <span class="deletion-grid__val">
                  <span class="mono">{{ detail.requestIp || '--' }}</span>
                  <span v-if="detail.requestUa" class="muted deletion-ua" :title="detail.requestUa">{{ detail.requestUa }}</span>
                </span>

                <span class="deletion-grid__label">冷静期</span>
                <span class="deletion-grid__val">
                  到期 {{ detail.dueAt }}
                  <span v-if="detail.status === 'cancelled'" class="muted">{{ detail.cancelledAt }} 用户撤回</span>
                  <span v-else-if="detail.completedAt !== '--'" class="muted">{{ detail.completedAt }} 执行</span>
                </span>

                <span class="deletion-grid__label">离开原因</span>
                <span class="deletion-grid__val">
                  {{ detail.reasonText || '未填写' }}
                  <span v-if="detail.reasonNote" class="muted">{{ detail.reasonNote }}</span>
                </span>

                <span class="deletion-grid__label">作废金额</span>
                <span class="deletion-grid__val">
                  <template v-if="detail.hasForfeit">
                    余额 {{ detail.forfeitedBalanceText }} · 佣金 {{ detail.forfeitedCommissionText }}
                    <span class="muted">用户申请时勾选确认过作废</span>
                  </template>
                  <span v-else class="muted" style="margin-left: 0">没有余额和佣金</span>
                </span>

                <template v-if="detail.rulesText">
                  <span class="deletion-grid__label">当时的规则</span>
                  <span class="deletion-grid__val">{{ detail.rulesText }}</span>
                </template>
              </div>

              <div v-if="evidence" class="deletion-section">
                <div class="deletion-section__head">
                  <span class="deletion-grid__label">注销时的账号</span>
                  <span class="muted">存档生成于 {{ evidence.generatedAt }}</span>
                </div>
                <div class="deletion-grid">
                  <span class="deletion-grid__label">注册 / 最后登录</span>
                  <span class="deletion-grid__val">{{ evidence.account.registeredAt }} 注册 · {{ evidence.account.lastLoginAt }} 最后登录</span>

                  <span class="deletion-grid__label">套餐</span>
                  <span class="deletion-grid__val">
                    {{ evidence.account.planName || '无套餐' }}
                    <span v-if="evidence.account.planName" class="muted">到期 {{ evidence.account.expiredAt }} · 已用 {{ evidence.account.usedText }} / {{ evidence.account.transferText }}</span>
                  </span>

                  <span class="deletion-grid__label">邀请</span>
                  <span class="deletion-grid__val">
                    <template v-if="evidence.account.inviterId">
                      由 {{ evidence.account.inviterEmail || `#${evidence.account.inviterId}` }} 邀请
                    </template>
                    <span v-else class="muted" style="margin-left: 0">无邀请人</span>
                    <span class="muted">邀请过 {{ evidence.account.inviteeCount }} 人<template v-if="evidence.account.inviteCode"> · 邀请码 {{ evidence.account.inviteCode }}</template></span>
                  </span>

                  <template v-if="evidence.account.telegramId">
                    <span class="deletion-grid__label">Telegram</span>
                    <span class="deletion-grid__val mono">{{ evidence.account.telegramId }}</span>
                  </template>

                  <template v-if="evidence.account.remarks">
                    <span class="deletion-grid__label">后台备注</span>
                    <span class="deletion-grid__val">{{ evidence.account.remarks }}</span>
                  </template>

                  <span class="deletion-grid__label">订单</span>
                  <span class="deletion-grid__val">
                    共 {{ evidence.ordersCount }} 单，已付 {{ evidence.paidCount }} 单 {{ evidence.paidTotalText }}
                  </span>
                </div>
              </div>

              <div v-if="detail.timeline.length" class="deletion-section">
                <div class="deletion-grid__label">处理记录</div>
                <el-timeline class="deletion-timeline">
                  <el-timeline-item
                    v-for="(entry, index) in detail.timeline"
                    :key="index"
                    :timestamp="entry.at"
                    placement="top"
                    size="normal"
                  >
                    <span class="deletion-timeline__what">{{ entry.text }}</span>
                    <span v-if="entry.note" class="muted">{{ entry.note }}</span>
                  </el-timeline-item>
                </el-timeline>
              </div>
            </el-tab-pane>

            <template v-if="evidence">
              <el-tab-pane :label="`订单 ${evidence.orders.length}`" name="orders">
                <el-table :data="evidence.orders" size="small" max-height="420" empty-text="没有订单">
                  <el-table-column label="订单号" min-width="170">
                    <template #default="{ row }">
                      <span class="x-link mono" @click="openInNewTab(toOrder(row.tradeNo))">{{ row.tradeNo }}</span>
                      <div class="muted small">{{ row.planName }} · {{ row.typeText }}</div>
                    </template>
                  </el-table-column>
                  <el-table-column label="金额" width="110">
                    <template #default="{ row }">
                      {{ row.amountText }}
                      <div v-if="row.balanceText" class="muted small">余额抵 {{ row.balanceText }}</div>
                    </template>
                  </el-table-column>
                  <el-table-column label="状态" width="76" prop="statusText" />
                  <el-table-column label="支付" min-width="170">
                    <template #default="{ row }">
                      <span>{{ row.payment || '--' }}</span>
                      <div v-if="row.callbackNo" class="muted small mono">{{ row.callbackNo }}</div>
                    </template>
                  </el-table-column>
                  <el-table-column label="下单 / 付款" width="140">
                    <template #default="{ row }">
                      <span class="small-line">{{ row.createdAt }}</span>
                      <div class="muted small">{{ row.paid ? row.paidAt : '未付款' }}</div>
                    </template>
                  </el-table-column>
                </el-table>
              </el-tab-pane>

              <el-tab-pane :label="`退款与充值 ${evidence.refunds.length + evidence.recharges.length}`" name="money">
                <div class="deletion-subhead">退款</div>
                <el-table :data="evidence.refunds" size="small" empty-text="没有退款记录">
                  <el-table-column label="退款单" min-width="160">
                    <template #default="{ row }">
                      <span class="mono">{{ row.refundNo }}</span>
                      <div class="muted small mono">{{ row.tradeNo }}</div>
                    </template>
                  </el-table-column>
                  <el-table-column label="金额" width="120">
                    <template #default="{ row }">
                      {{ row.amountText }}
                      <div class="muted small">原路 {{ row.cashText }}</div>
                    </template>
                  </el-table-column>
                  <el-table-column label="状态" width="90" prop="statusText" />
                  <el-table-column label="申请 / 结束" width="140">
                    <template #default="{ row }">
                      <span class="small-line">{{ row.createdAt }}</span>
                      <div class="muted small">{{ row.resolvedAt }}</div>
                    </template>
                  </el-table-column>
                </el-table>

                <div class="deletion-subhead">充值</div>
                <el-table :data="evidence.recharges" size="small" empty-text="没有充值记录">
                  <el-table-column label="充值单" min-width="160">
                    <template #default="{ row }">
                      <span class="mono">{{ row.tradeNo }}</span>
                      <div v-if="row.callbackNo" class="muted small mono">{{ row.callbackNo }}</div>
                    </template>
                  </el-table-column>
                  <el-table-column label="付 / 到账" width="140">
                    <template #default="{ row }">{{ row.payText }} / {{ row.creditText }}</template>
                  </el-table-column>
                  <el-table-column label="状态" width="80" prop="statusText" />
                  <el-table-column label="时间" width="140">
                    <template #default="{ row }">
                      <span class="small-line">{{ row.createdAt }}</span>
                      <div class="muted small">{{ row.paidAt }}</div>
                    </template>
                  </el-table-column>
                </el-table>
              </el-tab-pane>

              <el-tab-pane :label="`工单 ${evidence.tickets.length}`" name="tickets">
                <el-table :data="evidence.tickets" size="small" max-height="420" empty-text="没有工单">
                  <el-table-column label="#" width="70" prop="id" />
                  <el-table-column label="主题" min-width="220" prop="subject" />
                  <el-table-column label="消息" width="70" prop="messages" />
                  <el-table-column label="状态" width="80" prop="statusText" />
                  <el-table-column label="创建 / 最后更新" width="140">
                    <template #default="{ row }">
                      <span class="small-line">{{ row.createdAt }}</span>
                      <div class="muted small">{{ row.updatedAt }}</div>
                    </template>
                  </el-table-column>
                </el-table>
                <p class="deletion-note">工单原文仍在工单表里（用户行已匿名），存档里记的是主题和条数。</p>
              </el-tab-pane>

              <el-tab-pane label="其它" name="other">
                <div class="deletion-subhead">佣金提现</div>
                <el-table :data="evidence.withdrawals" size="small" empty-text="没有提现记录">
                  <el-table-column label="#" width="70" prop="id" />
                  <el-table-column label="金额" width="100" prop="amountText" />
                  <el-table-column label="状态" width="80" prop="statusText" />
                  <el-table-column label="收款地址" min-width="200">
                    <template #default="{ row }">
                      <span class="mono">{{ row.chain }} {{ row.address }}</span>
                      <div v-if="row.txid" class="muted small mono">{{ row.txid }}</div>
                    </template>
                  </el-table-column>
                  <el-table-column label="时间" width="140" prop="createdAt" />
                </el-table>

                <div class="deletion-subhead">付款核验</div>
                <el-table :data="evidence.enforcements" size="small" empty-text="没有核验记录">
                  <el-table-column label="对象" min-width="140" prop="subject" />
                  <el-table-column label="结论" width="120" prop="verdict" />
                  <el-table-column label="系统单号" min-width="160">
                    <template #default="{ row }"><span class="mono">{{ row.callbackNo || '--' }}</span></template>
                  </el-table-column>
                  <el-table-column label="时间" width="140" prop="checkedAt" />
                </el-table>

                <div class="deletion-subhead">收据与凭证</div>
                <el-table :data="evidence.documents" size="small" empty-text="没有单据">
                  <el-table-column label="类型" width="100" prop="kindText" />
                  <el-table-column label="编号" min-width="180">
                    <template #default="{ row }"><span class="mono">{{ row.docNo }}</span></template>
                  </el-table-column>
                  <el-table-column label="金额" width="100" prop="amountText" />
                  <el-table-column label="时间" width="140" prop="createdAt" />
                </el-table>
              </el-tab-pane>
            </template>
          </el-tabs>
        </template>
      </div>
      <template #footer>
        <el-button v-if="evidence" :icon="Download" @click="downloadEvidence">下载存档 JSON</el-button>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 设置 -->
    <el-drawer v-model="settingsVisible" title="注销设置" size="min(520px, 100vw)" destroy-on-close>
      <div v-loading="settingsLoading" class="deletion-settings">
        <el-form label-position="top">
          <el-form-item>
            <div class="deletion-settings__switch">
              <div>
                <div class="deletion-settings__switch-label">开放自助注销</div>
                <div class="deletion-settings__hint">打开后用户设置页出现「注销账号」，服务条款和隐私政策里的注销条款按下面的数字显示。关闭后已经在冷静期里的申请照常执行。</div>
              </div>
              <el-switch v-model="settingsForm.enabled" />
            </div>
          </el-form-item>
          <el-form-item label="冷静期">
            <el-input-number v-model="settingsForm.coolingDays" :min="0" :max="90" controls-position="right" />
            <span class="deletion-settings__unit">天</span>
            <div class="deletion-settings__hint">申请后套餐立即停用，冷静期内用户登录可以撤回。填 0 表示下一次整点任务就执行（最多等 1 小时）。</div>
          </el-form-item>
          <el-form-item label="证据存档保留">
            <el-input-number v-model="settingsForm.retentionDays" :min="30" :max="3650" :step="365" controls-position="right" />
            <span class="deletion-settings__unit">天 {{ retentionText }}</span>
            <div class="deletion-settings__hint">注销后原邮箱、订单与支付、退款、工单、提现记录存进存档，到期连同匿名账号一起自动删除。只影响之后提交的申请，已有记录按提交时的规则。</div>
          </el-form-item>
          <el-form-item>
            <div class="deletion-settings__switch">
              <div>
                <div class="deletion-settings__switch-label">同一邮箱重新注册不享新用户优惠</div>
                <div class="deletion-settings__hint">打开时，用注销过的邮箱重新注册的账号没有试用、新用户优惠券和礼品卡，退款次数和优惠券用量也连着以前的账号算。关掉则当作全新用户。</div>
              </div>
              <el-switch v-model="settingsForm.rejoinNoNewbie" />
            </div>
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="settingsVisible = false">关闭</el-button>
        <el-button type="primary" :loading="settingsSaving" @click="saveSettings">保存设置</el-button>
      </template>
    </el-drawer>
  </section>
</template>

<style scoped>
.deletions-table :deep(.el-table__row) {
  cursor: pointer;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  word-break: break-all;
}

.muted {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  margin-left: 4px;
}

.muted.small {
  margin-left: 0;
  font-size: 11px;
  line-height: 1.5;
}

.small-line {
  font-size: 12px;
}

.deletion-email {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.deletion-email.muted {
  margin-left: 0;
}

.deletion-hint {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.deletion-hint--warn {
  color: var(--el-color-warning);
}

.deletion-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}

.deletion-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-fill-color-lighter);
}

.deletion-stat--warn {
  border-color: var(--el-color-warning-light-5);
  background: var(--el-color-warning-light-9);
}

.deletion-stat__label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.deletion-stat__value {
  font-size: 22px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.deletion-stat__sub {
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.deletion-detail {
  min-height: 160px;
}

.deletion-tabs :deep(.el-tabs__header) {
  margin-bottom: 14px;
}

.deletion-grid {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  gap: 10px 14px;
  font-size: 13px;
  align-items: baseline;
}

.deletion-grid__label {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.deletion-grid__val {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
  word-break: break-word;
}

.deletion-ua {
  flex-basis: 100%;
  margin-left: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.deletion-section {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed var(--el-border-color);
}

.deletion-section__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;
}

.deletion-timeline {
  margin-top: 10px;
  padding-left: 2px;
}

.deletion-timeline :deep(.el-timeline-item) {
  padding-bottom: 12px;
}

.deletion-timeline__what {
  margin-right: 8px;
}

.deletion-subhead {
  margin: 14px 0 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.deletion-subhead:first-child {
  margin-top: 0;
}

.deletion-note {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.deletion-settings__unit {
  margin-left: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.deletion-settings__hint {
  width: 100%;
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.deletion-settings__switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
}

.deletion-settings__switch-label {
  font-size: 14px;
  line-height: 1.4;
}
</style>
