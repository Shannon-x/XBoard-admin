import {
  buildDashboardApiUrl,
  requestDashboardApi,
  requestDashboardMutation,
} from "./api";

export function createEmptyManagedNodes() {
  return [];
}

export function createEmptyManagedNodesPagination() {
  return {
    page: 1,
    limit: 10,
    total: 0,
  };
}

export function createEmptyManagedNodesFilters() {
  return {
    type: "all",
    word: "",
    status: "all",
  };
}

export function createEmptyManagedNodeGroups() {
  return [];
}

export function createEmptyManagedNodeRoutes() {
  return [];
}

function formatTimestamp(value) {
  const timestamp = Number(value ?? 0);

  if (!timestamp) {
    return "--";
  }

  const date = new Date(timestamp * 1000);

  if (Number.isNaN(date.getTime())) {
    return "--";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

function formatRelativeTime(value) {
  const timestamp = Number(value ?? 0);

  if (!timestamp) {
    return "--";
  }

  const now = Math.floor(Date.now() / 1000);
  const diff = now - timestamp;

  if (diff < 60) {
    return "刚刚";
  }

  if (diff < 3600) {
    return `${Math.floor(diff / 60)} 分钟前`;
  }

  if (diff < 86400) {
    return `${Math.floor(diff / 3600)} 小时前`;
  }

  return `${Math.floor(diff / 86400)} 天前`;
}

function formatNodeRate(value) {
  const numericValue = Number(value ?? 0);

  if (!numericValue) {
    return "1x";
  }

  return `${numericValue}x`;
}

function resolveNodeStatus(node) {
  const isOnline = Number(node?.is_online ?? 0);
  const onlineCount = Number(node?.online ?? 0);

  if (!isOnline) return "离线";
  if (onlineCount === 0) return "异常";
  return "在线";
}

function resolveNodeShow(node) {
  const rawShow = node?.show;

  if (rawShow === true || rawShow === false) {
    return rawShow;
  }

  if (rawShow === 1 || rawShow === "1") {
    return true;
  }

  if (rawShow === 0 || rawShow === "0") {
    return false;
  }

  if (rawShow === "true") {
    return true;
  }

  if (rawShow === "false") {
    return false;
  }

  return false;
}

function normalizeEchSettings(tlsSettings, tlsConfig) {
  const ech =
    tlsSettings?.ech && typeof tlsSettings.ech === "object"
      ? tlsSettings.ech
      : tlsConfig?.ech && typeof tlsConfig.ech === "object"
        ? tlsConfig.ech
        : null;

  if (!ech || !ech.enabled) {
    return {
      echType: "",
      echServerName: "",
      echConfig: "",
      echKey: "",
      echKeyPath: "",
      echConfigPath: "",
    };
  }

  return {
    echType: String(ech.type || ""),
    echServerName: String(ech.query_server_name || ""),
    echConfig: String(ech.config || ""),
    echKey: String(ech.key || ""),
    echKeyPath: String(ech.key_path || ""),
    echConfigPath: String(ech.config_path || ""),
  };
}

// 与后端 NodeRuntimeMetrics::PRESSURE_SOURCES 一致
const PRESSURE_SOURCES = ["cpu", "sessions", "egress", "memory"];
// 达到这个负载就标黄；与后端告警阈值 monitor.node_pressure 的默认值一致
export const NODE_PRESSURE_WARN = 0.8;

function readSpeed(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? Math.max(0, numericValue) : null;
}

// 节点运行情况：getNodes 里后端附带的 metrics（节点上报的运行指标）与 load_status（CPU / 内存）。
// 速率单位字节 / 秒；Rust 节点第一次上报或刚重启时后端还算不出速率，给的是 null。
// 不上报指标的节点（Go 版 V2bX）两样都没有，返回 null，页面显示 --。
export function normalizeNodeRuntime(node) {
  const metrics =
    node?.metrics && typeof node.metrics === "object" ? node.metrics : null;
  const load =
    node?.load_status && typeof node.load_status === "object"
      ? node.load_status
      : null;
  if (!metrics && !load) {
    return null;
  }
  const runtime =
    metrics?.rust_runtime && typeof metrics.rust_runtime === "object"
      ? metrics.rust_runtime
      : null;
  const cpu = Number(load?.cpu);
  // 节点自评的负载（gemini）：CPU、连接名额、线路三者中最忙的一项，内存不足暂停接入时为 1。
  // 后端只存有限的非负数；Go 版节点不报，为 null。
  const pressure = Number(metrics?.pressure);
  const hasPressure =
    metrics?.pressure !== null &&
    metrics?.pressure !== undefined &&
    Number.isFinite(pressure) &&
    pressure >= 0;

  return {
    hasMetrics: Boolean(metrics),
    upSpeed: metrics ? readSpeed(metrics.inbound_speed) : null,
    downSpeed: metrics ? readSpeed(metrics.outbound_speed) : null,
    connections: metrics ? Number(metrics.active_connections ?? 0) || 0 : null,
    cpu: load && Number.isFinite(cpu) ? cpu : null,
    // 可能已入账、节点不敢重发的流量上报批次数（gemini 的 traffic_uncertain）
    trafficUncertain: Number(runtime?.traffic_uncertain ?? 0) || 0,
    syncFailed: Number(runtime?.failed ?? 0) || 0,
    pressure: hasPressure ? pressure : null,
    pressureSource:
      hasPressure && PRESSURE_SOURCES.includes(metrics?.pressure_source)
        ? metrics.pressure_source
        : null,
  };
}

function normalizeManagedNode(node, index) {
  const status = resolveNodeStatus(node);
  const onlineUsers = Number(node.online ?? 0);
  const groupIdsFromGroups = Array.isArray(node.groups)
    ? node.groups
        .map(function mapGroupId(group) {
          return String(group?.id || "").trim();
        })
        .filter(Boolean)
    : [];
  const groupIdsFromNode = Array.isArray(node.group_ids)
    ? node.group_ids
        .map(function mapGroupId(id) {
          return String(id || "").trim();
        })
        .filter(Boolean)
    : [];
  const groupTags = Array.isArray(node.groups)
    ? node.groups
        .map(function mapGroup(group) {
          return group?.name;
        })
        .filter(Boolean)
    : [];
  // 名称 + id 严格按同一个 group 对象成对保留（id 可能为空 → 该项不可点）。
  // 不要从已各自 filter 过的 groupTags / groupIds 按下标配对，那样会错位。
  const groupPairs = Array.isArray(node.groups)
    ? node.groups
        .map(function mapGroupPair(group) {
          return { id: String(group?.id || "").trim(), name: group?.name };
        })
        .filter(function hasName(pair) {
          return Boolean(pair.name);
        })
    : [];
  const groupIds =
    groupIdsFromGroups.length > 0 ? groupIdsFromGroups : groupIdsFromNode;

  const protocolSettings =
    node && typeof node.protocol_settings === "object"
      ? node.protocol_settings
      : {};
  const certConfig =
    node && typeof node.cert_config === "object" && node.cert_config !== null
      ? node.cert_config
      : {};
  const tlsSettings =
    protocolSettings && typeof protocolSettings.tls_settings === "object"
      ? protocolSettings.tls_settings
      : {};
  const realitySettings =
    protocolSettings && typeof protocolSettings.reality_settings === "object"
      ? protocolSettings.reality_settings
      : {};
  const hysteriaTls =
    protocolSettings && typeof protocolSettings.tls === "object"
      ? protocolSettings.tls
      : {};
  const echSettings = normalizeEchSettings(tlsSettings, hysteriaTls);
  const hysteriaBandwidth =
    protocolSettings && typeof protocolSettings.bandwidth === "object"
      ? protocolSettings.bandwidth
      : {};
  const tuicAlpn =
    protocolSettings && Array.isArray(protocolSettings.alpn)
      ? protocolSettings.alpn
      : [];
  const tlsValue = protocolSettings?.tls;
  const tlsEnabled =
    tlsValue === 1 ||
    tlsValue === "1" ||
    tlsValue === true ||
    tlsValue === "true";
  const realityEnabled = tlsValue === 2 || tlsValue === "2";
  const cipher = String(protocolSettings?.cipher || "").trim();
  const rawPlugin = String(protocolSettings?.plugin || "").trim();
  const plugin = rawPlugin === "obfs" ? "simple-obfs" : rawPlugin;
  const pluginOpts = String(protocolSettings?.plugin_opts || "").trim();

  return {
    id: Number(node.id ?? 0),
    code: node.code || null,
    parentId: node.parent_id,
    name: node.name || `节点 ${index + 1}`,
    type: String(node.type || "--").toUpperCase(),
    show: resolveNodeShow(node),
    host: node.host,
    listen: node.listen || "0.0.0.0",
    port: node.port,
    serverPort: node.server_port,
    encryption: cipher || "aes-128-gcm",
    plugin: plugin || "None",
    pluginOpts,
    tls: tlsEnabled ? "tls" : "none",
    transportProtocol: String(
      protocolSettings?.transport || protocolSettings?.network || "",
    ).toLowerCase(),
    transportConfig:
      (typeof (protocolSettings?.network_settings || protocolSettings?.transport_config) === "object" && (protocolSettings?.network_settings || protocolSettings?.transport_config) !== null)
        ? JSON.stringify((protocolSettings?.network_settings || protocolSettings?.transport_config), null, 2)
        : String(protocolSettings?.network_settings || protocolSettings?.transport_config || ""),
    // REALITY(tls=2) 节点表单 SNI 必须与实际生效字段同源（reality_settings），
    // 否则残留的 tls_settings.server_name 会在编辑回传时被钉进握手域名
    sni: realityEnabled
      ? String(realitySettings?.server_name || tlsSettings?.server_name || "")
      : tlsSettings?.server_name ||
        realitySettings?.server_name ||
        hysteriaTls?.server_name ||
        protocolSettings?.server_name ||
        "",
    allowInsecure: Boolean(
      tlsSettings?.allow_insecure ??
        realitySettings?.allow_insecure ??
        hysteriaTls?.allow_insecure ??
        protocolSettings?.allow_insecure,
    ),
    hysteriaVersion:
      protocolSettings?.version !== undefined
        ? `v${Number(protocolSettings.version) || 2}`
        : "v2",
    hysteriaObfs: Boolean(protocolSettings?.obfs?.open),
    hysteriaUpMbps:
      hysteriaBandwidth?.up === undefined || hysteriaBandwidth?.up === null
        ? null
        : Number(hysteriaBandwidth.up),
    hysteriaDownMbps:
      hysteriaBandwidth?.down === undefined || hysteriaBandwidth?.down === null
        ? null
        : Number(hysteriaBandwidth.down),
    hysteriaHopInterval:
      protocolSettings?.hop_interval === undefined ||
      protocolSettings?.hop_interval === null
        ? null
        : Number(protocolSettings.hop_interval),
    tuicVersion:
      protocolSettings?.version !== undefined
        ? `v${Number(protocolSettings.version) || 5}`
        : "v5",
    // sing-quic 只认 bbr/cubic/new_reno；历史入库的 "newreno" 会让节点 inbound 起不来
    tuicCongestionControl: String(
      protocolSettings?.congestion_control || "bbr",
    )
      .toLowerCase()
      .replace(/^newreno$/, "new_reno"),
    tuicAlpn: tuicAlpn
      .map(function mapTuicAlpn(alpn) {
        return String(alpn || "").trim();
      })
      .filter(Boolean),
    tuicUdpRelayMode: String(
      protocolSettings?.udp_relay_mode || "native",
    ).toLowerCase(),
    mieruBandwidth: String(protocolSettings?.multiplexing || "low").toLowerCase(),
    // anytls 无 Reality 通道（tls=2 从未能过后端校验入库），恒为 tls
    anytlsSecurity: "tls",
    anytlsPaddingScheme: Array.isArray(protocolSettings?.padding_scheme)
      ? protocolSettings.padding_scheme.join("\n")
      : "stop=8\n0=30-30\n1=100-400\n2=400-500,c,500-1000,c,500-1000,c,500-1000,c,500-1000\n3=9-9,500-1000\n4=500-1000\n5=500-1000\n6=500-1000\n7=500-1000",
    anytlsAlpn: String(protocolSettings?.alpn || ""),
    ...echSettings,
    vlessSecurity: String(
      protocolSettings?.security ||
        (realityEnabled ? "reality" : tlsEnabled ? "tls" : "none"),
    ),
    vlessFlow: String(protocolSettings?.flow || "none"),
    vlessEncryption:
      protocolSettings?.encryption === undefined
        ? null
        : protocolSettings.encryption,
    vlessEncMode: String(protocolSettings?.encryption_settings?.mode || ""),
    vlessEncRtt: String(protocolSettings?.encryption_settings?.rtt || ""),
    // 提交/存储/下发翻译的源键都是 ticket_time（下发给节点时才翻成 ticket）
    vlessEncTicket: String(
      protocolSettings?.encryption_settings?.ticket_time ||
        protocolSettings?.encryption_settings?.ticket ||
        "",
    ),
    vlessEncServerPadding: String(
      protocolSettings?.encryption_settings?.server_padding || "",
    ),
    vlessEncClientPadding: String(
      protocolSettings?.encryption_settings?.client_padding || "",
    ),
    vlessEncPrivateKey: String(
      protocolSettings?.encryption_settings?.private_key || "",
    ),
    vlessEncPassword: String(
      protocolSettings?.encryption_settings?.password || "",
    ),
    vlessRealityDest: String(realitySettings?.server_name || ""),
    vlessRealityPort:
      realitySettings?.server_port === undefined ||
      realitySettings?.server_port === null
        ? ""
        : String(realitySettings.server_port),
    vlessRealityPrivateKey: String(realitySettings?.private_key || ""),
    vlessRealityPublicKey: String(realitySettings?.public_key || ""),
    vlessRealityShortId: String(realitySettings?.short_id || ""),
    vlessRealityFingerprint: String(
      realitySettings?.fingerprint || protocolSettings?.utls?.fingerprint || "",
    ),
    certMode: String(certConfig?.cert_mode || ""),
    certRejectUnknownSni: Boolean(certConfig?.reject_unknown_sni),
    // 下发链路读取的键名是 cert_file/key_file/provider；旧键名兜底以兼容历史入库数据
    certPath: String(certConfig?.cert_file || certConfig?.cert_path || ""),
    keyPath: String(certConfig?.key_file || certConfig?.key_path || ""),
    certDnsProvider: String(certConfig?.provider || certConfig?.dns_provider || ""),
    certDnsEnv: String(certConfig?.dns_env || ""),
    certPinnedPeerCertSha256: String(
      certConfig?.pinned_peer_cert_sha256 ||
        tlsSettings?.pinned_peer_cert_sha256 ||
        "",
    ),
    certPinnedPublicKeySha256: String(
      certConfig?.pinned_public_key_sha256 ||
        tlsSettings?.pinned_public_key_sha256 ||
        "",
    ),
    // 保存时展开合并用：tls_cert/tls_key/pinned_* 等未映射键不得因整对象替换而丢失
    rawCertConfig:
      node && typeof node.cert_config === "object" && node.cert_config !== null
        ? node.cert_config
        : null,
    // 编辑保存回传用：后端模型按白名单整体重建 protocol_settings，缺失键会被重置
    rawProtocolSettings:
      node &&
      typeof node.protocol_settings === "object" &&
      node.protocol_settings !== null
        ? node.protocol_settings
        : null,
    // 列表接口对私钥脱敏后以 tls_key_set 布尔占位（旧后端兜底读 tls_key 本体）
    certTlsKeySet: Boolean(certConfig?.tls_key_set ?? certConfig?.tls_key),
    rate: formatNodeRate(node.rate),
    status,
    onlineUsers,
    runtime: normalizeNodeRuntime(node),
    priority: Number(node.sort || index + 1),
    groupIds,
    groupNames: groupTags,
    groupPairs,
    rawTags: Array.isArray(node.tags)
      ? node.tags
          .map(function mapTag(tag) {
            return String(tag || "").trim();
          })
          .filter(Boolean)
      : [],
    tags: [
      String(node.type || "").toUpperCase(),
      ...groupTags,
      node.parent_id ? "子节点" : "主节点",
    ].filter(Boolean),
    availableStatus: Number(node.available_status ?? 0),
    online: Boolean(node.online || node.is_online),
    lastPushAt: formatRelativeTime(node.last_push_at),
    cacheKey: node.cache_key || "--",
    routeIds: Array.isArray(node.route_ids)
      ? node.route_ids.map(function mapRouteId(id) { return String(id); })
      : node.route_id
        ? [String(node.route_id)]
        : [],
    children: Array.isArray(node.children)
      ? node.children.map(function mapChild(child) {
          return {
            id: String(child?.id || "").trim(),
            name: String(child?.name || child?.remarks || child?.id || "").trim(),
          };
        })
      : [],
  };
}

function normalizeManagedNodeGroup(group, index) {
  return {
    id: String(group?.id || index + 1),
    name: group?.name || `权限组 ${index + 1}`,
    usersCount: Number(group?.users_count ?? 0),
    serverCount: Number(group?.server_count ?? 0),
    detailsAvailable: Array.isArray(group?.nodes) && Array.isArray(group?.plans),
    visibleServerCount: Number(group?.visible_server_count ?? 0),
    pricingPlanCount: Number(group?.pricing_plan_count ?? 0),
    nodes: Array.isArray(group?.nodes) ? group.nodes.map(node => ({
      id: String(node.id),
      name: String(node.name || `节点 #${node.id}`),
      type: String(node.type || '').toUpperCase(),
      show: resolveNodeShow(node),
      rate: formatNodeRate(node.rate),
    })) : [],
    plans: Array.isArray(group?.plans) ? group.plans.map(plan => ({
      id: String(plan.id),
      name: String(plan.name || `套餐 #${plan.id}`),
      mode: String(plan.mode || ''),
      label: String(plan.label || ''),
      price: Number(plan.price || 0),
      show: resolveNodeShow(plan),
      sell: plan.sell === true || plan.sell === 1 || plan.sell === '1',
    })) : [],
    createdAt: formatTimestamp(group?.created_at),
    updatedAt: formatTimestamp(group?.updated_at),
  };
}

function normalizeManagedNodeRoute(route, index) {
  const remark = String(route?.remarks || "").trim();
  const matchArr = Array.isArray(route?.match) ? route.match : [];
  const action = String(route?.action || "block");
  const actionValue = route?.action_value || "";

  const ACTION_LABELS = {
    block: '禁止访问(域名目标)',
    block_ip: '禁止访问(IP目标)',
    block_port: '禁止访问(端口目标)',
    protocol: '禁止访问(协议)',
    direct: '直接连接',
    dns: '指定DNS服务器进行解析',
    proxy: '代理访问',
    route: '指定出站服务器(域名目标)',
    route_ip: '指定出站服务器(IP目标)',
    default_out: '自定义默认出站',
  };

  let actionDisplayValue = '';
  if (action === 'dns' && actionValue) {
    actionDisplayValue = `DNS: ${actionValue}`;
  } else if (actionValue) {
    actionDisplayValue = actionValue;
  } else {
    actionDisplayValue = ACTION_LABELS[action] || action;
  }

  return {
    id: String(route?.id || index + 1),
    remarks: remark || `路由组 ${index + 1}`,
    action,
    actionLabel: ACTION_LABELS[action] || action,
    actionValue,
    actionDisplayValue,
    match: matchArr,
    matchCount: matchArr.length,
    updatedAt: formatTimestamp(route?.updated_at),
  };
}

export async function fetchManagedNodes(options = {}) {
  const page = Number(options.page || 1);
  const limit = Number(options.limit || 10);
  const type = options.type && options.type !== "all" ? options.type : "";
  const word = String(options.word || "").trim();
  const status =
    options.status && options.status !== "all" ? options.status : "";
  const apiUrl = buildDashboardApiUrl("server/manage/getNodes", [
    ["page", page],
    ["limit", limit],
    ["type", type],
    ["word", word],
    ["status", status],
  ]);
  const payload = await requestDashboardApi(apiUrl);
  const rawData = payload?.data ?? {};
  const listSource = Array.isArray(rawData?.data)
    ? rawData.data
    : Array.isArray(rawData?.list)
      ? rawData.list
      : Array.isArray(rawData)
        ? rawData
        : [];

  const total = Number(rawData?.total ?? payload?.total ?? 0);
  const currentPage = Number(rawData?.page ?? rawData?.current_page ?? page);
  const perPage = Number(rawData?.per_page ?? rawData?.limit ?? limit);

  return {
    list: listSource.map(function mapNode(node, index) {
      return normalizeManagedNode(node, index);
    }),
    pagination: {
      page: currentPage,
      limit: perPage,
      total: total,
    },
  };
}

export async function fetchManagedNodeGroups({ includeDetails = false } = {}) {
  const apiUrl = buildDashboardApiUrl("server/group/fetch", includeDetails ? [["include_details", 1]] : []);
  const payload = await requestDashboardApi(apiUrl);
  const list = Array.isArray(payload?.data) ? payload.data : [];

  return list.map(function mapGroup(group, index) {
    return normalizeManagedNodeGroup(group, index);
  });
}

export async function fetchManagedNodeRoutes() {
  const apiUrl = buildDashboardApiUrl("server/route/fetch");
  const payload = await requestDashboardApi(apiUrl);
  const list = Array.isArray(payload?.data) ? payload.data : [];

  return list.map(function mapRoute(route, index) {
    return normalizeManagedNodeRoute(route, index);
  });
}

async function requestManagedNodeAction(path, payload) {
  const apiUrl = buildDashboardApiUrl(path);
  return requestDashboardMutation(apiUrl, payload);
}

export async function deleteManagedNode(id) {
  return requestManagedNodeAction("server/manage/drop", {
    id: Number(id) ?? 0,
  });
}

export async function copyManagedNode(id) {
  return requestManagedNodeAction("server/manage/copy", {
    id: Number(id) ?? 0,
  });
}

export async function updateManagedNodeShow(id, show) {
  return requestManagedNodeAction("server/manage/update", {
    id: Number(id) ?? 0,
    show: Number(show ? 1 : 0),
  });
}

function normalizeRateTimeRanges(rateTimeRanges) {
  if (!Array.isArray(rateTimeRanges)) {
    return [];
  }

  return rateTimeRanges.map(function mapRateRule(rule) {
    return {
      start: String(rule?.startTime || rule?.start || "00:00"),
      end: String(rule?.endTime || rule?.end || "23:59"),
      rate: String(rule?.rate || 1),
    };
  });
}

export async function saveManagedNode(payload = {}) {
  const apiUrl = buildDashboardApiUrl("server/manage/save");
  const protocolSettings =
    payload.protocolSettings && typeof payload.protocolSettings === "object"
      ? payload.protocolSettings
      : {
          cipher: String(payload.cipher || "aes-128-gcm"),
          plugin: String(payload.plugin || ""),
          plugin_opts: String(payload.pluginOpts || ""),
          client_fingerprint: String(payload.clientFingerprint || "chrome"),
        };
  const requestBody = {
    id: (payload.id !== null && payload.id !== undefined && Number(payload.id) > 0)
      ? Number(payload.id)
      : null,
    specific_key: payload.specificKey ?? null,
    code: payload.code || "",
    show: Boolean(payload.show),
    name: String(payload.name || "").trim(),
    rate: String(payload.rate || "1"),
    rate_time_enable: Boolean(payload.rateTimeEnable),
    rate_time_ranges: normalizeRateTimeRanges(payload.rateTimeRanges),
    tags: Array.isArray(payload.tags) ? payload.tags : [],
    excludes: Array.isArray(payload.excludes) ? payload.excludes : [],
    ips: Array.isArray(payload.ips) ? payload.ips : [],
    group_ids: Array.isArray(payload.groupIds)
      ? payload.groupIds.map(function mapGroupId(groupId) {
          return String(groupId);
        })
      : [],
    host: String(payload.host || "").trim(),
    listen: String(payload.listen || "").trim() || "0.0.0.0",
    port: String(payload.port || "").trim(),
    server_port: String(payload.serverPort || "").trim(),
    parent_id: String(payload.parentId || "0"),
    route_ids: Array.isArray(payload.routeIds)
      ? payload.routeIds.map(function mapRouteId(routeId) {
          return String(routeId);
        })
      : [],
    protocol_settings: protocolSettings,
    children: Array.isArray(payload.children)
      ? payload.children.map(function mapChildId(childId) {
          return Number(childId);
        }).filter(Boolean)
      : [],
    type: String(payload.type || "shadowsocks"),
  };

  // cert_config 缺省时必须整键省略：后端 validated() 只排除"缺键"，
  // 提交 null / 空对象 / 空 cert_mode 都会把库里已存的证书与指纹整列清掉，
  // 且 remote 模式的证书不可等价重建（换指纹 = 已发订阅全部失效）。
  if (
    payload.certConfig &&
    typeof payload.certConfig === "object" &&
    typeof payload.certConfig.cert_mode === "string" &&
    payload.certConfig.cert_mode.trim() !== ""
  ) {
    requestBody.cert_config = payload.certConfig;
  }

  return requestDashboardMutation(apiUrl, requestBody);
}

export async function sortManagedNodes(ids) {
  const payload = ids.map(function mapId(id, index) {
    return { id: Number(id), order: index };
  });
  const apiUrl = buildDashboardApiUrl("server/manage/sort");
  return requestDashboardMutation(apiUrl, payload);
}

export async function saveManagedNodeGroup(data) {
  const apiUrl = buildDashboardApiUrl("server/group/save");
  return requestDashboardMutation(apiUrl, data);
}

export async function deleteManagedNodeGroup(id) {
  return requestManagedNodeAction("server/group/drop", {
    id: Number(id ?? 0),
  });
}

export async function saveManagedNodeRoute(data) {
  const apiUrl = buildDashboardApiUrl("server/route/save");
  return requestDashboardMutation(apiUrl, data);
}

export async function deleteManagedNodeRoute(id) {
  return requestManagedNodeAction("server/route/drop", {
    id: Number(id ?? 0),
  });
}
