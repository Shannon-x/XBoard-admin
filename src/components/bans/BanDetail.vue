<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { fetchBanDetail } from '../../services/bans'
import { createSequence } from '../../utils/sequence'
import { toAbuseAlerts } from '../../utils/crossLink'

/**
 * 某个用户的封禁情况：为什么封、谁封的、通知和申诉到哪一步，下面是处理按钮。
 * 封禁与申诉页的抽屉和工单页的申诉工单共用；按钮只抛事件，弹窗由页面的 BanDialogs 负责。
 */
const props = defineProps({
  userId: { type: Number, required: true },
  // 工单页里已经在看对话了，不用再给「打开申诉工单」
  inTicket: { type: Boolean, default: false },
})
const emit = defineEmits(['lift', 'reject', 'edit', 'open-ticket'])

const router = useRouter()
const detail = ref(null)
const loading = ref(false)
const errorMsg = ref('')
const seq = createSequence()

async function load() {
  const my = seq.next()
  loading.value = true
  errorMsg.value = ''
  try {
    const result = await fetchBanDetail(props.userId)
    if (seq.isCurrent(my)) detail.value = result
  } catch (err) {
    if (seq.isCurrent(my)) errorMsg.value = err?.message || '加载封禁详情失败'
  } finally {
    if (seq.isCurrent(my)) loading.value = false
  }
}

watch(function userId() { return props.userId }, function reload() {
  detail.value = null
  load()
}, { immediate: true })

const ban = computed(function ban() { return detail.value?.ban || null })
const pending = computed(function pending() { return ban.value?.appealState === 'pending' })

const appealText = computed(function appealText() {
  const b = ban.value
  if (!b) return ''
  if (b.appealState === 'pending') return `第 ${b.appealCount} 次申诉，${b.appealAt} 提交，${b.appealWaiting ? '等你回复' : '等用户回复'}`
  if (b.appealCount > 0) return `申诉过 ${b.appealCount} 次，最多 ${b.appealMax} 次`
  return b.allowAppeal ? '还没有申诉' : '不接受在线申诉'
})

const operatorText = computed(function operatorText() {
  const b = ban.value
  return b ? [b.sourceText, b.operator].filter(Boolean).join('，') : ''
})

function openAlerts() {
  window.open(router.resolve(toAbuseAlerts(props.userId)).href, '_blank', 'noopener,noreferrer')
}

defineExpose({ reload: load })
</script>

<template>
  <div v-loading="loading" class="ban-detail">
    <el-alert v-if="errorMsg" :title="errorMsg" type="error" show-icon :closable="false">
      <el-button link type="primary" @click="load">重试</el-button>
    </el-alert>

    <template v-if="detail">
      <el-alert
        v-if="!ban"
        :title="detail.history.length ? '账号已经解封' : '账号没有被封禁'"
        type="success"
        show-icon
        :closable="false"
      />
      <template v-else>
        <div class="ban-detail__head">
          <strong>{{ ban.reasonText }}</strong>
          <el-tag v-if="ban.appealState" :type="ban.appealStateType" size="small">申诉{{ ban.appealStateText }}</el-tag>
          <span class="muted">{{ ban.bannedAt }} · {{ operatorText }}</span>
        </div>
        <div class="ban-detail__grid">
          <span class="ban-detail__label">给用户的说明</span>
          <span class="ban-detail__val">
            <template v-if="ban.reason">{{ ban.reason }}</template>
            <span v-else class="muted">没有单独写，用户看到的是内置说明</span>
          </span>
          <template v-if="ban.note">
            <span class="ban-detail__label">内部备注</span>
            <span class="ban-detail__val">{{ ban.note }}</span>
          </template>
          <span class="ban-detail__label">通知邮件</span>
          <span class="ban-detail__val" :class="{ muted: !ban.notifiedAt }">{{ ban.notifiedAt ? `${ban.notifiedAt} 已发` : '没有发过' }}</span>
          <span class="ban-detail__label">申诉</span>
          <span class="ban-detail__val">{{ appealText }}</span>
          <template v-if="ban.restorablePlan">
            <span class="ban-detail__label">收回的套餐</span>
            <span class="ban-detail__val">{{ ban.restorablePlan.name }}，到期 {{ ban.restorablePlan.expiredAt }}，解封时可以恢复</span>
          </template>
          <template v-if="ban.deleteAt">
            <span class="ban-detail__label">自动删除</span>
            <span class="ban-detail__val">{{ ban.deleteAt }}，申诉没处理完不会删</span>
          </template>
        </div>

        <div class="ban-detail__actions">
          <el-button type="success" size="small" @click="emit('lift', ban)">{{ pending ? '通过并解封' : '解封' }}</el-button>
          <el-button v-if="pending" type="danger" size="small" plain @click="emit('reject', ban)">驳回申诉</el-button>
          <el-button size="small" plain @click="emit('edit', ban)">{{ ban.notifiedAt ? '修改原因' : '改原因、补发通知' }}</el-button>
          <el-button v-if="!inTicket && ban.appealTicketId" size="small" plain @click="emit('open-ticket', ban)">
            {{ pending ? '去工单里回复' : '看申诉对话' }}
          </el-button>
        </div>
      </template>

      <div v-if="detail.abuseAlerts.length" class="ban-detail__section">
        <div class="ban-detail__section-head">
          <span class="ban-detail__label">近期滥用预警</span>
          <el-button link size="small" type="primary" @click="openAlerts">全部预警</el-button>
        </div>
        <div v-for="alert in detail.abuseAlerts" :key="alert.id" class="ban-detail__line">
          <span>{{ alert.ruleText }}</span>
          <span class="muted">{{ alert.summary }}</span>
          <span class="muted ban-detail__time">{{ alert.lastAt }}</span>
        </div>
      </div>

      <div v-if="detail.history.length" class="ban-detail__section">
        <div class="ban-detail__section-head"><span class="ban-detail__label">以前的封禁</span></div>
        <div v-for="row in detail.history" :key="row.id" class="ban-detail__line">
          <span>{{ row.reasonText }}</span>
          <span class="muted">{{ row.bannedAt }} 封，{{ row.liftedAt }} 解封{{ row.liftedBy ? `（${row.liftedBy}）` : '' }}</span>
          <span v-if="row.note || row.liftMessage" class="muted ban-detail__more">{{ [row.note, row.liftMessage && `留言：${row.liftMessage}`].filter(Boolean).join('；') }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.ban-detail {
  min-height: 56px;
  font-size: 13px;
  line-height: 1.6;
}

.muted {
  color: var(--el-text-color-secondary);
}

.ban-detail__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}

.ban-detail__head strong {
  font-size: 15px;
}

.ban-detail__grid {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  gap: 6px 12px;
  margin-top: 10px;
}

.ban-detail__label {
  font-size: 12px;
  line-height: 20.8px;
  color: var(--el-text-color-secondary);
}

.ban-detail__val {
  white-space: pre-wrap;
  word-break: break-word;
}

.ban-detail__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.ban-detail__actions :deep(.el-button + .el-button) {
  margin-left: 0;
}

.ban-detail__section {
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.ban-detail__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 24px;
}

.ban-detail__line {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  padding: 3px 0;
}

.ban-detail__time {
  margin-left: auto;
}

.ban-detail__more {
  flex-basis: 100%;
}
</style>
