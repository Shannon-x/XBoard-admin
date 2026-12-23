<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { RefreshCw, Search, Settings2 } from 'lucide-vue-next'
import BanDetail from '../components/bans/BanDetail.vue'
import BanDialogs from '../components/bans/BanDialogs.vue'
import SectionCard from '../components/common/SectionCard.vue'
import {
  createEmptyBanOverview,
  createEmptyBansPagination,
  fetchBanOverview,
  fetchBans,
  saveBanSettings,
} from '../services/bans'
import { toUser } from '../utils/crossLink'
import { createPageSizePreference } from '../utils/pageSizePreference'
import { createSequence } from '../utils/sequence'

const route = useRoute()
const router = useRouter()

const list = ref([])
const pageSizePreference = createPageSizePreference('bans', 15, [15, 30, 50, 100])
const pagination = ref({ ...createEmptyBansPagination(), pageSize: pageSizePreference.initialSize })
const loading = ref(false)
const errorMsg = ref('')
const statusFilter = ref('active')
const reasonFilter = ref('')
const keyword = ref('')
const overview = ref(createEmptyBanOverview())

const statusOptions = [
  { label: '封禁中', value: 'active' },
  { label: '申诉处理中', value: 'appealing' },
  { label: '已解封', value: 'lifted' },
  { label: '全部', value: 'all' },
]

function statusLabel(opt) {
  const count = { active: overview.value.active, appealing: overview.value.appealing }[opt.value]
  return count ? `${opt.label} ${count}` : opt.label
}

const listSeq = createSequence()

async function loadList() {
  const my = listSeq.next()
  loading.value = true
  errorMsg.value = ''
  try {
    const result = await fetchBans({
      page: pagination.value.page,
      pageSize: pagination.value.pageSize,
      status: statusFilter.value,
      reasonCode: reasonFilter.value,
      keyword: keyword.value.trim(),
    })
    if (!listSeq.isCurrent(my)) return
    list.value = result.list
    pagination.value = result.pagination
  } catch (err) {
    if (!listSeq.isCurrent(my)) return
    errorMsg.value = err?.message || '加载封禁记录失败'
  } finally {
    if (listSeq.isCurrent(my)) loading.value = false
  }
}

async function loadOverview() {
  try {
    overview.value = await fetchBanOverview()
  } catch (err) {
    console.warn('[BansPage] 加载概况失败', err)
  }
}

function refreshAll() {
  loadList()
  loadOverview()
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

// ===== 详情抽屉 =====
const detailVisible = ref(false)
const detailUser = ref({ id: 0, email: '' })
const detailRef = ref(null)
const banDialogs = ref(null)

function openDetail(row) {
  if (row.userGone) {
    ElMessage.info('这个用户已经删除，只剩下封禁记录')
    return
  }
  detailUser.value = { id: row.userId, email: row.email }
  detailVisible.value = true
}

function openInNewTab(location) {
  if (location) window.open(router.resolve(location).href, '_blank', 'noopener,noreferrer')
}

function openTicket(ban) {
  openInNewTab({ name: 'tickets', query: { ticket_id: String(ban.appealTicketId) } })
}

function handleChanged() {
  refreshAll()
  detailRef.value?.reload()
}

// ===== 设置 =====
const settingsVisible = ref(false)
const settingsSaving = ref(false)
const settingsForm = reactive({ notify: true, appeal: true, appealMax: 2 })

async function openSettings() {
  await loadOverview()
  Object.assign(settingsForm, overview.value.settings)
  settingsVisible.value = true
}

async function saveSettings() {
  if (settingsSaving.value) return
  settingsSaving.value = true
  try {
    Object.assign(settingsForm, await saveBanSettings(settingsForm))
    ElMessage.success('设置已保存')
    settingsVisible.value = false
    loadOverview()
  } catch (err) {
    ElMessage.error(err?.message || '保存失败')
  } finally {
    settingsSaving.value = false
  }
}

onMounted(function onMounted() {
  // 从用户管理跳过来：?user_id= 直接打开这个用户的详情；?status= 落到对应筛选
  const status = String(route.query.status || '')
  if (statusOptions.some(function known(opt) { return opt.value === status })) statusFilter.value = status
  const userId = Number(route.query.user_id || 0)
  if (userId > 0) {
    detailUser.value = { id: userId, email: String(route.query.user_email || '') }
    detailVisible.value = true
  }
  refreshAll()
})
</script>

<template>
  <section class="page-stack">
    <SectionCard
      title="封禁与申诉"
      description="每次封禁的原因、通知和申诉都记在这里。被封的用户登录后只能看封禁说明、提交申诉和在申诉工单里沟通。封禁新用户在「用户管理」或工单里操作。"
    >
      <template #actions>
        <el-space wrap>
          <el-input
            v-model="keyword"
            :prefix-icon="Search"
            clearable
            placeholder="邮箱 / 用户 ID"
            style="width: 220px"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <el-button :icon="RefreshCw" class="ghost-btn small" plain type="info" @click="refreshAll">刷新</el-button>
          <el-button :icon="Settings2" type="primary" plain @click="openSettings">设置</el-button>
        </el-space>
      </template>

      <div class="order-filter-bar">
        <el-space wrap :size="6">
          <el-tag
            v-for="opt in statusOptions"
            :key="opt.value"
            :effect="statusFilter === opt.value ? 'dark' : 'plain'"
            class="order-filter-tag"
            @click="pickStatus(opt.value)"
          >{{ statusLabel(opt) }}</el-tag>
          <el-select v-model="reasonFilter" clearable placeholder="全部原因" size="small" style="width: 140px" @change="handleSearch">
            <el-option v-for="item in overview.reasons" :key="item.code" :label="item.label" :value="item.code" />
          </el-select>
          <span v-if="overview.waitingReply" class="bans-waiting">{{ overview.waitingReply }} 个申诉等你回复</span>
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

      <el-table v-loading="loading" :data="list" stripe style="width: 100%" class="bans-table" @row-click="openDetail">
        <el-table-column label="用户" min-width="200">
          <template #default="{ row }">
            <span v-if="row.email" :title="row.email">{{ row.email }}</span>
            <span v-else class="muted">用户已删除</span>
            <div class="muted small">ID {{ row.userId }}</div>
          </template>
        </el-table-column>
        <el-table-column label="原因" min-width="240">
          <template #default="{ row }">
            <span>{{ row.reasonText }}</span>
            <div v-if="row.reason || row.note" class="muted small bans-clip" :title="row.reason || row.note">{{ row.reason || `备注：${row.note}` }}</div>
          </template>
        </el-table-column>
        <el-table-column label="封禁" width="170">
          <template #default="{ row }">
            <span>{{ row.bannedAt }}</span>
            <div class="muted small bans-clip" :title="row.operator">{{ row.operator || row.sourceText }}</div>
          </template>
        </el-table-column>
        <el-table-column label="通知" width="96">
          <template #default="{ row }">
            <span v-if="row.notifiedAt" :title="row.notifiedAt">已发邮件</span>
            <span v-else class="muted">没发</span>
          </template>
        </el-table-column>
        <el-table-column label="申诉" width="132">
          <template #default="{ row }">
            <template v-if="row.appealState">
              <el-tag :type="row.appealStateType" size="small" :effect="row.appealWaiting ? 'dark' : 'light'">{{ row.appealStateText }}</el-tag>
              <div v-if="row.appealState === 'pending'" class="muted small">{{ row.appealWaiting ? '等你回复' : '等用户回复' }}</div>
            </template>
            <span v-else class="muted">{{ row.allowAppeal ? '没有' : '不接受' }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="statusFilter === 'lifted' || statusFilter === 'all'" label="解封" width="170">
          <template #default="{ row }">
            <template v-if="row.liftedAt">
              <span>{{ row.liftedAt }}</span>
              <div class="muted small bans-clip" :title="row.liftedBy">{{ row.liftedBy || '--' }}</div>
            </template>
            <span v-else class="muted">封禁中</span>
          </template>
        </el-table-column>
        <el-table-column fixed="right" label="操作" width="130">
          <template #default="{ row }">
            <el-button link size="small" type="primary" @click.stop="openDetail(row)">详情</el-button>
            <el-button v-if="row.appealState === 'pending'" link size="small" type="warning" @click.stop="openTicket(row)">去回复</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty :description="keyword ? '没有找到这个用户的封禁记录' : '没有符合条件的封禁记录'" :image-size="72" />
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

    <el-drawer v-model="detailVisible" size="min(560px, 100vw)" destroy-on-close>
      <template #header>
        <span class="bans-drawer__title">
          {{ detailUser.email || `用户 ${detailUser.id}` }}
          <el-button link type="primary" size="small" @click="openInNewTab(toUser(detailUser.id, detailUser.email))">用户管理</el-button>
        </span>
      </template>
      <BanDetail
        v-if="detailUser.id"
        ref="detailRef"
        :user-id="detailUser.id"
        @lift="banDialogs.openLift({ id: detailUser.id, email: detailUser.email })"
        @reject="banDialogs.openReject($event)"
        @edit="banDialogs.openEdit($event)"
        @open-ticket="openTicket"
      />
    </el-drawer>

    <BanDialogs ref="banDialogs" @changed="handleChanged" />

    <el-drawer v-model="settingsVisible" title="封禁与申诉设置" size="min(480px, 100vw)" destroy-on-close>
      <div class="bans-setting">
        <div>
          <div>默认发邮件通知</div>
          <div class="bans-hint">封禁、解封时「发邮件通知用户」默认打开还是关上，每次操作都能单独改。</div>
        </div>
        <el-switch v-model="settingsForm.notify" />
      </div>
      <div class="bans-setting">
        <div>
          <div>开放在线申诉</div>
          <div class="bans-hint">关掉后被封的用户登录不了，也看不到封禁原因，和以前一样。</div>
        </div>
        <el-switch v-model="settingsForm.appeal" />
      </div>
      <div class="bans-setting">
        <div>
          <div>每次封禁最多申诉几次</div>
          <div class="bans-hint">驳回后用户可以再申诉，到这个次数为止。</div>
        </div>
        <el-input-number v-model="settingsForm.appealMax" :min="1" :max="20" :step="1" step-strictly :disabled="!settingsForm.appeal" />
      </div>
      <template #footer>
        <el-button @click="settingsVisible = false">取消</el-button>
        <el-button type="primary" :loading="settingsSaving" @click="saveSettings">保存</el-button>
      </template>
    </el-drawer>
  </section>
</template>

<style scoped>
.muted {
  color: var(--el-text-color-secondary);
}

.small {
  font-size: 12px;
}

.bans-table :deep(.el-table__row) {
  cursor: pointer;
}

.bans-clip {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bans-waiting {
  font-size: 13px;
  color: var(--el-color-warning);
}

.bans-drawer__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  font-size: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  word-break: break-all;
}

.bans-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 22px;
  font-size: 14px;
  line-height: 1.5;
}

.bans-hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}
</style>
