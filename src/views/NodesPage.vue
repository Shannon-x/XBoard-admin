<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import {
    Activity,
    Copy,
    MoreHorizontal,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    Server,
    Trash2,
} from "lucide-vue-next";

import { useAdminStore } from "../stores/admin";
import NodeConfigDialog from "../components/nodes/NodeConfigDialog.vue";
import SortDialog from "../components/common/SortDialog.vue";
import CopyButton from "../components/common/CopyButton.vue";
import { NODE_PRESSURE_WARN, sortManagedNodes } from "../services/nodes";
import { toNodeGroup } from "../utils/crossLink";
import { formatBytes } from "../utils/format";
import { createPageSizePreference } from '../utils/pageSizePreference'

const adminStore = useAdminStore();
const route = useRoute();
const router = useRouter();
const { t } = useI18n();

// 节点「分组」标签 → 跳转权限组页并定位该组（无 id 的兜底标签不可点）
function goNodeGroup(groupId) {
    const loc = toNodeGroup(groupId);
    if (loc) router.push(loc);
}

function createFallbackNodeModel(node, index) {
    return {
        id: `NODE-${1000 + index}`,
        name: node.name,
        type: node.type,
        rate: node.rate,
        show: true,
        showUpdating: false,
        status: node.status === "正常" ? t("nodes.statusOnline") : node.status,
        load:
            node.status === "高负载"
                ? 86
                : node.status === "维护中"
                  ? 0
                  : 42 + index * 11,
        onlineUsers: node.status === "维护中" ? 0 : 132 + index * 37,
        lastCheck:
            index === 0
                ? t("time.justNow")
                : index === 1
                  ? t("time.minutesAgo", { count: 2 })
                  : t("time.minutesAgo", { count: 9 }),
        priority: index + 1,
        groupIds: [],
        groupNames: [],
        tags:
            index === 0
                ? [t("nodes.tags.primary"), t("nodes.tags.lowLatency")]
                : index === 1
                  ? [t("nodes.tags.backup")]
                  : [t("nodes.tags.maintenance")],
        remark: "",
        lastPushAt: "--",
        cacheKey: "--",
    };
}

function cloneManagedNode(node) {
    return {
        ...node,
        show: Boolean(node?.show),
        showUpdating: false,
        groupIds: Array.isArray(node.groupIds) ? [...node.groupIds] : [],
        groupNames: Array.isArray(node.groupNames) ? [...node.groupNames] : [],
        tags: Array.isArray(node.rawTags)
            ? [...node.rawTags]
            : Array.isArray(node.tags)
              ? [...node.tags]
              : [],
        children: Array.isArray(node.children)
            ? node.children.map(function mapChild(child) {
                  return {
                      id: String(child?.id || "").trim(),
                      name: String(child?.name || child?.id || "").trim(),
                  };
              })
            : [],
    };
}

function buildNodeListFromStore() {
    if (adminStore.managedNodes.length > 0) {
        return adminStore.managedNodes.map(function mapManagedNode(node) {
            return cloneManagedNode(node);
        });
    }

    return adminStore.nodes.map(function mapFallbackNode(node, index) {
        return createFallbackNodeModel(node, index);
    });
}

const nodeList = ref(buildNodeListFromStore());
const nodeDialogVisible = ref(false);
const nodeDialogMode = ref("create");
const nodeDialogProtocol = ref("shadowsocks");
const activeNode = ref(null);
const sortDialogVisible = ref(false);

// 筛选状态只有这一个来源。之前 keyword/protocol 从 adminStore.managedNodesFilters
// 初始化、又有两个 watch 从 store 往回同步，而 store 里那份状态也只有本页在写 ——
// 同一个状态两个写入方，谁生效取决于代码位置。现在 store 只负责节点数据本身。
const filters = reactive({
    keyword: "",
    protocol: "all",
    status: "all",
    group: "all",
    nodeId: "",
    abnormalOnly: false,
});

// 权限组明细中的链接按 ID 精确定位；浏览器前进/后退时同步。
watch(
    () => [route.query.group_id, route.query.node_id],
    ([groupId, nodeId]) => {
        filters.group = typeof groupId === "string" && /^\d+$/.test(groupId) ? groupId : "all";
        filters.nodeId = typeof nodeId === "string" && /^\d+$/.test(nodeId) ? nodeId : "";
    },
    { immediate: true },
);

const statusOptions = ["all", "1", "2", "0"];
const statusLabelMap = new Map([
    [t("nodes.statusOnline"), "1"],
    [t("nodes.statusAbnormal"), "2"],
    [t("nodes.statusOffline"), "0"],
]);

function normalizeStatusFromQuery(status) {
    if (!status) {
        return "all";
    }

    const normalized = Array.isArray(status) ? status[0] : status;
    const mapped = statusLabelMap.get(normalized);

    if (statusOptions.includes(normalized)) {
        return normalized;
    }

    return statusOptions.includes(mapped) ? mapped : "all";
}

function resolveStatusLabel(status) {
    if (status === "1") {
        return t("nodes.statusOnline");
    }

    if (status === "2") {
        return t("nodes.statusAbnormal");
    }

    if (status === "0") {
        return t("nodes.statusOffline");
    }

    return status;
}

function syncStatusToRoute(status) {
    const nextStatus = status && status !== "all" ? status : "";
    const nextQuery = { ...route.query };

    if (nextStatus) {
        nextQuery.status = nextStatus;
    } else {
        delete nextQuery.status;
    }

    if (
        (nextQuery.status || "") === (route.query.status || "") &&
        Object.keys(nextQuery).length === Object.keys(route.query).length
    ) {
        return;
    }

    router.replace({ query: nextQuery });
}

// 后端 server/manage/getNodes 忽略 word/type/status，所以筛选只能在前端做
// （见 filteredNodes）。既然如此，分页也必须一并放到前端：之前表格渲染的是
// 客户端过滤后的结果，分页器的总数/页码却来自服务端 —— 关键字只能在「当前
// 这一页」里匹配（要找的节点在第 3 页就永远搜不到），而分页器显示的总数
// 又和表格实际行数不符。现在一次拉回全量，过滤 + 分页统一在前端完成。
const NODE_FETCH_LIMIT = 1000;

const clientPage = ref(1);
const pageSizePreference = createPageSizePreference('nodes', 10, [10, 20, 50, 100, 500])
const clientPageSize = ref(pageSizePreference.initialSize);

function reloadNodes({ silent = false } = {}) {
    return adminStore.loadManagedNodes({
        page: 1,
        limit: NODE_FETCH_LIMIT,
        silent,
    });
}

// store 每次 fetch 都重新赋值 managedNodes ref，identity 变化即可触发；
// 之前 deep:true 让每 30s 的轮询都对全表深度比对，纯属浪费。
watch(
    function watchManagedNodes() {
        return adminStore.managedNodes;
    },
    function syncManagedNodes() {
        nodeList.value = buildNodeListFromStore();
    },
);

async function handleSortSave(ids) {
    try {
        await sortManagedNodes(ids);
        ElMessage.success("排序已保存");
        sortDialogVisible.value = false;
        reloadNodes();
    } catch (err) {
        ElMessage.error(err.message || "排序保存失败");
    }
}

let autoRefreshTimer = null;

onMounted(function loadManagedNodesOnMount() {
    filters.status = normalizeStatusFromQuery(route.query.status);

    reloadNodes();
    adminStore.loadManagedNodeGroups();
    adminStore.loadManagedNodeRoutes();

    // 30s 轮询：
    //  1) Tab 不可见时跳过（visibilityState ≠ 'visible'）
    //  2) 上一次还没回来时跳过（避免请求堆积）
    autoRefreshTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        if (adminStore.managedNodesLoading) return;
        reloadNodes({ silent: true });
    }, 30000);
});

// 浏览器前进/后退改了 ?status= 时同步筛选。只改本地状态即可 —— 筛选是纯前端的，
// 不需要重新请求；也不再回调 handleStatusChange（那会再写一次 route，绕成环）。
watch(
    function watchRouteStatus() {
        return route.query.status;
    },
    function syncRouteStatus(nextStatus) {
        const normalizedStatus = normalizeStatusFromQuery(nextStatus);

        if (filters.status === normalizedStatus) {
            return;
        }

        filters.status = normalizedStatus;
    },
);

// 任何筛选维度变化都必须回到第 1 页，否则会停在一个被筛掉的页码上看空白表格。
watch(
    function watchAllFilters() {
        // JSON 序列化而不是拼字符串：关键字里含分隔符时拼接会误判为"没变化"。
        return JSON.stringify([
            filters.keyword,
            filters.protocol,
            filters.status,
            filters.group,
            filters.nodeId,
            filters.abnormalOnly,
        ]);
    },
    function resetPageOnFilterChange() {
        clientPage.value = 1;
    },
);

const protocolOptions = ref([
    "shadowsocks",
    "trojan",
    "vmess",
    "hysteria",
    "vless",
    "fbnode",
    "anytls",
    "mieru",
    "tuic",
]);

const groupNameById = computed(function groupNameById() {
    return adminStore.managedNodeGroups.reduce(function reduceGroups(
        map,
        group,
    ) {
        map.set(group.id, group.name);
        return map;
    }, new Map());
});

const groupIdByName = computed(function groupIdByName() {
    return adminStore.managedNodeGroups.reduce(function reduceGroups(
        map,
        group,
    ) {
        const name = String(group.name || "").trim();
        if (name) {
            map.set(name, String(group.id));
        }
        return map;
    }, new Map());
});

const groupOptions = computed(function groupOptions() {
    if (adminStore.managedNodeGroups.length > 0) {
        return adminStore.managedNodeGroups.map(function mapGroup(group) {
            return {
                value: group.id,
                label: group.name,
            };
        });
    }

    const fallbackNames = new Set();
    nodeList.value.forEach(function collectFallbackGroups(node) {
        (node.groupNames || []).forEach(function collectName(name) {
            if (name) {
                fallbackNames.add(name);
            }
        });
    });

    return Array.from(fallbackNames).map(function mapFallbackName(name) {
        return {
            value: name,
            label: name,
        };
    });
});

const parentNodeOptions = computed(function parentNodeOptions() {
    return nodeList.value.map(function mapNode(node) {
        return {
            value: String(node.id),
            label: `${node.name} (${node.id})`,
        };
    });
});

const routeGroupOptions = computed(function routeGroupOptions() {
    if (adminStore.managedNodeRoutes.length > 0) {
        return adminStore.managedNodeRoutes.map(function mapRoute(route) {
            return {
                value: route.id,
                label: `${route.remarks} · ${route.action}`,
            };
        });
    }

    const fallbackNames = new Set();
    nodeList.value.forEach(function collectRouteGroup(node) {
        const routeId = String(node.routeId || node.routeGroup || "").trim();
        if (routeId) {
            fallbackNames.add(routeId);
        }
    });

    return Array.from(fallbackNames).map(function mapFallbackRoute(routeId) {
        return {
            value: routeId,
            label: `路由组 ${routeId}`,
        };
    });
});

// 除「状态」以外的全部筛选维度。单独拆出来是为了让顶部状态汇总标签
// （在线 N / 异常 N / 离线 N）按其余条件计数 —— 它本身就是状态筛选器，
// 用它自己的结果去算数字会让计数恒等于当前可见行，失去"点过去会有几条"的意义；
// 而用完全未过滤的全量去算，又会和表格里的行数对不上。
const nodesBeforeStatusFilter = computed(function nodesBeforeStatusFilter() {
    const keywordTokens = String(filters.keyword || "")
        .toLowerCase()
        .split(/\s+/)
        .map(function trimToken(token) {
            return token.trim();
        })
        .filter(Boolean);
    const protocolFilter = String(filters.protocol || "all").toLowerCase();

    return nodeList.value.filter(function filterNode(node) {
        const matchesProtocol =
            protocolFilter === "all" ||
            String(node.type || "").toLowerCase() === protocolFilter;
        const normalizedGroup = String(filters.group || "all").trim();
        const nodeGroupIds = Array.isArray(node.groupIds)
            ? node.groupIds.map(String)
            : [];
        const nodeGroupNames = Array.isArray(node.groupNames)
            ? node.groupNames.map(String)
            : [];
        const resolvedGroups = resolveNodeGroups(node).map(String);
        const matchesGroup =
            normalizedGroup === "all" ||
            nodeGroupIds.includes(normalizedGroup) ||
            nodeGroupNames.includes(normalizedGroup) ||
            resolvedGroups.includes(normalizedGroup);
        // resolveStatusLabel 只产出 在线/异常/离线 三个值，原先匹配 '高负载'/'维护中'
        // 永远命中 0 条 —— 现在让它匹配真实词汇表。
        const matchesAbnormal =
            !filters.abnormalOnly ||
            node.status === t("nodes.statusAbnormal") ||
            node.status === t("nodes.statusOffline");
        const nodeIdFilter = String(filters.nodeId || "").trim();
        const matchesNodeId =
            !nodeIdFilter ||
            String(node.id) === nodeIdFilter ||
            String(node.code || '') === nodeIdFilter;

        let matchesKeyword = true;
        if (keywordTokens.length > 0) {
            const haystackParts = [
                node.name,
                node.host,
                node.code,
                node.sni,
                String(node.id || ""),
                ...(Array.isArray(node.groupNames) ? node.groupNames : []),
            ];
            const haystack = haystackParts
                .filter(Boolean)
                .map(function toLower(text) {
                    return String(text).toLowerCase();
                })
                .join("  ");
            // 多个关键字（空格分隔）必须全部命中，单关键字即子串匹配。
            matchesKeyword = keywordTokens.every(function matchToken(token) {
                return haystack.includes(token);
            });
        }

        return (
            matchesProtocol &&
            matchesGroup &&
            matchesAbnormal &&
            matchesNodeId &&
            matchesKeyword
        );
    });
});

const filteredNodes = computed(function filteredNodes() {
    if (filters.status === "all") {
        return nodesBeforeStatusFilter.value;
    }
    const expectedStatus = resolveStatusLabel(filters.status);
    return nodesBeforeStatusFilter.value.filter(function byStatus(node) {
        return node.status === expectedStatus;
    });
});

// 分页完全在前端：total 取自过滤后的结果，与表格实际渲染的行数严格一致。
// 必须放在 filteredNodes 之后 —— 下面 watch 的 getter 在 setup 阶段就会跑一次。
const pagination = computed(function pagination() {
    return {
        page: clientPage.value,
        limit: clientPageSize.value,
        total: filteredNodes.value.length,
    };
});

// 过滤后总数缩到当前页之前时把页码收回来（同 NodeRoutesPage 的 clamp）。
watch(
    function watchFilteredTotal() {
        return filteredNodes.value.length;
    },
    function clampPage(total) {
        const maxPage = Math.max(Math.ceil(total / clientPageSize.value), 1);
        if (clientPage.value > maxPage) {
            clientPage.value = maxPage;
        }
    },
);

// 表格真正渲染的那一页。
const displayNodes = computed(function displayNodes() {
    const start = (clientPage.value - 1) * clientPageSize.value;
    return filteredNodes.value.slice(start, start + clientPageSize.value);
});

// 全量拉取靠 limit=NODE_FETCH_LIMIT 兜住。真顶到上限时必须说出来 ——
// 悄悄截断会让"搜不到某个节点"看起来像筛选坏了。
const nodeListMaybeTruncated = computed(function nodeListMaybeTruncated() {
    return nodeList.value.length >= NODE_FETCH_LIMIT;
});

// 把原本两个 computed 共 6 次全表 filter 合并为一次单遍计数 —— 大量节点时显著省 CPU。
const stats = computed(function stats() {
    const counts = { total: 0, healthy: 0, idle: 0, offline: 0 };
    const onlineLabel = t("nodes.statusOnline");
    const abnormalLabel = t("nodes.statusAbnormal");
    const offlineLabel = t("nodes.statusOffline");
    for (const node of nodesBeforeStatusFilter.value) {
        counts.total += 1;
        if (node.status === onlineLabel) counts.healthy += 1;
        else if (node.status === abnormalLabel) counts.idle += 1;
        else if (node.status === offlineLabel) counts.offline += 1;
    }
    return counts;
});

const statusSummary = computed(function statusSummary() {
    const s = stats.value;
    return [
        { value: "all", label: t("nodes.summary.all"), count: s.total },
        { value: "1", label: t("nodes.summary.online"), count: s.healthy },
        { value: "2", label: t("nodes.summary.abnormal"), count: s.idle },
        { value: "0", label: t("nodes.summary.offline"), count: s.offline },
    ];
});

function resolveStatusType(status) {
    if (status === t("nodes.statusOnline") || status === "正常") {
        return "success";
    }

    if (status === t("nodes.statusAbnormal")) {
        return "warning";
    }

    return "danger";
}

function resolveNodeTypeTagClass(type) {
    const normalizedType = String(type || "").toLowerCase();

    if (normalizedType === "shadowsocks") {
        return "node-type-tag--shadowsocks";
    }

    if (normalizedType === "trojan") {
        return "node-type-tag--trojan";
    }

    if (normalizedType === "vmess") {
        return "node-type-tag--vmess";
    }

    if (normalizedType === "hysteria") {
        return "node-type-tag--hysteria";
    }

    if (normalizedType === "vless") {
        return "node-type-tag--vless";
    }

    if (normalizedType === "fbnode") {
        return "node-type-tag--fbnode";
    }

    if (normalizedType === "socks" || normalizedType === "socks5") {
        return "node-type-tag--socks";
    }

    if (normalizedType === "naive") {
        return "node-type-tag--naive";
    }

    if (normalizedType === "http") {
        return "node-type-tag--http";
    }

    if (normalizedType === "anytls") {
        return "node-type-tag--anytls";
    }

    if (normalizedType === "mieru") {
        return "node-type-tag--mieru";
    }

    if (normalizedType === "tuic") {
        return "node-type-tag--tuic";
    }

    return "node-type-tag--default";
}

function resolveNodeGroups(node) {
    if (Array.isArray(node.groupNames) && node.groupNames.length > 0) {
        return node.groupNames;
    }

    if (Array.isArray(node.groupIds) && node.groupIds.length > 0) {
        return node.groupIds.map(function mapGroupId(groupId) {
            return (
                groupNameById.value.get(groupId) ||
                t("nodes.groupFallback", { id: groupId })
            );
        });
    }

    return [t("nodes.groupEmpty")];
}

// 给「分组」标签做可点击跳转：返回 { id, name } 对，id 与 name 始终来自同一个
// group 对象（见 normalizeManagedNode 的 groupPairs），避免按下标在两个分别
// filter 过的数组间错位、点到错误的权限组。id 为空的项不可点。
function resolveNodeGroupChips(node) {
    if (Array.isArray(node.groupPairs) && node.groupPairs.length > 0) {
        return node.groupPairs;
    }
    if (Array.isArray(node.groupIds) && node.groupIds.length > 0) {
        return node.groupIds.map(function mapGroupChip(groupId) {
            return {
                id: groupId,
                name:
                    groupNameById.value.get(groupId) ||
                    t("nodes.groupFallback", { id: groupId }),
            };
        });
    }
    return [{ id: null, name: t("nodes.groupEmpty") }];
}

function formatNodeSpeed(value) {
    if (value === null || value === undefined) {
        return t("nodes.runtime.speedPending");
    }
    return `${formatBytes(value)}/s`;
}

function formatNodePressure(runtime) {
    const value = Math.round(runtime.pressure * 100);
    if (runtime.pressureSource) {
        return t("nodes.runtime.pressureBy", {
            value,
            source: t(`nodes.runtime.pressureSource.${runtime.pressureSource}`),
        });
    }
    return t("nodes.runtime.pressure", { value });
}

function handleCreateNodeCommand(protocol) {
    openCreateNodeDialog(protocol);
}

function runBatchHealthCheck() {
    reloadNodes();
    ElMessage.success(t("nodes.messages.listRefreshed"));
}

function openCreateNodeDialog(protocol = "shadowsocks") {
    nodeDialogMode.value = "create";
    nodeDialogProtocol.value = String(protocol || "shadowsocks").toLowerCase();
    activeNode.value = null;
    nodeDialogVisible.value = true;
}

function openEditNodeDialog(node) {
    nodeDialogMode.value = "edit";
    nodeDialogProtocol.value = String(
        node?.type || "shadowsocks",
    ).toLowerCase();
    const nextNode = cloneManagedNode(node);

    if (Array.isArray(nextNode.groupNames) && nextNode.groupNames.length > 0) {
        const mappedGroupIds = nextNode.groupNames
            .map(function mapGroupName(name) {
                return groupIdByName.value.get(String(name || "").trim()) || "";
            })
            .filter(Boolean);

        if (mappedGroupIds.length > 0) {
            nextNode.groupIds = Array.from(new Set(mappedGroupIds));
        }
    }

    activeNode.value = nextNode;
    nodeDialogVisible.value = true;
}

async function handleDeleteNode(node) {
    try {
        await ElMessageBox.confirm(
            t("nodes.messages.deleteConfirmMessage", {
                name: node?.name || "",
            }),
            t("nodes.messages.deleteConfirmTitle"),
            {
                type: "warning",
                confirmButtonText: t("nodes.messages.deleteConfirmOk"),
                cancelButtonText: t("nodes.messages.deleteConfirmCancel"),
            },
        );
        await adminStore.deleteManagedNodeItem(node?.id);
        await reloadNodes();
        ElMessage.success(t("nodes.messages.deleteSuccess"));
    } catch (error) {
        if (error === "cancel") {
            return;
        }
        ElMessage.error(
            error instanceof Error
                ? error.message
                : t("nodes.messages.deleteFailed"),
        );
    }
}

async function handleCopyNode(node) {
    try {
        await adminStore.copyManagedNodeItem(node?.id);
        await reloadNodes();
        ElMessage.success(t("nodes.messages.copySuccess"));
    } catch (error) {
        ElMessage.error(
            error instanceof Error
                ? error.message
                : t("nodes.messages.copyFailed"),
        );
    }
}

function buildEchPayload(payload) {
    const type = String(payload.echType || "").trim();
    if (!type) {
        return null;
    }

    return {
        enabled: true,
        type,
        query_server_name: String(payload.echServerName || "").trim() || null,
        config: String(payload.echConfig || "").trim() || null,
        key: String(payload.echKey || "").trim() || null,
        key_path: String(payload.echKeyPath || "").trim() || null,
        config_path: String(payload.echConfigPath || "").trim() || null,
    };
}

async function handleNodeDialogSubmit(payload) {
    const isEditing = nodeDialogMode.value === "edit";
    const protocolType = String(
        payload.protocol || nodeDialogProtocol.value || "shadowsocks",
    ).toLowerCase();
    const selectedRouteIds = Array.isArray(payload.routeIds) ? payload.routeIds : [];
    const echPayload = buildEchPayload(payload);
    const protocolSettings =
        protocolType === "vmess"
            ? {
                  tls: payload.tls === "tls" ? 1 : 0,
                  network: String(payload.transportProtocol || "tcp"),
                  network_settings: (function() {
                      try {
                          return payload.transportConfig ? JSON.parse(payload.transportConfig) : null;
                      } catch (e) {
                          return null;
                      }
                  })(),
                  tls_settings:
                      payload.tls === "tls"
                          ? {
                                server_name: String(payload.sni || "").trim(),
                                allow_insecure: payload.allowInsecure ? 1 : 0,
                                ech: echPayload
                            }
                          : null,
              }
            : protocolType === "trojan"
              ? {
                    server_name: String(payload.sni || "").trim(),
                    allow_insecure: payload.allowInsecure ? 1 : 0,
                    tls_settings: {
                        server_name: String(payload.sni || "").trim(),
                        allow_insecure: payload.allowInsecure ? 1 : 0,
                        ech: echPayload,
                    },
                    network: String(payload.transportProtocol || "tcp"),
                    network_settings: (function() {
                        try {
                            return payload.transportConfig ? JSON.parse(payload.transportConfig) : null;
                        } catch (e) {
                            return null;
                        }
                    })(),
                }
              : protocolType === "hysteria"
                ? {
                      version:
                          String(payload.hysteriaVersion || "v2") === "v1" ? 1 : 2,
                      bandwidth: {
                          up: payload.hysteriaUpMbps ?? 0,
                          down: payload.hysteriaDownMbps ?? 0,
                      },
                      obfs: {
                          open: Boolean(payload.hysteriaObfs),
                          type: String(payload.hysteriaObfsType || "salamander"),
                          password: String(payload.hysteriaObfsPassword || "").trim(),
                      },
                      tls: {
                          server_name: String(payload.sni || "").trim(),
                          allow_insecure: payload.allowInsecure ? 1 : 0,
                          ech: echPayload,
                      },
                      hop_interval: payload.hysteriaHopInterval ?? null,
                  }
                : protocolType === "vless"
                  ? {
                        security: String(payload.vlessSecurity || "none"),
                        flow: String(payload.vlessFlow || "none"),
                        encryption:
                            payload.vlessEncryption === null
                                ? null
                                : payload.vlessEncryption,
                        encryption_settings:
                            payload.vlessEncryption === null
                                ? null
                                : {
                                      mode: String(payload.vlessEncMode || ""),
                                      rtt: String(payload.vlessEncRtt || ""),
                                      ticket_time: String(payload.vlessEncTicket || "600s"),
                                      server_padding: String(
                                          payload.vlessEncServerPadding || "100-111-1111.75-0-111.50-0-3333",
                                      ),
                                      client_padding: String(
                                          payload.vlessEncClientPadding || "100-111-1111.75-0-111.50-0-3333",
                                      ),
                                      private_key: String(
                                          payload.vlessEncPrivateKey || "",
                                      ),
                                      password: String(payload.vlessEncPassword || ""),
                                  },
                        network: String(payload.transportProtocol || "tcp"),
                        network_settings: (function() {
                            try {
                                return payload.transportConfig ? JSON.parse(payload.transportConfig) : null;
                            } catch (e) {
                                return null;
                            }
                        })(),
                        tls:
                            payload.vlessSecurity === "reality"
                                ? 2
                                : payload.vlessSecurity === "tls"
                                  ? 1
                                  : 0,
                        tls_settings:
                            payload.vlessSecurity === "tls"
                                ? {
                                      server_name: String(payload.sni || "").trim(),
                                      allow_insecure: payload.allowInsecure ? 1 : 0,
                                      ech: echPayload
                                  }
                                : null,
                        reality_settings:
                            payload.vlessSecurity === "reality"
                                ? {
                                      server_name: String(
                                          payload.vlessRealityDest || "",
                                      ).trim(),
                                      server_port: String(
                                          payload.vlessRealityPort || "",
                                      ).trim(),
                                      public_key: String(
                                          payload.vlessRealityPublicKey || "",
                                      ).trim(),
                                      private_key: String(
                                          payload.vlessRealityPrivateKey || "",
                                      ).trim(),
                                      short_id: String(
                                          payload.vlessRealityShortId || "",
                                      ).trim(),
                                      fingerprint: String(
                                          payload.vlessRealityFingerprint || "chrome",
                                      ),
                                      allow_insecure: payload.allowInsecure ? 1 : 0,
                                  }
                                : null,
                        utls:
                            payload.vlessSecurity === "reality"
                                ? {
                                      enabled: true,
                                      fingerprint: String(
                                          payload.vlessRealityFingerprint || "chrome",
                                      ),
                                  }
                                : null,
                    }
                  : protocolType === "tuic"
                    ? {
                          version:
                              String(payload.tuicVersion || "v5") === "v4"
                                  ? 4
                                  : 5,
                          congestion_control: String(
                              payload.tuicCongestionControl || "bbr",
                          ).toLowerCase(),
                          alpn: Array.isArray(payload.tuicAlpn)
                              ? payload.tuicAlpn
                              : [],
                          udp_relay_mode: String(
                              payload.tuicUdpRelayMode || "native",
                          ).toLowerCase(),
                          tls: {
                              server_name: String(payload.sni || "").trim(),
                              allow_insecure: payload.allowInsecure ? 1 : 0,
                              ech: echPayload
                          },
                      }
                    : protocolType === "mieru"
                      ? {
                            // 后端校验 in:TCP,UDP 大小写敏感，存储规范值也是大写
                            transport: String(
                                payload.transportProtocol || "TCP",
                            ).toUpperCase(),
                            multiplexing: String(
                                payload.mieruBandwidth || "low",
                            ).toLowerCase(),
                        }
                      : protocolType === "anytls"
                        ? {
                              // 后端规则 tls 必须是对象（整数会 422）；Reality 在后端模型、
                              // 下发载荷与 V2bX AnyTlsNode 中均无实现，不提供该形状
                              tls: {
                                  server_name: String(payload.sni || "").trim(),
                                  allow_insecure: Boolean(payload.allowInsecure),
                                  ech: echPayload,
                              },
                              padding_scheme: String(payload.anytlsPaddingScheme || "")
                                  .split("\n")
                                  .map(function trimLine(line) { return line.trim(); })
                                  .filter(Boolean),
                              alpn: String(payload.anytlsAlpn || "").trim() || undefined,
                              // Xray 内核（V2bX / v2node）按 network + network_settings 选外层传输；
                              // sing-box 内核忽略。不回传的话后端会把它重置为 null（= tcp）
                              network: String(payload.transportProtocol || "tcp"),
                              network_settings: (function() {
                                  try {
                                      return payload.transportConfig ? JSON.parse(payload.transportConfig) : null;
                                  } catch (e) {
                                      return null;
                                  }
                              })(),
                          }
                      : protocolType === "fbnode"
                        ? {}
                      : {
                            cipher: payload.encryption,
                            plugin: payload.plugin === "None" ? "" : payload.plugin,
                            plugin_opts: payload.pluginOpts,
                        client_fingerprint: "chrome",
                    };

    // 编辑保存必须回传表单未映射的既有键：后端模型按白名单整体重建 protocol_settings，
    // 缺失键会被重置为默认值（multiplex/utls 每次编辑丢失；trojan 的 REALITY 会被降级成 tls=1）
    if (
        isEditing &&
        activeNode.value?.rawProtocolSettings &&
        String(activeNode.value.type || "").toLowerCase() === protocolType &&
        protocolSettings &&
        typeof protocolSettings === "object"
    ) {
        const raw = activeNode.value.rawProtocolSettings;
        const carryKeys = ["multiplex", "utls"];
        if (protocolType === "mieru") carryKeys.push("traffic_pattern");
        if (protocolType === "shadowsocks") carryKeys.push("obfs", "obfs_settings");
        if (protocolType === "vmess") carryKeys.push("rules");
        for (const key of carryKeys) {
            // 空串不回传：全局 ConvertEmptyStringsToNull 会把 "" 转成 null，
            // 撞上无 nullable 的 string 规则直接 422（如 mieru traffic_pattern 默认态）
            if (
                raw[key] !== undefined &&
                raw[key] !== "" &&
                (protocolSettings[key] === undefined || protocolSettings[key] === null)
            ) {
                protocolSettings[key] = raw[key];
            }
        }
        if (protocolType === "trojan") {
            if (raw.tls !== undefined) protocolSettings.tls = raw.tls;
            if (raw.reality_settings !== undefined) {
                if (raw.reality_settings === null) {
                    protocolSettings.reality_settings = null;
                } else {
                    const reality = { ...raw.reality_settings };
                    // REALITY trojan 的表单 SNI 显示的就是 reality_settings.server_name
                    // （tls_settings.server_name 为空时的回填来源），管理员改它的意图
                    // 必须落到实际生效的字段，否则 UI 显示已改、握手域名未变
                    const sni = String(payload.sni || "").trim();
                    if ((raw.tls === 2 || raw.tls === "2") && sni) {
                        reality.server_name = sni;
                    }
                    protocolSettings.reality_settings = reality;
                }
            }
        }
    }

    try {
        await adminStore.saveManagedNodeItem(
            protocolType === "fbnode"
                ? {
                      id: isEditing
                          ? Number(
                                activeNode.value?.id || 0,
                            ) || null
                          : null,
                      type: protocolType,
                      name: payload.name,
                      children: Array.isArray(payload.fbnodeChildren)
                          ? payload.fbnodeChildren
                                .map(function mapChild(child) {
                                    return Number(child?.id || 0);
                                })
                                .filter(Boolean)
                          : [],
                  }
                : {
                      id: isEditing
                          ? Number(
                                activeNode.value?.id || 0,
                            ) || null
                          : null,
                      specificKey: null,
                      code: payload.customNodeId || "",
                      show: isEditing ? Boolean(activeNode.value?.show) : false,
                      name: payload.name,
                      rate: String(payload.baseRate || 1),
                      rateTimeEnable: Boolean(payload.dynamicRate),
                      rateTimeRanges: Array.isArray(payload.dynamicRules)
                          ? payload.dynamicRules
                          : [],
                      tags: Array.isArray(payload.tags) ? payload.tags : [],
                      excludes: [],
                      ips: [],
                      groupIds: Array.isArray(payload.groupIds) ? payload.groupIds : [],
                      host: payload.host,
                      listen: payload.listen || "0.0.0.0",
                      port: payload.port,
                      serverPort: payload.serverPort,
                      parentId: payload.parentId || "0",
                      routeIds: selectedRouteIds,
                      protocolSettings,
                      certConfig: (protocolType === "hysteria" || (protocolType === "anytls" && String(payload.anytlsSecurity || "tls") === "tls") || (protocolType === "vless" && String(payload.vlessSecurity || "") === "tls"))
                          ? (() => {
                                // 展开旧值合并：tls_cert/tls_key/pinned_* 等表单未映射键必须原样保留，
                                // 整对象替换会把 remote 模式的证书与指纹永久抹掉（换指纹=已发订阅全失效）
                                const originalCert =
                                    (activeNode.value &&
                                        typeof activeNode.value.rawCertConfig === "object" &&
                                        activeNode.value.rawCertConfig) ||
                                    {};
                                const certConfig = {
                                    ...originalCert,
                                    // 下发链路读取的键名是 cert_file/key_file/provider；
                                    // 空串显式覆盖旧值（下发侧 array_filter 只滤 null，节点端对空串跳过）
                                    cert_mode: String(payload.certMode || originalCert.cert_mode || "selfSign"),
                                    reject_unknown_sni: Boolean(payload.certRejectUnknownSni),
                                    server_name: String(payload.sni || "").trim(),
                                    cert_file: String(payload.certPath || "").trim(),
                                    key_file: String(payload.keyPath || "").trim(),
                                    provider: String(payload.certDnsProvider || "").trim(),
                                    dns_env: String(payload.certDnsEnv || "").trim(),
                                };
                                // 历史错位键与全链路无读取方的死键，写回时清理
                                delete certConfig.cert_path;
                                delete certConfig.key_path;
                                delete certConfig.dns_provider;
                                delete certConfig.fingerprint;
                                delete certConfig.allow_insecure;
                                // 证书材料一律由后端权威回填（preserveServerHeldCert 读当前库），
                                // 页面快照可能过期：把旧指纹钉回去会造成证书/指纹错位；
                                // 脱敏占位键混部署时也不得落库
                                delete certConfig.pinned_peer_cert_sha256;
                                delete certConfig.pinned_public_key_sha256;
                                delete certConfig.tls_cert_set;
                                delete certConfig.tls_key_set;
                                return certConfig;
                            })()
                          : undefined,
                      children:
                          protocolType === "fbnode" && Array.isArray(payload.fbnodeChildren)
                              ? payload.fbnodeChildren
                                    .map(function mapChild(child) {
                                        return Number(child?.id || 0);
                                    })
                                    .filter(Boolean)
                              : [],
                      type: protocolType,
                  },
        );

        await reloadNodes();

        nodeDialogVisible.value = false;
        activeNode.value = null;

        if (isEditing) {
            ElMessage.success(t("nodes.messages.updated"));
        } else {
            ElMessage.success(
                t("nodes.messages.added", {
                    protocol: protocolType.toUpperCase(),
                }),
            );
        }
    } catch (error) {
        ElMessage.error(
            error instanceof Error
                ? error.message
                : t("nodes.messages.saveFailed"),
        );
    }
}

// 六个筛选维度全部是纯前端的（filteredNodes），改动它们不需要任何请求 ——
// 页码归 1 由 watchAllFilters 统一负责，这里各 handler 只管自己那点副作用。
// 之前每次改筛选（包括每敲一个关键字）都要打一次后端忽略参数的全量请求，
// 还顺手把用户所在页码悄悄重置掉。
function applyQuickStatus(status) {
    filters.status = status;
    syncStatusToRoute(status);
}

function handleStatusChange(status) {
    syncStatusToRoute(status);
}

function handleResetFilters() {
    filters.keyword = "";
    filters.protocol = "all";
    filters.status = "all";
    filters.group = "all";
    filters.nodeId = "";
    filters.abnormalOnly = false;
    const query = { ...route.query };
    delete query.status;
    delete query.group_id;
    delete query.node_id;
    router.replace({ query });
}

// 「清空筛选」只在真的有筛选时出现 —— 六个维度里任一非默认值都算。
const hasActiveNodeFilter = computed(function hasActiveNodeFilter() {
    return Boolean(filters.keyword)
        || Boolean(filters.nodeId)
        || filters.abnormalOnly
        || filters.protocol !== "all"
        || filters.status !== "all"
        || filters.group !== "all";
});

async function handleShowToggle(node, value) {
    const nextValue = Boolean(value);
    const previousValue = Boolean(node.show);
    const nodeId = node?.id;

    if (!nodeId) {
        ElMessage.error(t("nodes.messages.showIdMissing"));
        return;
    }

    // per-row 锁：上一次切换还在飞时，第二次点击直接吞掉 —— 否则 previousValue 会
    // 被乐观更新值污染，失败回滚时回到错误的"上一个状态"。
    if (node.showUpdating) {
        return;
    }

    if (nextValue === previousValue) {
        return;
    }

    try {
        node.showUpdating = true;
        node.show = nextValue;
        await adminStore.updateManagedNodeShowItem(nodeId, nextValue);
        ElMessage.success(t("nodes.messages.showUpdated"));
    } catch (error) {
        node.show = previousValue;
        ElMessage.error(
            error instanceof Error
                ? error.message
                : t("nodes.messages.showUpdateFailed"),
        );
    } finally {
        node.showUpdating = false;
    }
}

// 翻页/改每页条数都只动本地状态，不再请求后端 —— 全量数据已经在手上。
function handlePageSizeChange(limit) {
    if (limit === clientPageSize.value) return;
    pageSizePreference.save(limit);
    clientPageSize.value = limit;
    clientPage.value = 1;
}

function handlePageChange(page) {
    if (page === clientPage.value) return;
    clientPage.value = page;
}

onUnmounted(function clearTimersOnUnmount() {
    if (autoRefreshTimer) {
        clearInterval(autoRefreshTimer);
        autoRefreshTimer = null;
    }
});
</script>

<template>
    <section class="page-stack nodes-page">
        <el-alert
            v-if="adminStore.managedNodesError"
            :closable="false"
            :title="adminStore.managedNodesError"
            class="dashboard-alert"
            type="warning"
        >
            <template #default>
                {{ t("nodes.loadFallback") }}
            </template>
        </el-alert>

        <div class="nodes-header">
            <div class="nodes-header__actions">
                <el-dropdown trigger="click" @command="handleCreateNodeCommand">
                    <el-button class="ghost-btn" type="primary">
                        <el-icon><Plus /></el-icon>
                        {{ t("nodes.add") }}
                    </el-button>
                    <template #dropdown>
                        <el-dropdown-menu class="node-action-menu">
                            <el-dropdown-item
                                v-for="protocol in protocolOptions"
                                :key="protocol"
                                :command="protocol"
                                class="node-protocol-item"
                            >
                                <span
                                    :class="[
                                        'node-type-tag',
                                        'node-protocol-pill',
                                        resolveNodeTypeTagClass(protocol),
                                    ]"
                                >
                                    {{ protocol.toUpperCase() }}
                                </span>
                            </el-dropdown-item>
                        </el-dropdown-menu>
                    </template>
                </el-dropdown>
                <el-button
                    class="ghost-btn"
                    type="info"
                    plain
                    @click="runBatchHealthCheck"
                >
                    <el-icon><RefreshCw /></el-icon>
                    {{ t("nodes.refresh") }}
                </el-button>
                <el-button
                    class="ghost-btn"
                    @click="sortDialogVisible = true"
                    :disabled="nodeList.length < 2"
                >
                    排序
                </el-button>
            </div>
        </div>

        <el-card class="section-card nodes-workspace" shadow="never">
            <div class="node-toolbar">
                <el-input
                    v-model="filters.nodeId"
                    clearable
                    placeholder="节点 ID"
                    class="node-id-search"
                    @clear="filters.nodeId = ''"
                >
                    <template #prefix>
                        <el-icon><Activity /></el-icon>
                    </template>
                </el-input>

                <el-input
                    v-model="filters.keyword"
                    clearable
                    :placeholder="t('nodes.searchPlaceholder')"
                    class="node-search"
                >
                    <template #prefix>
                        <el-icon><Search /></el-icon>
                    </template>
                </el-input>

                <el-select
                    v-model="filters.protocol"
                    class="node-select"
                    :placeholder="t('nodes.protocolPlaceholder')"
                >
                    <el-option :label="t('nodes.protocolAll')" value="all" />
                    <el-option
                        v-for="protocol in protocolOptions"
                        :key="protocol"
                        :label="protocol"
                        :value="protocol"
                    />
                </el-select>

                <el-select
                    v-model="filters.group"
                    class="node-select"
                    :placeholder="t('nodes.groupPlaceholder')"
                >
                    <el-option :label="t('nodes.groupAll')" value="all" />
                    <el-option
                        v-for="group in groupOptions"
                        :key="group.value"
                        :label="group.label"
                        :value="String(group.value)"
                    />
                </el-select>

                <el-select
                    v-model="filters.status"
                    class="node-select"
                    :placeholder="t('nodes.statusPlaceholder')"
                    @change="handleStatusChange"
                >
                    <el-option :label="t('nodes.statusAll')" value="all" />
                    <el-option :label="t('nodes.statusOnline')" value="1" />
                    <el-option :label="t('nodes.statusAbnormal')" value="2" />
                    <el-option :label="t('nodes.statusOffline')" value="0" />
                </el-select>

                <el-button
                    v-if="hasActiveNodeFilter"
                    plain
                    class="ghost-btn small"
                    @click="handleResetFilters"
                >
                    清空筛选
                </el-button>
            </div>

            <el-alert
                v-if="nodeListMaybeTruncated"
                type="warning"
                :closable="false"
                show-icon
                :title="`节点数已达单次拉取上限 ${NODE_FETCH_LIMIT} 条，筛选可能未覆盖全部节点`"
                style="margin-bottom: 12px"
            />

            <el-table
                :data="displayNodes"
                row-key="id"
                v-loading="adminStore.managedNodesLoading"
                class="dashboard-table node-table"
            >
                <el-table-column :label="t('nodes.table.id')" min-width="76">
                    <template #default="{ row }">
                        <div class="node-name-cell">
                            <el-tag
                                :class="[
                                    'node-type-tag',
                                    resolveNodeTypeTagClass(row.type),
                                ]"
                                type="info"
                                effect="dark"
                            >
                                {{ row.code || row.id }}
                                <a v-if="row.parentId != 0 && row.parentId">
                                    -> {{ row.parentId }}
                                </a>
                            </el-tag>
                            <span v-if="row.code" style="font-size: 11px; color: var(--el-text-color-secondary); margin-left: 4px;">
                                #{{ row.id }}
                            </span>
                        </div>
                    </template>
                </el-table-column>
                <el-table-column :label="t('nodes.table.visible')" width="64">
                    <template #default="{ row }">
                        <el-switch
                            :model-value="Boolean(row.show)"
                            size="small"
                            :loading="row.showUpdating"
                            @change="handleShowToggle(row, $event)"
                        />
                    </template>
                </el-table-column>

                <el-table-column
                    :label="t('nodes.table.status')"
                    width="76"
                >
                    <template #default="{ row }">
                        <el-tag
                            :type="resolveStatusType(row.status)"
                            effect="dark"
                            size="small"
                        >
                            {{ row.status }}
                        </el-tag>
                    </template>
                </el-table-column>

                <el-table-column :label="t('nodes.table.node')" min-width="180">
                    <template #default="{ row }">
                        <!-- 名称一行显示（过长省略、悬停看全名）；倍率并到协议后面，省出一整列给权限组 -->
                        <div class="node-name-cell node-name-cell--main">
                            <strong class="node-name-text" :title="row.name">{{ row.name }}</strong>
                            <span>{{ row.type }} · 倍率 {{ row.rate }}</span>
                        </div>
                    </template>
                </el-table-column>

                <el-table-column
                    :label="t('nodes.table.address')"
                    min-width="240"
                >
                    <template #default="{ row }">
                        <div class="node-address-cell">
                            <strong
                                class="node-address-text"
                                :title="`${row.host}:${row.port}(${row.serverPort})`"
                                >{{ row.host }}:{{ row.port }}({{
                                    row.serverPort
                                }})</strong
                            >
                            <CopyButton
                                class="node-address-copy"
                                :value="`${row.host}:${row.port}`"
                                :success-message="t('nodes.messages.addressCopied', { address: `${row.host}:${row.port}` })"
                                :error-message="t('nodes.messages.addressCopyFailed')"
                                :tooltip-content="`复制 ${row.host}:${row.port}`"
                            />
                        </div>
                    </template>
                </el-table-column>

                <el-table-column
                    :label="t('nodes.table.onlineUsers')"
                    min-width="80"
                    prop="onlineUsers"
                >
                    <template #default="{ row }">
                        <div class="node-online">
                            <el-icon><Server /></el-icon>
                            {{ row.onlineUsers }}
                        </div>
                    </template>
                </el-table-column>

                <el-table-column
                    :label="t('nodes.table.runtime')"
                    min-width="170"
                >
                    <template #default="{ row }">
                        <div v-if="row.runtime" class="node-runtime">
                            <span
                                v-if="row.runtime.hasMetrics"
                                class="node-runtime__speed"
                                :title="
                                    row.runtime.upSpeed === null
                                        ? t('nodes.runtime.speedPendingHint')
                                        : t('nodes.runtime.speedHint')
                                "
                            >
                                ↑ {{ formatNodeSpeed(row.runtime.upSpeed) }}
                                ↓ {{ formatNodeSpeed(row.runtime.downSpeed) }}
                            </span>
                            <span class="node-runtime__meta">
                                <template v-if="row.runtime.connections !== null">
                                    {{ t("nodes.runtime.connections", { count: row.runtime.connections }) }}
                                </template>
                                <template v-if="row.runtime.connections !== null && row.runtime.cpu !== null"> · </template>
                                <template v-if="row.runtime.cpu !== null">
                                    {{ t("nodes.runtime.cpu", { value: Math.round(row.runtime.cpu) }) }}
                                </template>
                            </span>
                            <el-tag
                                v-if="row.runtime.pressure !== null"
                                :type="
                                    row.runtime.pressure >= 1
                                        ? 'danger'
                                        : row.runtime.pressure >= NODE_PRESSURE_WARN
                                          ? 'warning'
                                          : 'info'
                                "
                                size="small"
                                effect="plain"
                                :title="t('nodes.runtime.pressureHint')"
                            >
                                {{ formatNodePressure(row.runtime) }}
                            </el-tag>
                            <el-tag
                                v-if="row.runtime.trafficUncertain > 0"
                                type="warning"
                                size="small"
                                effect="plain"
                                :title="t('nodes.runtime.trafficUncertainHint')"
                            >
                                {{ t("nodes.runtime.trafficUncertain", { count: row.runtime.trafficUncertain }) }}
                            </el-tag>
                            <el-tag
                                v-if="row.runtime.syncFailed > 0"
                                type="info"
                                size="small"
                                effect="plain"
                            >
                                {{ t("nodes.runtime.syncFailed", { count: row.runtime.syncFailed }) }}
                            </el-tag>
                        </div>
                        <span v-else class="node-runtime__empty">--</span>
                    </template>
                </el-table-column>

                <el-table-column
                    :label="t('nodes.table.groups')"
                    min-width="120"
                >
                    <template #default="{ row }">
                        <div class="node-tags">
                            <el-tag
                                v-for="(chip, gi) in resolveNodeGroupChips(row)"
                                :key="`${row.id}-group-${gi}`"
                                effect="plain"
                                size="small"
                                :style="chip.id ? 'cursor: pointer' : ''"
                                :title="chip.id ? '查看该权限组' : ''"
                                @click="goNodeGroup(chip.id)"
                            >
                                {{ chip.name }}
                            </el-tag>
                        </div>
                    </template>
                </el-table-column>

                <el-table-column
                    :label="t('nodes.table.actions')"
                    width="70"
                    fixed="right"
                >
                    <template #default="{ row }">
                        <el-dropdown trigger="click">
                            <el-button
                                class="node-action-trigger"
                                type="primary"
                                plain
                                :icon="MoreHorizontal"
                            />
                            <template #dropdown>
                                <el-dropdown-menu class="node-action-menu">
                                    <el-dropdown-item
                                        @click="openEditNodeDialog(row)"
                                    >
                                        <el-icon><Pencil /></el-icon>
                                        {{ t("nodes.actions.edit") }}
                                    </el-dropdown-item>
                                    <el-dropdown-item
                                        @click="handleCopyNode(row)"
                                    >
                                        <el-icon><Copy /></el-icon>
                                        {{ t("nodes.actions.copy") }}
                                    </el-dropdown-item>
                                    <el-dropdown-item
                                        class="node-action-menu__danger"
                                        @click="handleDeleteNode(row)"
                                    >
                                        <el-icon><Trash2 /></el-icon>
                                        {{ t("nodes.actions.delete") }}
                                    </el-dropdown-item>
                                </el-dropdown-menu>
                            </template>
                        </el-dropdown>
                    </template>
                </el-table-column>
            </el-table>

            <div class="node-pagination">
                <div class="node-pagination__summary">
                    <span class="node-pagination__eyebrow">
                        {{ t("nodes.pagination.eyebrow") }}
                    </span>
                    <strong>
                        {{
                            t("nodes.pagination.pageSummary", {
                                page: pagination.page,
                                total: Math.max(
                                    1,
                                    Math.ceil(
                                        (pagination.total || 0) /
                                            pagination.limit,
                                    ),
                                ),
                            })
                        }}
                    </strong>
                    <span>
                        {{
                            t("nodes.pagination.pageDetail", {
                                limit: pagination.limit,
                                count: pagination.total,
                            })
                        }}
                    </span>
                </div>

                <el-pagination
                    background
                    :current-page="pagination.page"
                    :page-size="pagination.limit"
                    :page-sizes="pageSizePreference.pageSizes"
                    :total="pagination.total"
                    :disabled="adminStore.managedNodesLoading"
                    layout="sizes, prev, pager, next, jumper"
                    @current-change="handlePageChange"
                    @size-change="handlePageSizeChange"
                />
            </div>
        </el-card>

        <node-config-dialog
            v-model="nodeDialogVisible"
            :mode="nodeDialogMode"
            :protocol="nodeDialogProtocol"
            :node="activeNode"
            :group-options="groupOptions"
            :parent-options="parentNodeOptions"
            :route-options="routeGroupOptions"
            @submit="handleNodeDialogSubmit"
        />

        <SortDialog
            v-model:visible="sortDialogVisible"
            :items="nodeList"
            title="排序节点"
            @save="handleSortSave"
        />
    </section>
</template>

<style scoped>
.nodes-page {
    gap: 18px;
}

.nodes-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    padding: 4px 2px 0;
}

.nodes-header h2 {
    margin: 0 0 6px;
    font-size: 22px;
    line-height: 1.2;
}

.nodes-header p {
    margin: 0;
    color: var(--muted);
    font-size: 13px;
}

.nodes-header__actions {
    display: flex;
    align-items: center;
    gap: 10px;
}

.node-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 14px;
}
/* 筛选条在常见笔记本宽度（1280）下排成一行：搜索框占大头，三个下拉各 140 起 */
.node-toolbar > * {
    flex: 1 1 140px;
    min-width: 0;
}
.node-toolbar > .node-search {
    flex: 2 1 220px;
}
.node-toolbar > .toolbar__btn-sort,
.node-toolbar > .toolbar__btn-add {
    flex: none;
}

.node-toolbar > .node-id-search {
    flex: 0 0 120px;
}

.node-online {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--text);
    font-weight: 600;
}

.node-online :deep(.el-icon) {
    color: var(--muted);
}

.node-runtime {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    font-size: 12px;
}

.node-runtime__speed {
    color: var(--text);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.node-runtime__meta,
.node-runtime__empty {
    color: var(--muted);
}

.node-toolbar--sub {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
}

.node-toolbar__hint {
    padding: 11px 14px;
    border-radius: 14px;
    border: 1px solid var(--line);
    background: var(--panel-strong);
    color: var(--muted);
    font-size: 13px;
}

.node-toolbar__hint strong {
    color: var(--text);
    font-family: "Fira Code", monospace;
}

.node-id-search,
.node-search,
.node-select {
    width: 100%;
}

.node-id-search {
    max-width: 120px;
}

.node-table :deep(.el-progress) {
    margin-bottom: 6px;
}

.node-table :deep(.el-table__inner-wrapper::before) {
    background: rgba(148, 163, 184, 0.14);
}

.node-table :deep(.el-table__header-wrapper th) {
    background: #f8fafc;
    color: #64748b;
    border-bottom: 1px solid var(--line);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
}

.node-table :deep(.el-table__header-wrapper th.is-leaf) {
    border-bottom: 1px solid var(--line);
}

.node-table :deep(.el-table__body-wrapper td) {
    background: #ffffff;
    border-bottom: 1px solid rgba(42, 37, 32, 0.06);
    transition: background 0.2s ease;
}

.node-table :deep(.el-table__row:hover > td) {
    background: rgba(42, 37, 32, 0.04) !important;
}

.node-table :deep(.el-table__body tr.current-row > td) {
    background: rgba(37, 99, 235, 0.08);
}

.node-table :deep(.el-table__body tr:hover .node-type-tag) {
    transform: translateY(-1px);
}

.node-pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
}

.node-pagination__summary {
    display: grid;
    gap: 4px;
}

.node-pagination__eyebrow {
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
}

.node-pagination__summary strong {
    color: var(--text);
    font-size: 15px;
    font-weight: 700;
}

.node-pagination__summary span:last-child {
    color: var(--muted);
    font-size: 13px;
}

.node-pagination :deep(.el-pagination) {
    --el-pagination-bg-color: transparent;
    --el-pagination-text-color: var(--muted);
    --el-pagination-button-color: var(--text);
    --el-pagination-button-bg-color: #ffffff;
    --el-pagination-button-disabled-bg-color: rgba(42, 37, 32, 0.06);
    --el-pagination-button-disabled-color: rgba(148, 163, 184, 0.7);
    --el-pagination-hover-color: #c94f2e;
    --el-pagination-font-size: 13px;
}

.node-pagination :deep(.el-pagination__sizes) {
    margin-right: 10px;
}

.node-pagination :deep(.btn-prev),
.node-pagination :deep(.btn-next),
.node-pagination :deep(.number),
.node-pagination :deep(.el-select .el-input__wrapper) {
    border: 1px solid var(--line);
    box-shadow: none;
}

.node-pagination :deep(.btn-prev),
.node-pagination :deep(.btn-next),
.node-pagination :deep(.number) {
    min-width: 34px;
    border-radius: 10px;
}

.node-pagination :deep(.el-select .el-input__wrapper) {
    border-radius: 10px;
    background: #ffffff;
}

.node-pagination :deep(.number.is-active) {
    background: rgba(37, 99, 235, 0.12);
    border-color: rgba(37, 99, 235, 0.28);
    color: #a83d20;
}

.node-pagination :deep(.el-pagination__total),
.node-pagination :deep(.el-pagination__jump) {
    color: var(--muted);
}

.node-name-cell {
    display: grid;
    gap: 8px;
}

.node-name-cell strong {
    font-family: "Fira Code", monospace;
    color: var(--text);
}

.node-address-cell {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
}

/* 地址一行显示，过长省略（悬停看全），不再在端口中间断行 */
.node-address-text {
    flex: 0 1 auto;
    min-width: 0;
    font-family: "Fira Code", monospace;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    line-height: 1.4;
}

.node-address-copy {
    flex: 0 0 auto;
    padding: 2px;
}

.node-name-cell span {
    color: var(--muted);
    font-size: 12px;
    line-height: 1.5;
}

.node-name-cell--main {
    gap: 2px;
    min-width: 0;
}

.node-name-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.node-type-tag {
    display: inline-flex;
    width: fit-content;
    max-width: 120px;
    border: 1px solid transparent;
    color: #1e3a8a;
    box-shadow: none;
    border-radius: 6px;
    font-size: 12px;
    padding: 2px 8px;
    transition:
        transform 0.2s ease,
        box-shadow 0.2s ease,
        border-color 0.2s ease;
}

/* Protocol colors – use !important to win over the global
   .el-tag.el-tag--dark.el-tag--info humanism override (3 classes). */
.node-type-tag.node-type-tag--shadowsocks {
    background: #37b24d !important;
    border-color: #2f9e44 !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--trojan {
    background: #f6b24a !important;
    border-color: #e39a2f !important;
    color: #3a342f !important;
}

.node-type-tag.node-type-tag--vmess {
    background: #d94884 !important;
    border-color: #c63d77 !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--hysteria {
    background: #5d77f3 !important;
    border-color: #4c67e6 !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--vless {
    background: #111827 !important;
    border-color: #2a2520 !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--fbnode {
    background: #c94f2e !important;
    border-color: #a83d20 !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--socks {
    background: #2f8cff !important;
    border-color: #2677e6 !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--naive {
    background: #8b3fd1 !important;
    border-color: #7a36ba !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--http {
    background: #ff6b2c !important;
    border-color: #e35c26 !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--anytls {
    background: #7b5bd6 !important;
    border-color: #6d4fc4 !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--mieru {
    background: #69b34c !important;
    border-color: #5aa142 !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--tuic {
    background: #18c964 !important;
    border-color: #14b35a !important;
    color: #ffffff !important;
}

.node-type-tag.node-type-tag--default {
    background: rgba(71, 85, 105, 0.12) !important;
    border-color: rgba(100, 116, 139, 0.22) !important;
    color: #334155 !important;
}

.node-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    max-height: 168px;
    overflow-y: auto;
    padding-right: 2px;
    align-content: flex-start;
}

.node-tags::-webkit-scrollbar {
    width: 6px;
}

.node-tags::-webkit-scrollbar-thumb {
    border-radius: 3px;
    background: rgba(148, 163, 184, 0.4);
}

.node-tags :deep(.el-tag) {
    flex: 0 0 auto;
    max-width: 100%;
    border-color: rgba(37, 99, 235, 0.2);
    background: rgba(37, 99, 235, 0.12);
    color: #a83d20;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.node-table :deep(.el-tag--dark.el-tag--success) {
    border-color: rgba(34, 197, 94, 0.24);
    background: rgba(34, 197, 94, 0.12);
    color: #166534;
}

.node-table :deep(.el-tag--dark.el-tag--warning) {
    border-color: rgba(234, 179, 8, 0.26);
    background: rgba(234, 179, 8, 0.12);
    color: #92400e;
}

.node-table :deep(.el-tag--dark.el-tag--danger) {
    border-color: rgba(239, 68, 68, 0.22);
    background: rgba(239, 68, 68, 0.12);
    color: #991b1b;
}

:global(.node-action-menu .el-dropdown-menu__item) {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    min-height: 32px;
    border-radius: 10px;
    color: #3a342f;
}

:global(.node-action-menu .node-protocol-item) {
    justify-content: flex-start;
}

:global(.node-action-menu .node-protocol-pill) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 76px;
    padding: 4px 8px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
}

:global(.node-action-menu .el-dropdown-menu__item .el-icon) {
    color: #94a3b8;
}

:global(.node-action-menu .el-dropdown-menu__item:hover) {
    background: rgba(37, 99, 235, 0.08);
    color: #1e3a8a;
}

:global(.node-action-menu .el-dropdown-menu__item:hover .el-icon) {
    color: #a83d20;
}

:global(.node-action-menu .el-dropdown-menu__item.is-disabled) {
    opacity: 0.6;
}

:global(.node-action-menu .el-dropdown-menu__item.is-disabled:hover) {
    background: transparent;
}

:global(.node-action-menu .el-dropdown-menu) {
    padding: 6px;
    border-radius: 12px;
    border: 1px solid var(--line);
    background: #ffffff;
    box-shadow: var(--shadow);
    outline: none;
}

:global(.node-action-menu .el-popper__arrow::before) {
    background: #ffffff;
    border: 1px solid var(--line);
}

:global(.node-action-menu.el-dropdown__popper) {
    border: none;
    box-shadow: none;
    background: transparent;
}

:global(.node-action-menu.el-popper),
:global(.node-action-menu.el-popper.is-light) {
    border: none;
    background: transparent;
    box-shadow: none;
}

:global(.node-action-menu .el-popper__arrow) {
    background: transparent;
}

.node-action-menu {
    --el-border-color-light: transparent;
    --el-bg-color-overlay: #ffffff;
}

:global(.node-action-menu__danger.el-dropdown-menu__item) {
    color: #dc2626;
}

:global(.node-action-menu__danger.el-dropdown-menu__item .el-icon) {
    color: #dc2626;
}

:global(.node-action-menu__danger.el-dropdown-menu__item:hover) {
    background: rgba(239, 68, 68, 0.12);
    color: #991b1b;
}

:global(.node-action-menu__danger.el-dropdown-menu__item:hover .el-icon) {
    color: #dc2626;
}

.node-action-trigger {
    padding: 0 10px;
    border-radius: 10px;
    border: 1px solid rgba(37, 99, 235, 0.28);
    background: rgba(37, 99, 235, 0.08);
    color: #a83d20;
    font-weight: 600;
    letter-spacing: 1px;
}

.node-action-trigger:hover,
.node-action-trigger:focus {
    border-color: rgba(37, 99, 235, 0.4);
    background: rgba(37, 99, 235, 0.14);
    color: #1e40af;
}

.node-load-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: var(--muted);
    font-size: 12px;
}

.node-load-meta strong {
    font-family: "Fira Code", monospace;
    color: var(--text);
}

@media (max-width: 1380px) {
    .nodes-header,
    .node-pagination {
        flex-direction: column;
        align-items: flex-start;
    }
}

@media (max-width: 900px) {
    .nodes-header__actions {
        width: 100%;
        flex-wrap: wrap;
    }

    .nodes-header__actions > * {
        flex: 1 1 auto;
    }

    .node-toolbar > * {
        flex: 1 1 100%;
    }

    .node-toolbar > .node-id-search {
        flex: 1 1 100%;
        max-width: none;
    }

    .node-pagination {
        display: grid;
        grid-template-columns: 1fr;
        justify-content: stretch;
    }

    .node-pagination :deep(.el-pagination) {
        justify-content: flex-start;
        flex-wrap: wrap;
        row-gap: 10px;
    }

    .node-pagination__summary strong {
        line-height: 1.5;
    }

    .node-tags {
        max-height: 132px;
    }
}

@media (max-width: 480px) {
    .nodes-page {
        gap: 12px;
    }

    .node-toolbar {
        gap: 8px;
    }

    .node-tags {
        max-height: 108px;
        gap: 4px;
    }
}
</style>
