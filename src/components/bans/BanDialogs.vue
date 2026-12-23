<script setup>
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  banUsers,
  createEmptyBanOverview,
  fetchBanDetail,
  fetchBanOverview,
  liftBan,
  rejectBanAppeal,
} from '../../services/bans'

/**
 * 封禁相关的三个弹窗，用户管理、工单、封禁与申诉页共用。
 * 用法：<BanDialogs ref="banDialogs" @changed="reload" />，
 * 再调 banDialogs.openBan(user) / openEdit(ban) / openLift(user) / openReject(ban)。
 */
const emit = defineEmits(['changed'])

const overview = ref(createEmptyBanOverview())

async function loadOverview() {
  try {
    overview.value = await fetchBanOverview()
    return true
  } catch (err) {
    ElMessage.error(err?.message || '加载封禁原因失败')
    return false
  }
}

function describeCounts({ banned, updated, skipped }) {
  const parts = []
  if (banned) parts.push(`已封禁 ${banned} 个用户`)
  if (updated) parts.push(`已更新 ${updated} 条封禁`)
  if (skipped) parts.push(`跳过 ${skipped} 个`)
  return parts.join('，') || '没有变化'
}

// ===== 封禁 / 修改原因 =====
const banVisible = ref(false)
const banLoading = ref(false)
const banSaving = ref(false)
const banTarget = ref({ userId: 0, email: '', editing: false, notified: false })
const banForm = reactive({ reasonCode: '', reason: '', note: '', notify: true, allowAppeal: true })

const selectedReason = computed(function selectedReason() {
  return overview.value.reasons.find(function byCode(item) { return item.code === banForm.reasonCode }) || null
})

// 不写说明时用户看到的是内置说明；「其他原因」没有内置说明，得自己写
const reasonPlaceholder = computed(function reasonPlaceholder() {
  if (!selectedReason.value) return '先选原因'
  return selectedReason.value.text
    ? `不填就用内置说明：${selectedReason.value.text}`
    : '「其他原因」没有内置说明，建议写清楚'
})

async function openBan(user) {
  banTarget.value = { userId: Number(user.id), email: user.email || `用户 ${user.id}`, editing: false, notified: false }
  Object.assign(banForm, { reasonCode: '', reason: '', note: '', notify: true, allowAppeal: true })
  banVisible.value = true
  banLoading.value = true
  if (await loadOverview()) banForm.notify = overview.value.settings.notify
  else banVisible.value = false
  banLoading.value = false
}

async function openEdit(ban) {
  banTarget.value = {
    userId: ban.userId,
    email: ban.email || `用户 ${ban.userId}`,
    editing: true,
    notified: Boolean(ban.notifiedAt),
  }
  Object.assign(banForm, {
    reasonCode: ban.reasonCode,
    reason: ban.reason,
    note: ban.note,
    // 改原因默认不再发一封；之前没通知过的默认补发
    notify: !ban.notifiedAt,
    allowAppeal: ban.allowAppeal,
  })
  banVisible.value = true
  banLoading.value = true
  if (!(await loadOverview())) banVisible.value = false
  banLoading.value = false
}

async function submitBan() {
  if (banSaving.value) return
  if (!banForm.reasonCode) {
    ElMessage.warning('请选择封禁原因')
    return
  }
  banSaving.value = true
  try {
    const result = await banUsers({
      userIds: [banTarget.value.userId],
      reasonCode: banForm.reasonCode,
      reason: banForm.reason.trim(),
      note: banForm.note.trim(),
      notify: banForm.notify,
      allowAppeal: banForm.allowAppeal,
      updateExisting: banTarget.value.editing,
    })
    if (result.banned || result.updated) {
      ElMessage.success(describeCounts(result))
    } else {
      ElMessage.warning('没有封禁：这个用户已经封着，或者是你自己的账号')
    }
    banVisible.value = false
    emit('changed', banTarget.value.userId)
  } catch (err) {
    ElMessage.error(err?.message || '封禁失败')
  } finally {
    banSaving.value = false
  }
}

// ===== 解封 / 通过申诉 =====
const liftVisible = ref(false)
const liftLoading = ref(false)
const liftSaving = ref(false)
const liftTarget = ref({ userId: 0, email: '' })
const liftBanRow = ref(null)
const liftForm = reactive({ message: '', notify: true, restorePlan: false })

const liftHasAppeal = computed(function liftHasAppeal() {
  return liftBanRow.value?.appealState === 'pending'
})

async function openLift(user) {
  liftTarget.value = { userId: Number(user.id), email: user.email || `用户 ${user.id}` }
  Object.assign(liftForm, { message: '', notify: true, restorePlan: false })
  liftBanRow.value = null
  liftVisible.value = true
  liftLoading.value = true
  try {
    const [detail] = await Promise.all([fetchBanDetail(liftTarget.value.userId), loadOverview()])
    liftBanRow.value = detail.ban
    liftForm.notify = overview.value.settings.notify
    liftForm.restorePlan = Boolean(detail.ban?.restorablePlan)
  } catch (err) {
    ElMessage.error(err?.message || '加载封禁详情失败')
    liftVisible.value = false
  } finally {
    liftLoading.value = false
  }
}

async function submitLift() {
  if (liftSaving.value) return
  liftSaving.value = true
  try {
    await liftBan({
      userId: liftTarget.value.userId,
      message: liftForm.message.trim(),
      notify: liftForm.notify,
      restorePlan: liftForm.restorePlan && Boolean(liftBanRow.value?.restorablePlan),
    })
    ElMessage.success(liftHasAppeal.value ? '申诉已通过，账号已解封' : '已解封')
    liftVisible.value = false
    emit('changed', liftTarget.value.userId)
  } catch (err) {
    ElMessage.error(err?.message || '解封失败')
  } finally {
    liftSaving.value = false
  }
}

// ===== 驳回申诉 =====
const rejectVisible = ref(false)
const rejectSaving = ref(false)
const rejectTarget = ref(null)
const rejectForm = reactive({ message: '', final: false, notify: true })

const rejectLeft = computed(function rejectLeft() {
  const ban = rejectTarget.value
  return ban ? Math.max(0, (ban.appealMax || overview.value.settings.appealMax) - ban.appealCount) : 0
})

function openReject(ban) {
  rejectTarget.value = ban
  Object.assign(rejectForm, { message: '', final: false, notify: true })
  rejectVisible.value = true
  loadOverview()
}

async function submitReject() {
  if (rejectSaving.value) return
  if (!rejectForm.message.trim()) {
    ElMessage.warning('请写明为什么维持封禁，用户会看到')
    return
  }
  rejectSaving.value = true
  try {
    await rejectBanAppeal({
      banId: rejectTarget.value.id,
      message: rejectForm.message.trim(),
      final: rejectForm.final,
      notify: rejectForm.notify,
    })
    ElMessage.success('已驳回，申诉工单已关闭')
    rejectVisible.value = false
    emit('changed', rejectTarget.value.userId)
  } catch (err) {
    ElMessage.error(err?.message || '驳回失败')
  } finally {
    rejectSaving.value = false
  }
}

defineExpose({ openBan, openEdit, openLift, openReject })
</script>

<template>
  <!-- 封禁 / 修改原因 -->
  <el-dialog
    v-model="banVisible"
    :title="banTarget.editing ? '修改封禁' : '封禁用户'"
    width="min(520px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
  >
    <el-form v-loading="banLoading" label-position="top" @submit.prevent>
      <p class="ban-dialog__who">
        {{ banTarget.email }}
        <span v-if="!banTarget.editing">封禁后订阅立即失效，已登录的设备全部退出。</span>
      </p>
      <el-form-item label="原因" required>
        <el-select v-model="banForm.reasonCode" placeholder="选择原因" style="width: 100%">
          <el-option v-for="item in overview.reasons" :key="item.code" :label="item.label" :value="item.code" />
        </el-select>
      </el-form-item>
      <el-form-item label="给用户看的说明">
        <el-input
          v-model="banForm.reason"
          type="textarea"
          :autosize="{ minRows: 3, maxRows: 8 }"
          maxlength="1000"
          :placeholder="reasonPlaceholder"
        />
        <div class="ban-dialog__hint">会出现在通知邮件和用户的封禁说明页。</div>
      </el-form-item>
      <el-form-item label="内部备注">
        <el-input v-model="banForm.note" maxlength="1000" placeholder="只有后台能看到，比如依据、关联账号" />
      </el-form-item>
      <div class="ban-dialog__switch">
        <div>{{ banTarget.editing && banTarget.notified ? '再发一封通知邮件' : '发邮件通知用户' }}</div>
        <el-switch v-model="banForm.notify" />
      </div>
      <div class="ban-dialog__switch">
        <div>
          <div>允许用户在线申诉</div>
          <div class="ban-dialog__hint">
            {{ overview.settings.appeal ? '用户登录后只能看封禁说明、提交申诉和在申诉工单里沟通。' : '「封禁与申诉」的设置里关掉了在线申诉，被封的用户现在登录不了。' }}
          </div>
        </div>
        <el-switch v-model="banForm.allowAppeal" />
      </div>
    </el-form>
    <template #footer>
      <el-button @click="banVisible = false">取消</el-button>
      <el-button :type="banTarget.editing ? 'primary' : 'danger'" :loading="banSaving" :disabled="banLoading" @click="submitBan">
        {{ banTarget.editing ? '保存' : '封禁' }}
      </el-button>
    </template>
  </el-dialog>

  <!-- 解封 / 通过申诉 -->
  <el-dialog
    v-model="liftVisible"
    :title="liftHasAppeal ? '通过申诉并解封' : '解除封禁'"
    width="min(520px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
  >
    <el-form v-loading="liftLoading" label-position="top" @submit.prevent>
      <p class="ban-dialog__who">
        {{ liftTarget.email }}
        <span v-if="liftBanRow">{{ liftBanRow.bannedAt }} 因「{{ liftBanRow.reasonText }}」封禁</span>
      </p>
      <el-form-item label="给用户的留言">
        <el-input
          v-model="liftForm.message"
          type="textarea"
          :autosize="{ minRows: 3, maxRows: 8 }"
          maxlength="1000"
          placeholder="可以不填"
        />
        <div class="ban-dialog__hint">{{ liftHasAppeal ? '会作为回复写进申诉工单，工单随后关闭。' : '会出现在解封邮件里。' }}</div>
      </el-form-item>
      <div v-if="liftBanRow?.restorablePlan" class="ban-dialog__switch">
        <div>
          <div>恢复封禁前的套餐</div>
          <div class="ban-dialog__hint">
            付款异常自动封禁时收回了「{{ liftBanRow.restorablePlan.name }}」，流量 {{ liftBanRow.restorablePlan.transferText }}，到期 {{ liftBanRow.restorablePlan.expiredAt }}。
          </div>
        </div>
        <el-switch v-model="liftForm.restorePlan" />
      </div>
      <div class="ban-dialog__switch">
        <div>发邮件通知用户</div>
        <el-switch v-model="liftForm.notify" />
      </div>
    </el-form>
    <template #footer>
      <el-button @click="liftVisible = false">取消</el-button>
      <el-button type="success" :loading="liftSaving" :disabled="liftLoading" @click="submitLift">
        {{ liftHasAppeal ? '通过并解封' : '解封' }}
      </el-button>
    </template>
  </el-dialog>

  <!-- 驳回申诉 -->
  <el-dialog
    v-model="rejectVisible"
    title="驳回申诉"
    width="min(520px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
  >
    <el-form label-position="top" @submit.prevent>
      <p class="ban-dialog__who">{{ rejectTarget?.email }}</p>
      <el-form-item label="维持封禁的理由" required>
        <el-input
          v-model="rejectForm.message"
          type="textarea"
          :autosize="{ minRows: 4, maxRows: 10 }"
          maxlength="1000"
          placeholder="用户会看到，建议写清依据"
        />
        <div class="ban-dialog__hint">会作为回复写进申诉工单，工单随后关闭。</div>
      </el-form-item>
      <div class="ban-dialog__switch">
        <div>
          <div>这次封禁不再接受申诉</div>
          <div class="ban-dialog__hint">
            {{ rejectLeft > 0 ? `不打开的话，用户还能再申诉 ${rejectLeft} 次。` : '申诉次数已经用完，打不打开都不能再申诉。' }}
          </div>
        </div>
        <el-switch v-model="rejectForm.final" />
      </div>
      <div class="ban-dialog__switch">
        <div>发邮件通知用户</div>
        <el-switch v-model="rejectForm.notify" />
      </div>
    </el-form>
    <template #footer>
      <el-button @click="rejectVisible = false">取消</el-button>
      <el-button type="danger" :loading="rejectSaving" @click="submitReject">驳回</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.ban-dialog__who {
  margin: 0 0 16px;
  font-size: 14px;
  font-weight: 600;
  word-break: break-all;
}

.ban-dialog__who span {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.ban-dialog__hint {
  width: 100%;
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.ban-dialog__switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
  font-size: 14px;
  line-height: 1.5;
}
</style>
