<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Copy, Download, RefreshCw, Search, Settings2 } from 'lucide-vue-next'
import SectionCard from '../components/common/SectionCard.vue'
import {
  claimRefund,
  completeRefund,
  createEmptyRefundsPagination,
  fetchManagedRefunds,
  fetchRefundConfig,
  fetchRefundDetail,
  fetchRefundQr,
  fetchRefundStats,
  rejectRefund,
  releaseRefund,
  reopenRefund,
  rotateRefundBotToken,
  saveRefundConfig,
} from '../services/refunds'
import { copyText } from '../utils/clipboard'
import { createSequence } from '../utils/sequence'
import { createPageSizePreference } from '../utils/pageSizePreference'

const route = useRoute()
const router = useRouter()

const list = ref([])
const pageSizePreference = createPageSizePreference('refunds', 15, [15, 30, 50, 100])
const pagination = ref({ ...createEmptyRefundsPagination(), pageSize: pageSizePreference.initialSize })
const loading = ref(false)
const errorMsg = ref('')
// 默认只看还没处理完的：这页打开就是为了干活
const statusFilter = ref('open')
const keyword = ref('')
const stats = ref(null)

const statusOptions = [
  { label: '未完成', value: 'open' },
  { label: '待处理', value: 'pending' },
  { label: '处理中', value: 'processing' },
  { label: '撤回待确认', value: 'withdrawing' },
  { label: '已退款', value: 'refunded' },
  { label: '已拒绝', value: 'rejected' },
  { label: '用户已撤销', value: 'cancelled' },
  { label: '全部', value: '' },
]

const listSeq = createSequence()

async function loadList() {
  const my = listSeq.next()
  loading.value = true
  errorMsg.value = ''
  try {
    const result = await fetchManagedRefunds({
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
    errorMsg.value = err?.message || '加载退款列表失败'
  } finally {
    if (listSeq.isCurrent(my)) loading.value = false
  }
}

async function loadStats() {
  try {
    stats.value = await fetchRefundStats()
  } catch (err) {
    console.warn('[RefundsPage] 加载统计失败', err)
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

const oldestWaitText = computed(function oldestWaitText() {
  const s = stats.value
  if (!s?.oldestOpenAt || !s.serverTime) return ''
  const minutes = Math.max(0, Math.floor((s.serverTime - s.oldestOpenAt) / 60))
  if (minutes < 60) return `${minutes} 分钟`
  if (minutes < 60 * 48) return `${(minutes / 60).toFixed(1)} 小时`
  return `${Math.floor(minutes / 1440)} 天`
})

async function handleCopy(text, label = '已复制') {
  if (!text) return
  if (await copyText(text)) ElMessage.success(label)
  else ElMessage.error('复制失败，浏览器拒绝访问剪贴板')
}

function openUser(row) {
  if (!row?.userId) return
  const href = router.resolve({ name: 'users', query: { user_id: row.userId, user_email: row.userEmail } }).href
  window.open(href, '_blank', 'noopener,noreferrer')
}

function openOrder(row) {
  if (!row?.tradeNo) return
  const href = router.resolve({ name: 'orders', query: { trade_no: row.tradeNo } }).href
  window.open(href, '_blank', 'noopener,noreferrer')
}

// ===== 详情 =====
const detailVisible = ref(false)
const detail = ref(null)
const detailLoading = ref(false)

async function openDetail(row) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null
  try {
    detail.value = await fetchRefundDetail(row.id)
    loadQr(detail.value)
  } catch (err) {
    ElMessage.error(err?.message || '加载详情失败')
    detailVisible.value = false
  } finally {
    detailLoading.value = false
  }
}

// 收款码单独取（一张一两百 KB），详情先出来，图随后补上；操作后刷新详情不重复取
const detailQr = ref(null)
const detailQrLoading = ref(false)

async function loadQr(target) {
  if (!target?.hasQr) {
    detailQr.value = null
    return
  }
  if (detailQr.value?.id === target.id) return
  detailQr.value = null
  detailQrLoading.value = true
  try {
    const qr = await fetchRefundQr(target.id)
    if (detail.value?.id === target.id) detailQr.value = { id: target.id, ...qr }
  } catch (err) {
    ElMessage.warning(err?.message || '收款码加载失败')
  } finally {
    detailQrLoading.value = false
  }
}

/** 动作成功 / 状态冲突之后：列表、统计、打开着的详情一起换成最新 */
async function afterAction(id) {
  refreshAll()
  if (detailVisible.value && detail.value?.id === id) {
    try {
      detail.value = await fetchRefundDetail(id)
    } catch {
      detailVisible.value = false
    }
  }
}

const acting = ref(0)

async function runAction(row, action, successText) {
  if (acting.value) return
  acting.value = row.id
  try {
    await action()
    ElMessage.success(successText)
  } catch (err) {
    // 群里的人可能刚好先点了，或者用户刚撤销：后端会说清楚现在是什么状态，照样刷新
    ElMessage.error(err?.message || '操作失败')
  } finally {
    acting.value = 0
    afterAction(row.id)
  }
}

function handleClaim(row) {
  runAction(row, function claim() { return claimRefund(row.id) }, row.canCancel ? '已认领，用户不能再撤销这笔申请' : '已认领，群里的卡片会同步更新')
}

function handleRelease(row) {
  runAction(row, function release() { return releaseRefund(row.id) }, '已放回待处理')
}

/**
 * 撤回拒绝：纠正误拒（点错了单，或者和用户沟通后又同意退）。用户的套餐会再停一次、还会收到一封邮件，所以先问一句。
 * 退款单回到拒绝前所在的那一步：订单号给过支付商的，回来仍然锁定、用户不能撤销；还在冷静期里的接着走冷静期。
 * 群里没有这个按钮：退不退是商户的决定，只在后台做。
 */
function reopenConsequence(row) {
  if (!row.goesToGroup) return '这是纯余额支付的订单，不经过支付商，撤回后在这里确认已退款即可。'
  if (row.inGroup) return '订单号已经给过支付商：撤回后群里会重新发一张卡片，用户不能撤销。支付商要是已经把钱退了，撤回后直接点「确认已退款」。'
  return `这笔申请还没发给过支付商：撤回后接着走冷静期，原来的撤销截止时间（${row.cancelUntil}）之前用户仍可撤销，过了就发到支付商的群。`
}

async function handleReopen(row) {
  try {
    await ElMessageBox.confirm(
      `退款单会回到「待处理」，${row.userEmail} 的套餐将重新停用，并收到一封「退款申请已重新受理」的邮件。${reopenConsequence(row)}`,
      '撤回这次拒绝？',
      { confirmButtonText: '撤回拒绝', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  runAction(row, function reopen() { return reopenRefund(row.id) }, '已撤回拒绝，退款单回到待处理')
}

// ===== 确认已退款 =====
const completeVisible = ref(false)
const completeTarget = ref(null)
const completeSubmitting = ref(false)
const completeForm = reactive({ gatewayRefundNo: '', confirmed: false })

function openComplete(row) {
  completeTarget.value = row
  completeForm.gatewayRefundNo = ''
  completeForm.confirmed = false
  completeVisible.value = true
}

async function submitComplete() {
  const row = completeTarget.value
  if (!row || completeSubmitting.value) return
  if (row.amountCash > 0 && !completeForm.confirmed) {
    ElMessage.warning('请先勾选确认这笔钱已经原路退回')
    return
  }
  completeSubmitting.value = true
  try {
    await completeRefund(row.id, completeForm.gatewayRefundNo)
    ElMessage.success('退款已完成，已通知用户')
    completeVisible.value = false
  } catch (err) {
    ElMessage.error(err?.message || '操作失败')
  } finally {
    completeSubmitting.value = false
    afterAction(row.id)
  }
}

// ===== 拒绝 =====
const rejectVisible = ref(false)
const rejectTarget = ref(null)
const rejectSubmitting = ref(false)
const rejectForm = reactive({ code: '', text: '' })
const rejectCodes = ref([])

const rejectOption = computed(function rejectOption() {
  return rejectCodes.value.find(function match(item) { return item.code === rejectForm.code }) || null
})

const rejectPreview = computed(function rejectPreview() {
  if (rejectForm.code === 'custom') return rejectForm.text.trim()
  // 可改写的理由（收款码无效）：写了就用写的，清空就回到预设
  if (rejectOption.value?.editable) return rejectForm.text.trim() || rejectOption.value.text
  return rejectOption.value?.text || ''
})

// 收款码无效拒绝后能不能重新申请：仍限付款后的时间窗（老后端没给截止时间时当作还能申请）
const windowHoursNow = computed(function windowHoursNow() {
  return config.value ? config.value.settings.windowHours : 48
})
const resubmitOpen = computed(function resubmitOpen() {
  const deadline = rejectTarget.value?.applyDeadline || 0
  return !deadline || deadline * 1000 > Date.now()
})

// 换理由时：可改写的预设理由把预设文案填进输入框，方便在它上面改（比如写明传的是支付宝账单截图）
function pickRejectCode(code) {
  const option = rejectCodes.value.find(function match(item) { return item.code === code })
  rejectForm.text = option && option.editable && option.code !== 'custom' ? option.text : ''
}

async function ensureConfig() {
  if (config.value) return config.value
  config.value = await fetchRefundConfig()
  rejectCodes.value = config.value.rejectCodes
  return config.value
}

async function openReject(row) {
  rejectTarget.value = row
  rejectForm.code = ''
  rejectForm.text = ''
  rejectVisible.value = true
  try {
    await ensureConfig()
  } catch (err) {
    ElMessage.error(err?.message || '加载拒绝理由失败')
  }
}

async function submitReject() {
  const row = rejectTarget.value
  if (!row || rejectSubmitting.value) return
  if (!rejectForm.code) {
    ElMessage.warning('请选择拒绝理由')
    return
  }
  if (rejectForm.code === 'custom' && !rejectForm.text.trim()) {
    ElMessage.warning('请写下拒绝理由，它会原样写进给用户的邮件')
    return
  }
  rejectSubmitting.value = true
  try {
    const result = await rejectRefund(row.id, rejectForm.code, rejectForm.text)
    ElMessage.success(result.isWithdrawing
      ? '已撤回，群里的卡片会改成「先别退款」。支付商确认没退过后才拒绝、恢复套餐、通知用户'
      : '已拒绝，套餐已恢复，已通知用户')
    rejectVisible.value = false
  } catch (err) {
    ElMessage.error(err?.message || '操作失败')
  } finally {
    rejectSubmitting.value = false
    afterAction(row.id)
  }
}

// ===== 设置 =====
const config = ref(null)
const settingsVisible = ref(false)
const settingsLoading = ref(false)
const settingsSaving = ref(false)
const settingsForm = reactive({
  enabled: false,
  windowHours: 48,
  trafficLimitMb: 51200,
  trafficPercent: 10,
  includeRenewal: false,
  maxPerUser: 1,
  feeRefundable: true,
  remindHours: 6,
  cancelMinutes: 10,
  operatorTgIds: '',
  tgChatId: '',
  tgThreadId: 0,
})
const botTokenSet = ref(false)
const freshToken = ref('')
const tokenGenerating = ref(false)

function fillSettings(next) {
  Object.assign(settingsForm, {
    enabled: next.settings.enabled,
    windowHours: next.settings.windowHours,
    trafficLimitMb: next.settings.trafficLimitMb,
    trafficPercent: next.settings.trafficPercent,
    includeRenewal: next.settings.includeRenewal,
    maxPerUser: next.settings.maxPerUser,
    feeRefundable: next.settings.feeRefundable,
    remindHours: next.settings.remindHours,
    cancelMinutes: next.settings.cancelMinutes,
    operatorTgIds: next.settings.operatorTgIds,
    tgChatId: next.settings.tgChatId,
    tgThreadId: next.settings.tgThreadId,
  })
  botTokenSet.value = next.settings.botTokenSet
}

async function openSettings() {
  settingsVisible.value = true
  settingsLoading.value = true
  freshToken.value = ''
  try {
    // 每次打开都重新拉：机器人在群里 /bind、/set 也会改这些值
    config.value = await fetchRefundConfig()
    rejectCodes.value = config.value.rejectCodes
    fillSettings(config.value)
  } catch (err) {
    ElMessage.error(err?.message || '加载退款设置失败')
    settingsVisible.value = false
  } finally {
    settingsLoading.value = false
  }
}

const trafficLimitText = computed(function trafficLimitText() {
  const mb = Number(settingsForm.trafficLimitMb || 0)
  if (mb <= 0) return '0 = 一点流量都没用过才能退'
  return mb >= 1024 ? `= ${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 2)} GB` : `= ${mb} MB`
})

function formatGb(gb) {
  return Number.isInteger(gb) ? `${gb} GB` : `${gb.toFixed(1)} GB`
}

// 按现在填的比例和封顶，举几个常见套餐的例子：一眼看出小套餐能用多少、从多大开始封顶
const trafficExamples = computed(function trafficExamples() {
  const percent = Number(settingsForm.trafficPercent || 0)
  const capGb = Number(settingsForm.trafficLimitMb || 0) / 1024
  if (capGb <= 0) return '任何订单用过一点流量都不能退。'
  if (percent <= 0) return `不按比例：任何订单都按封顶 ${formatGb(capGb)} 算。`
  const sample = [50, 100, 250, 500].map(function example(gb) {
    return `${gb} GB 套餐可用 ${formatGb(Math.min(capGb, (gb * percent) / 100))}`
  })
  const from = Math.ceil((capGb * 100) / percent)
  return `${sample.join('，')}；${formatGb(from)} 以上的一律 ${formatGb(capGb)}。按量充值按这一笔买的流量算，赠送不算。`
})

async function saveSettings() {
  if (settingsSaving.value) return
  settingsSaving.value = true
  try {
    config.value = await saveRefundConfig(settingsForm)
    fillSettings(config.value)
    ElMessage.success('退款设置已保存')
    loadStats()
  } catch (err) {
    ElMessage.error(err?.message || '保存失败')
  } finally {
    settingsSaving.value = false
  }
}

async function generateToken() {
  if (tokenGenerating.value) return
  if (botTokenSet.value) {
    try {
      await ElMessageBox.confirm(
        '重新生成后旧密钥立刻失效，机器人要换上新的密钥并重启才能继续工作。',
        '重新生成机器人密钥',
        { confirmButtonText: '重新生成', cancelButtonText: '取消', type: 'warning' },
      )
    } catch {
      return
    }
  }
  tokenGenerating.value = true
  try {
    freshToken.value = await rotateRefundBotToken()
    botTokenSet.value = true
    if (config.value) config.value.settings.botTokenSet = true
  } catch (err) {
    ElMessage.error(err?.message || '生成密钥失败')
  } finally {
    tokenGenerating.value = false
  }
}

onMounted(function onMounted() {
  // 支持从别处带参数跳过来：?keyword=RF-… 直接定位一张单，?settings=1 直接打开设置
  if (typeof route.query.keyword === 'string' && route.query.keyword) {
    keyword.value = route.query.keyword
    statusFilter.value = ''
  }
  refreshAll()
  if (route.query.settings) openSettings()
})
</script>

<template>
  <section class="page-stack">
    <SectionCard
      title="自助退款"
      description="用户在付款后限定时间内、用量不超过上限时申请的全额退款。申请时套餐已停用，先过一段冷静期（用户可以撤销）；之后订单号发到支付商的群，支付商原路退完款在群里点确认，系统会取消订单、扣回返利并发退款凭证。钱打不出去的单（收款码不能用等）支付商可以在群里直接退回并写明理由，用户在时限内可以重新申请。这里也能认领和确认，出于业务原因的拒绝和撤回拒绝只能在这里做。"
    >
      <template #actions>
        <el-space wrap>
          <el-input
            v-model="keyword"
            :prefix-icon="Search"
            clearable
            placeholder="退款单号 / 订单号 / 系统单号 / 接口单号 / 邮箱"
            style="width: 240px"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <el-button :icon="RefreshCw" class="ghost-btn small" plain type="info" @click="refreshAll">刷新</el-button>
          <el-button :icon="Settings2" type="primary" plain @click="openSettings">退款设置</el-button>
        </el-space>
      </template>

      <div v-if="stats" class="refund-stats">
        <div class="refund-stat" :class="{ 'refund-stat--warn': stats.pendingCount > 0 }">
          <span class="refund-stat__label">待处理</span>
          <strong class="refund-stat__value">{{ stats.pendingCount }}</strong>
          <span class="refund-stat__sub">{{ stats.pendingAmountText }}<template v-if="oldestWaitText && stats.pendingCount > 0"> · 最早已等 {{ oldestWaitText }}</template></span>
        </div>
        <div class="refund-stat">
          <span class="refund-stat__label">处理中</span>
          <strong class="refund-stat__value">{{ stats.processingCount }}</strong>
          <span class="refund-stat__sub">{{ stats.processingAmountText }}<template v-if="oldestWaitText && stats.pendingCount === 0 && stats.processingCount > 0"> · 最早已等 {{ oldestWaitText }}</template><template v-if="stats.withdrawingCount > 0"> · 撤回待确认 {{ stats.withdrawingCount }}</template></span>
        </div>
        <div class="refund-stat">
          <span class="refund-stat__label">近 30 天已退</span>
          <strong class="refund-stat__value">{{ stats.refunded30dCount }}</strong>
          <span class="refund-stat__sub">{{ stats.refunded30dAmountText }}（原路 {{ stats.refunded30dCashText }}）</span>
        </div>
        <div class="refund-stat">
          <span class="refund-stat__label">近 30 天申请</span>
          <strong class="refund-stat__value">{{ stats.requested30d }}</strong>
          <span class="refund-stat__sub">今天 {{ stats.todayRequested }} · 拒绝 {{ stats.rejected30dCount }} · 撤销 {{ stats.cancelled30dCount }}</span>
        </div>
      </div>

      <div class="order-filter-bar">
        <el-space wrap :size="6">
          <el-tag
            v-for="opt in statusOptions"
            :key="opt.value"
            :effect="statusFilter === opt.value ? 'dark' : 'plain'"
            class="order-filter-tag"
            @click="statusFilter = opt.value; handleSearch()"
          >{{ opt.label }}</el-tag>
        </el-space>
      </div>

      <el-alert v-if="errorMsg" :title="errorMsg" closable show-icon type="error" style="margin-bottom: 16px" @close="errorMsg = ''" />

      <el-table v-loading="loading" :data="list" stripe style="width: 100%" class="refunds-table" @row-click="openDetail">
        <el-table-column label="退款单" min-width="186">
          <template #default="{ row }">
            <div class="mono refund-no">{{ row.refundNo }}</div>
            <div class="muted small">{{ row.planName }} · {{ row.periodText }} · {{ row.orderTypeText }}</div>
          </template>
        </el-table-column>
        <el-table-column label="用户" min-width="160">
          <template #default="{ row }">
            <span class="x-link refund-user" :title="row.userEmail" @click.stop="openUser(row)">{{ row.userEmail }}</span>
            <div class="muted small">已付 {{ row.userPaidOrders }} 单 · 退过 {{ row.userRefundCount }} 次</div>
          </template>
        </el-table-column>
        <el-table-column label="退款金额" width="140">
          <template #default="{ row }">
            <strong>{{ row.amountTotalText }}</strong>
            <div v-if="row.amountCash > 0" class="muted small">原路 {{ row.amountCashText }}<template v-if="row.paymentName"> · {{ row.paymentName }}</template></div>
            <div v-if="row.amountBalance > 0" class="muted small">余额 {{ row.amountBalanceText }}</div>
          </template>
        </el-table-column>
        <el-table-column label="用量" width="124">
          <template #default="{ row }">
            <div class="refund-usage">{{ row.trafficUsedText }} <span class="muted">/ {{ row.trafficLimitText }}</span></div>
            <el-progress :percentage="row.trafficPercent" :show-text="false" :stroke-width="4" :status="row.trafficPercent >= 80 ? 'warning' : ''" />
          </template>
        </el-table-column>
        <el-table-column label="状态" width="104">
          <template #default="{ row }">
            <el-tag :type="row.statusType" size="small" effect="dark">{{ row.statusText }}</el-tag>
            <div v-if="row.isWithdrawing" class="muted small refund-handler" title="等支付商在群里确认没退过">等支付商确认</div>
            <div v-else-if="row.handlerName" class="muted small refund-handler" :title="row.handlerName">{{ row.handlerName }}</div>
            <div v-else-if="row.canCancel" class="muted small refund-handler" :title="`用户在 ${row.cancelUntil} 前可以撤销，之后才发给支付商`">冷静期至 {{ row.cancelUntilShort.slice(-5) }}</div>
            <div v-else-if="row.status === 'pending'" class="muted small refund-handler">{{ row.goesToGroup ? '已发给支付商' : '余额支付' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="申请时间" width="132">
          <template #default="{ row }">
            <span :title="row.requestedAt">{{ row.requestedShort }}</span>
            <div v-if="row.hoursAfterPaid !== null" class="muted small">付款后 {{ row.hoursAfterPaid.toFixed(1) }} 小时</div>
          </template>
        </el-table-column>
        <el-table-column fixed="right" label="操作" width="206">
          <template #default="{ row }">
            <div style="display: flex; align-items: center; gap: 4px;">
              <el-button link size="small" type="primary" @click.stop="openDetail(row)">详情</el-button>
              <template v-if="row.isOpen">
                <el-button v-if="row.status === 'pending'" link size="small" type="warning" :loading="acting === row.id" @click.stop="handleClaim(row)">认领</el-button>
                <el-button v-if="!row.canCancel" link size="small" type="success" @click.stop="openComplete(row)">已退款</el-button>
                <el-button v-if="!row.isWithdrawing" link size="small" type="danger" @click.stop="openReject(row)">拒绝</el-button>
              </template>
            </div>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty :description="statusFilter === 'open' ? '没有等待处理的退款' : '没有符合条件的退款单'" :image-size="72" />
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
    <el-dialog v-model="detailVisible" width="min(760px, calc(100vw - 32px))" :title="detail ? `退款单 ${detail.refundNo}` : '退款详情'" destroy-on-close>
      <div v-loading="detailLoading" class="refund-detail">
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
            v-if="detail.paymentCheck?.abnormal"
            :title="`网关核验：${detail.paymentCheck.label}。这笔付款有异常，退款前请先到网关后台核对。`"
            type="error"
            show-icon
            :closable="false"
            style="margin-bottom: 10px"
          />

          <el-alert
            v-if="detail.isWithdrawing"
            :title="`${detail.withdraw?.by || '管理员'} 在 ${detail.withdraw?.at || '--'} 发起了撤回：群里的卡片已改成「先别退款」。支付商点「没退，确认撤回」后才算拒绝，这时恢复套餐、通知用户；支付商其实已经退了的会点「已退款」。等待期间用户的套餐一直停着。`"
            type="warning"
            show-icon
            :closable="false"
            style="margin-bottom: 10px"
          />
          <el-alert
            v-else-if="detail.canCancel"
            :title="`冷静期内：用户在 ${detail.cancelUntil} 前可以撤销，这笔申请还没有发给支付商。想提前处理请先认领，认领会立刻关掉用户的撤销。`"
            type="info"
            show-icon
            :closable="false"
            style="margin-bottom: 10px"
          />
          <el-alert
            v-else-if="detail.isOpen && !detail.goesToGroup"
            title="这笔是余额支付，不经过支付商，也不会发到群里。在这里确认后金额退回用户余额。"
            type="info"
            show-icon
            :closable="false"
            style="margin-bottom: 10px"
          />

          <div class="refund-detail__grid">
            <span class="refund-detail__label">状态</span>
            <span class="refund-detail__val">
              <el-tag :type="detail.statusType" size="small" effect="dark">{{ detail.statusText }}</el-tag>
              <span v-if="detail.handlerName" class="muted">处理人 {{ detail.handlerName }}</span>
              <el-tag v-if="detail.inTelegram" size="small" type="info" effect="plain">已发到支付商的群</el-tag>
              <el-tag v-else-if="detail.inGroup && detail.isOpen" size="small" type="info" effect="plain">等机器人发到群里</el-tag>
            </span>

            <span class="refund-detail__label">退款金额</span>
            <span class="refund-detail__val">
              <strong>{{ detail.amountTotalText }}</strong>
              <span v-if="detail.amountCash > 0" class="muted">原路退回 {{ detail.paymentName }} {{ detail.amountCashText }}<template v-if="detail.amountHandling > 0">（含手续费 {{ detail.amountHandlingText }}）</template></span>
              <span v-if="detail.amountBalance > 0" class="muted">退回余额 {{ detail.amountBalanceText }}</span>
            </span>

            <span class="refund-detail__label">订单</span>
            <span class="refund-detail__val">
              <span class="x-link mono" @click="openOrder(detail)">{{ detail.tradeNo }}</span>
              <span class="muted">{{ detail.planName }} · {{ detail.periodText }} · {{ detail.orderTypeText }}</span>
            </span>

            <template v-if="detail.callbackNo">
              <span class="refund-detail__label">系统单号</span>
              <span class="refund-detail__val mono">
                {{ detail.callbackNo }}
                <el-button link size="small" :icon="Copy" @click="handleCopy(detail.callbackNo, '系统单号已复制')">复制</el-button>
              </span>
            </template>

            <template v-if="detail.amountCash > 0">
              <span class="refund-detail__label">接口单号</span>
              <span class="refund-detail__val mono">
                <template v-if="detail.apiTradeNo">
                  {{ detail.apiTradeNo }}
                  <el-button link size="small" :icon="Copy" @click="handleCopy(detail.apiTradeNo, '接口单号已复制')">复制</el-button>
                </template>
                <span v-else class="muted">网关还没给（支付宝 / 微信那边的交易号，申请后自动去查）</span>
              </span>

              <span class="refund-detail__label">收款码</span>
              <span class="refund-detail__val">
                <el-image
                  v-if="detailQr && detailQr.id === detail.id && detailQr.dataUrl"
                  :src="detailQr.dataUrl"
                  :preview-src-list="[detailQr.dataUrl]"
                  fit="contain"
                  preview-teleported
                  class="refund-detail__qr"
                />
                <span v-else-if="detail.hasQr" v-loading="detailQrLoading" class="refund-detail__qr refund-detail__qr--empty" />
                <span v-else-if="detail.qrPurgedAt" class="muted">退款已结束，收款码已于 {{ detail.qrPurgedAt }} 删除</span>
                <span v-else class="muted">用户没有上传（这笔申请早于收款码必填）</span>
                <span v-if="detail.hasQr" class="muted">用户的支付宝 / 微信收款码，进群时随卡片发给支付商，原路退不回就按它转账。点图放大</span>
              </span>
            </template>

            <span class="refund-detail__label">网关核验</span>
            <span class="refund-detail__val">
              <el-tag v-if="detail.paymentCheck" size="small" :type="detail.paymentCheck.abnormal ? 'danger' : 'success'" effect="plain">{{ detail.paymentCheck.label }}</el-tag>
              <span v-else class="muted" style="margin-left: 0">这笔付款还没有核验记录</span>
            </span>

            <span class="refund-detail__label">时间</span>
            <span class="refund-detail__val">
              {{ detail.paidAt }} 付款 · {{ detail.requestedAt }} 申请
              <span v-if="detail.hoursAfterPaid !== null" class="muted">付款后 {{ detail.hoursAfterPaid.toFixed(1) }} 小时，窗口 {{ detail.windowHours }} 小时</span>
            </span>

            <span class="refund-detail__label">付款后用量</span>
            <span class="refund-detail__val">
              {{ detail.trafficUsedText }} / 上限 {{ detail.trafficLimitText }}
              <span class="muted">{{ detail.trafficPercent }}%</span>
            </span>

            <span class="refund-detail__label">申请原因</span>
            <span class="refund-detail__val">
              {{ detail.reasonText || '未填写' }}
              <span v-if="detail.reasonNote" class="muted">{{ detail.reasonNote }}</span>
            </span>

            <span class="refund-detail__label">用户</span>
            <span class="refund-detail__val">
              <span class="x-link" @click="openUser(detail)">{{ detail.userEmail }}</span>
              <el-tag v-if="detail.userBanned" size="small" type="danger" effect="plain">已封禁</el-tag>
              <span class="muted">{{ detail.userRegisteredAt }} 注册 · 已付 {{ detail.userPaidOrders }} 单 {{ detail.userPaidTotalText }} · 退过 {{ detail.userRefundCount }} 次</span>
            </span>

            <template v-if="detail.commissionSummary">
              <span class="refund-detail__label">邀请返利</span>
              <span class="refund-detail__val">{{ detail.commissionSummary }}</span>
            </template>

            <template v-if="detail.gatewayRefundNo">
              <span class="refund-detail__label">退款流水号</span>
              <span class="refund-detail__val mono">{{ detail.gatewayRefundNo }}</span>
            </template>

            <template v-if="detail.resubmitOf">
              <span class="refund-detail__label">重新申请</span>
              <span class="refund-detail__val">上一张 <span class="mono">{{ detail.resubmitOf }}</span> 被退回或因收款码无效被拒绝，这张是用户重新提交的</span>
            </template>

            <template v-if="detail.rejectReason">
              <span class="refund-detail__label">{{ detail.isWithdrawing ? '拒绝理由（待生效）' : detail.bounce ? '退回理由' : '拒绝理由' }}</span>
              <span class="refund-detail__val">{{ detail.rejectReason }}</span>
            </template>

            <template v-if="detail.bounce">
              <span class="refund-detail__label">群里退回</span>
              <span class="refund-detail__val">
                {{ detail.bounce.by || '处理人员' }} 于 {{ detail.bounce.at }} 在群里退回（钱打不出去），套餐已恢复、理由已发给用户。
                <span v-if="detail.applyDeadlineText" class="muted">
                  {{ detail.applyDeadline * 1000 > Date.now()
                    ? `用户在 ${detail.applyDeadlineText} 之前可以重新申请`
                    : `重新申请的时限（${detail.applyDeadlineText}）已过，用户不能再自助退款` }}；退错了可以「撤回拒绝」。
                </span>
              </span>
            </template>

            <template v-if="detail.withdraw && detail.withdraw.outcome">
              <span class="refund-detail__label">撤回结果</span>
              <span class="refund-detail__val">{{ detail.withdraw.outcome === 'refunded'
                ? '支付商在撤回前已经退了，按已退款了结，拒绝理由作废'
                : `${detail.withdraw.confirmedBy || '支付商'} 于 ${detail.withdraw.confirmedAt} 确认没退过，拒绝生效` }}</span>
            </template>

            <template v-if="detail.document">
              <span class="refund-detail__label">退款凭证</span>
              <span class="refund-detail__val">
                <span class="mono">{{ detail.document.docNo }}</span>
                <a v-if="detail.document.downloadUrl" :href="detail.document.downloadUrl" target="_blank" rel="noopener noreferrer" class="refund-detail__link">
                  <el-icon><Download /></el-icon> 下载 PDF
                </a>
                <span class="muted">{{ detail.document.sentAt !== '--' ? `已于 ${detail.document.sentAt} 发给用户` : '尚未投递' }}</span>
              </span>
            </template>
          </div>

          <div v-if="detail.timeline.length" class="refund-timeline">
            <div class="refund-detail__label">处理记录</div>
            <el-timeline>
              <el-timeline-item v-for="(entry, index) in detail.timeline" :key="index" :timestamp="entry.at" placement="top" size="normal">
                <span class="refund-timeline__what">{{ entry.text }}</span>
                <span v-if="entry.note" class="muted">{{ entry.note }}</span>
              </el-timeline-item>
            </el-timeline>
          </div>
        </template>
      </div>
      <template #footer>
        <template v-if="detail && detail.isOpen">
          <el-button v-if="detail.status === 'processing'" :loading="acting === detail.id" @click="handleRelease(detail)">放回待处理</el-button>
          <el-button v-if="!detail.isWithdrawing" type="danger" plain @click="openReject(detail)">拒绝</el-button>
          <el-button v-if="detail.status === 'pending'" type="warning" :plain="!detail.canCancel" :loading="acting === detail.id" @click="handleClaim(detail)">认领</el-button>
          <el-button v-if="!detail.canCancel" type="success" @click="openComplete(detail)">确认已退款</el-button>
        </template>
        <template v-else>
          <el-button v-if="detail && detail.status === 'rejected'" :loading="acting === detail.id" @click="handleReopen(detail)">撤回拒绝</el-button>
          <el-button @click="detailVisible = false">关闭</el-button>
        </template>
      </template>
    </el-dialog>

    <!-- 确认已退款 -->
    <el-dialog v-model="completeVisible" width="min(520px, calc(100vw - 32px))" :title="completeTarget ? `确认已退款 · ${completeTarget.refundNo}` : '确认已退款'">
      <div v-if="completeTarget">
        <el-alert v-if="completeTarget.amountCash > 0" type="info" :closable="false" show-icon style="margin-bottom: 14px">
          <template #title>
            先确认 <strong>{{ completeTarget.amountCashText }}</strong> 已经原路退回（{{ completeTarget.paymentName || '支付渠道' }}）
          </template>
          通常由支付商退完后在群里点确认；你在这里确认，表示这笔钱已经由支付商或你自己退出去了。系统不会替你调用退款接口。确认后会：取消订单 → 扣回邀请返利 →
          <template v-if="completeTarget.amountBalance > 0">把 {{ completeTarget.amountBalanceText }} 退回用户余额 → </template>
          发退款凭证和邮件。这一步不能撤回。
        </el-alert>
        <el-alert v-else type="info" :closable="false" show-icon style="margin-bottom: 14px">
          <template #title>这笔订单全部用余额支付，确认后 <strong>{{ completeTarget.amountBalanceText }}</strong> 自动退回用户余额</template>
          不需要去网关后台操作。确认后会取消订单、扣回邀请返利、发退款凭证和邮件。这一步不能撤回。
        </el-alert>

        <div v-if="completeTarget.callbackNo" class="complete-callback mono">
          {{ completeTarget.callbackNo }}
          <el-button link size="small" :icon="Copy" @click="handleCopy(completeTarget.callbackNo, '系统单号已复制')">复制系统单号</el-button>
        </div>

        <el-form v-if="completeTarget.amountCash > 0" label-position="top">
          <el-form-item label="网关退款流水号（可选，会记在退款单和凭证上）">
            <el-input v-model="completeForm.gatewayRefundNo" placeholder="网关后台退款成功后给的流水号" maxlength="128" clearable />
          </el-form-item>
          <el-checkbox v-model="completeForm.confirmed">
            我确认 {{ completeTarget.amountCashText }} 已经原路退回
          </el-checkbox>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="completeVisible = false">取消</el-button>
        <el-button type="success" :loading="completeSubmitting" @click="submitComplete">确认已退款并通知用户</el-button>
      </template>
    </el-dialog>

    <!-- 拒绝 -->
    <el-dialog v-model="rejectVisible" width="min(520px, calc(100vw - 32px))" :title="rejectTarget ? `拒绝退款 · ${rejectTarget.refundNo}` : '拒绝退款'">
      <div v-if="rejectTarget">
        <el-alert
          v-if="rejectTarget.inGroup"
          type="warning"
          :closable="false"
          show-icon
          style="margin-bottom: 14px"
          title="这笔已经发到支付商的群里，支付商可能已经照卡片退了钱。点了之后先撤回：群里的卡片改成「先别退款」，支付商确认没退过才算拒绝，这时才恢复套餐、按下面的理由通知用户。"
        />
        <el-alert v-else type="warning" :closable="false" show-icon style="margin-bottom: 14px" title="拒绝后用户的套餐立即恢复，理由会原样写进给用户的邮件。" />
        <el-form label-position="top">
          <el-form-item label="拒绝理由">
            <el-radio-group v-model="rejectForm.code" class="reject-codes" @change="pickRejectCode">
              <el-radio v-for="item in rejectCodes" :key="item.code" :value="item.code">
                {{ item.code === 'custom' ? '自己写' : item.label }}
              </el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item v-if="rejectOption && rejectOption.editable" :label="rejectForm.code === 'custom' ? '写给用户的理由' : '写给用户的理由（可以改，比如写明传的是什么图）'">
            <el-input v-model="rejectForm.text" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" maxlength="500" show-word-limit placeholder="用户会在邮件和订单页看到这段话" />
          </el-form-item>
        </el-form>
        <template v-if="rejectOption && rejectOption.resubmit">
          <p v-if="resubmitOpen" class="reject-resubmit">
            用这个理由拒绝后，用户可以在订单页重新申请、重新上传收款码，但仍要在付款后 {{ windowHoursNow }} 小时内<template v-if="rejectTarget.applyDeadlineText">（这一笔截至 {{ rejectTarget.applyDeadlineText }}）</template>，邮件里会写明。
          </p>
          <el-alert
            v-else
            type="warning"
            :closable="false"
            show-icon
            style="margin: 4px 0 8px"
            :title="`这一笔已经过了付款后 ${windowHoursNow} 小时的退款时限（截至 ${rejectTarget.applyDeadlineText}），用这个理由拒绝后用户也不能再申请了。`"
          />
        </template>
        <p v-if="rejectPreview" class="reject-preview">用户将看到：{{ rejectPreview }}</p>
      </div>
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="rejectSubmitting" @click="submitReject">{{ rejectTarget && rejectTarget.inGroup ? '撤回，等支付商确认' : '拒绝并通知用户' }}</el-button>
      </template>
    </el-dialog>

    <!-- 设置 -->
    <el-drawer v-model="settingsVisible" title="退款设置" size="min(560px, 100vw)" destroy-on-close>
      <div v-loading="settingsLoading" class="refund-settings">
        <h4 class="refund-settings__title">规则</h4>
        <el-form label-position="top">
          <el-form-item>
            <div class="refund-settings__switch">
              <div>
                <div class="refund-settings__switch-label">开放自助退款</div>
                <div class="refund-settings__hint">关闭后用户端不再显示申请入口；已经提交的退款单照常处理。</div>
              </div>
              <el-switch v-model="settingsForm.enabled" />
            </div>
          </el-form-item>
          <div class="refund-settings__row">
            <el-form-item label="时间窗（付款后多少小时内可申请）">
              <el-input-number v-model="settingsForm.windowHours" :min="1" :max="720" :step="12" controls-position="right" />
              <span class="refund-settings__unit">小时</span>
            </el-form-item>
            <el-form-item label="每位用户最多退几次">
              <el-input-number v-model="settingsForm.maxPerUser" :min="0" :max="100" controls-position="right" />
              <span class="refund-settings__unit">{{ settingsForm.maxPerUser === 0 ? '不限' : '次' }}</span>
            </el-form-item>
          </div>
          <div class="refund-settings__row">
            <el-form-item label="流量上限：所购流量的百分之几">
              <el-input-number v-model="settingsForm.trafficPercent" :min="0" :max="100" :step="5" controls-position="right" />
              <span class="refund-settings__unit">{{ settingsForm.trafficPercent === 0 ? '不按比例' : '%' }}</span>
            </el-form-item>
            <el-form-item label="流量上限封顶">
              <el-input-number v-model="settingsForm.trafficLimitMb" :min="0" :max="10485760" :step="1024" controls-position="right" />
              <span class="refund-settings__unit">MB {{ trafficLimitText }}</span>
            </el-form-item>
          </div>
          <div class="refund-settings__hint refund-settings__hint--block">付款后已用流量不超过「这张订单买的流量 × 比例」，最多到封顶。{{ trafficExamples }}</div>
          <el-form-item label="多久没处理就在群里催办">
            <el-input-number v-model="settingsForm.remindHours" :min="0" :max="168" controls-position="right" />
            <span class="refund-settings__unit">{{ settingsForm.remindHours === 0 ? '不催' : '小时' }}</span>
          </el-form-item>
          <el-form-item label="冷静期（提交后多少分钟内用户可以撤销）">
            <el-input-number v-model="settingsForm.cancelMinutes" :min="0" :max="1440" :step="5" controls-position="right" />
            <span class="refund-settings__unit">{{ settingsForm.cancelMinutes === 0 ? '不留' : '分钟' }}</span>
            <div class="refund-settings__hint">冷静期内申请只在这里看得到；过后订单号才发到支付商的群，用户也就不能再撤销了，这样不会出现用户撤销了、钱却照退。填 0 表示提交后立刻发到群里，用户不能撤销。</div>
          </el-form-item>
          <el-form-item label="可退的订单类型">
            <el-radio-group v-model="settingsForm.includeRenewal">
              <el-radio :value="false">仅新购</el-radio>
              <el-radio :value="true">新购和续费</el-radio>
            </el-radio-group>
            <div class="refund-settings__hint">指普通套餐。按量充值的首充和续充都可以退，不受这里限制；套餐变更、流量重置、流量加购牵涉折抵和叠加，不支持自助退款。付款方式只限易支付（支付宝、微信），USDT 等其他方式付的单不能自助退款；全部用余额付的照常可以退，退回余额。</div>
          </el-form-item>
          <el-form-item>
            <div class="refund-settings__switch">
              <div>
                <div class="refund-settings__switch-label">支付手续费一并退回</div>
                <div class="refund-settings__hint">关闭后原路退回的金额不含面板收的支付手续费。</div>
              </div>
              <el-switch v-model="settingsForm.feeRefundable" />
            </div>
          </el-form-item>

          <h4 class="refund-settings__title">处理人员与通知群</h4>
          <el-form-item label="处理人员的 Telegram ID（逗号分隔）">
            <el-input v-model="settingsForm.operatorTgIds" placeholder="例如 900001, 900002" clearable />
            <div class="refund-settings__hint">通知群是发给支付商的：卡片上只有订单号、交易号和退款金额，不带套餐、用户、用量这些信息，群里也不能拒绝或查看规则。把支付商客服的 ID 填在这里，他们才能点「我来处理」和「已退款」；面板里绑定了 Telegram 的管理员和客服账号自动有权限。不知道 ID 就让对方在群里对机器人发 /id。</div>
          </el-form-item>
          <div class="refund-settings__row">
            <el-form-item label="通知群 ID">
              <el-input v-model="settingsForm.tgChatId" placeholder="在群里发 /bind 自动填写" clearable />
            </el-form-item>
            <el-form-item label="话题 ID（没开话题填 0）">
              <el-input-number v-model="settingsForm.tgThreadId" :min="0" :controls="false" />
            </el-form-item>
          </div>
        </el-form>

        <h4 class="refund-settings__title">机器人</h4>
        <div class="refund-bot">
          <div class="refund-bot__row">
            <span>接口密钥</span>
            <el-tag :type="botTokenSet ? 'success' : 'info'" size="small" effect="plain">{{ botTokenSet ? '已生成' : '未生成' }}</el-tag>
            <el-button size="small" :loading="tokenGenerating" @click="generateToken">{{ botTokenSet ? '重新生成' : '生成密钥' }}</el-button>
          </div>
          <template v-if="freshToken">
            <el-alert type="success" :closable="false" show-icon title="密钥只显示这一次，请现在复制到机器人的 PANEL_API_KEY。" style="margin: 10px 0 8px" />
            <div class="refund-bot__token mono">
              {{ freshToken }}
              <el-button link size="small" :icon="Copy" @click="handleCopy(freshToken, '密钥已复制')">复制</el-button>
            </div>
          </template>
          <p class="refund-settings__hint">
            机器人的 PANEL_URL 填 <span class="mono">{{ config?.panelUrl || '面板地址' }}</span>（同机部署时换成内网地址更好）。部署步骤见 AirsufeRefundBot 仓库的说明；没生成密钥时机器人接口整组不存在。
          </p>
        </div>
      </div>
      <template #footer>
        <el-button @click="settingsVisible = false">关闭</el-button>
        <el-button type="primary" :loading="settingsSaving" @click="saveSettings">保存设置</el-button>
      </template>
    </el-drawer>
  </section>
</template>

<style scoped>
.refunds-table :deep(.el-table__row) {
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

.refund-handler {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.refund-timeline__what {
  margin-right: 8px;
}

.muted.small {
  margin-left: 0;
  font-size: 11px;
  line-height: 1.5;
}

.refund-no {
  font-weight: 600;
  white-space: nowrap;
}

.refund-user {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.refund-usage {
  font-size: 12px;
  margin-bottom: 4px;
  white-space: nowrap;
}

.refund-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}

.refund-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-fill-color-lighter);
}

.refund-stat--warn {
  border-color: var(--el-color-warning-light-5);
  background: var(--el-color-warning-light-9);
}

.refund-stat__label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.refund-stat__value {
  font-size: 22px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.refund-stat__sub {
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.refund-detail {
  min-height: 160px;
}

.refund-detail__grid {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 10px 14px;
  font-size: 13px;
  align-items: baseline;
}

.refund-detail__label {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.refund-detail__val {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
  word-break: break-word;
}

.refund-detail__qr {
  width: 120px;
  height: 120px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: #fff;
  cursor: zoom-in;
}

.refund-detail__qr--empty {
  display: inline-block;
  cursor: default;
}

.refund-detail__link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--el-color-primary);
  font-size: 12px;
  text-decoration: none;
}

.refund-timeline {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed var(--el-border-color);
}

.refund-timeline :deep(.el-timeline) {
  margin-top: 10px;
  padding-left: 2px;
}

.refund-timeline :deep(.el-timeline-item) {
  padding-bottom: 12px;
}

.complete-callback {
  margin-bottom: 14px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--el-fill-color-light);
}

.reject-codes {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}

.reject-resubmit {
  margin: 4px 0 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-color-primary);
}

.reject-preview {
  margin: 4px 0 0;
  padding: 8px 10px;
  border-left: 3px solid var(--el-color-danger-light-5);
  background: var(--el-fill-color-lighter);
  font-size: 12px;
  color: var(--el-text-color-regular);
}

.refund-settings__title {
  margin: 4px 0 12px;
  font-size: 14px;
}

.refund-settings__title:not(:first-child) {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px dashed var(--el-border-color);
}

.refund-settings__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0 16px;
}

.refund-settings__unit {
  margin-left: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.refund-settings__hint {
  width: 100%;
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

/* 跨两栏的说明（流量上限的比例和封顶共用一段） */
.refund-settings__hint--block {
  margin: -10px 0 18px;
}

.refund-settings__switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
}

.refund-settings__switch-label {
  font-size: 14px;
  line-height: 1.4;
}

.refund-bot {
  padding: 12px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-fill-color-lighter);
}

.refund-bot__row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.refund-bot__row > .el-button {
  margin-left: auto;
}

.refund-bot__token {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--el-bg-color);
  border: 1px dashed var(--el-border-color);
}
</style>
