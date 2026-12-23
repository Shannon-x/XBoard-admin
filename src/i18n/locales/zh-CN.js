export default {
  app: {
    brand: 'XBoard',
    console: '管理控制台',
    adminFallback: '管理员',
    language: '语言',
    languages: {
      zhCN: '简体中文',
    },
    eyebrow: {
      login: '登录',
      dashboard: '管理后台',
      business: '业务模块',
      userCenter: '用户中心',
      system: '系统管理',
      support: '用户支持',
      content: '内容运营',
    },
    status: {
      servicesHealthy: '系统运行正常 · 队列与支付服务在线',
    },
  },
  routes: {
    login: {
      title: '登录',
      eyebrow: '登录',
    },
    dashboard: {
      title: '仪表盘',
      eyebrow: '管理后台',
    },
    plans: {
      title: '套餐管理',
      eyebrow: '业务模块',
    },
    orders: {
      title: '订单管理',
      eyebrow: '业务模块',
    },
    users: {
      title: '用户管理',
      eyebrow: '用户中心',
    },
    nodes: {
      title: '节点管理',
      eyebrow: '系统管理',
    },
    nodeGroups: {
      title: '权限组管理',
      eyebrow: '节点管理',
    },
    nodeRoutes: {
      title: '路由管理',
      eyebrow: '节点管理',
    },
    plugins: {
      title: '插件管理',
      eyebrow: '系统管理',
    },
    tickets: {
      title: '工单管理',
      eyebrow: '用户支持',
    },
    withdrawals: {
      title: '佣金提现',
      eyebrow: '用户支持',
    },
    periodCommission: {
      title: '周期返佣申请',
      eyebrow: '用户支持',
    },
    notices: {
      title: '公告管理',
      eyebrow: '内容运营',
    },
    settings: {
      title: '系统设置',
      eyebrow: '系统管理',
    },
    coupons: {
      title: '优惠券管理',
      eyebrow: '营销工具',
    },
    giftcards: {
      title: '礼品卡管理',
      eyebrow: '营销工具',
    },
    knowledge: {
      title: '知识库管理',
      eyebrow: '内容运营',
    },
    payment: {
      title: '支付管理',
      eyebrow: '系统管理',
    },
    logs: {
      title: '系统日志',
      eyebrow: '系统管理',
    },
    themeConfig: {
      title: '主题配置',
      eyebrow: '系统管理',
    },
    billingDocuments: {
      title: '账单与收据',
      eyebrow: '财务管理',
    },
    refunds: {
      title: '自助退款',
      eyebrow: '财务管理',
    },
    accountDeletions: {
      title: '账号注销',
      eyebrow: '用户管理',
    },
    bans: {
      title: '封禁与申诉',
      eyebrow: '用户管理',
    },
    recharges: {
      title: '充值记录',
      eyebrow: '财务管理',
    },
    security: {
      title: '账号安全',
      eyebrow: '系统管理',
    },
    mailDelivery: {
      title: '邮件投递',
      eyebrow: '财务管理',
    },
    accessLogs: {
      title: '用户访问记录',
      eyebrow: '用户管理',
    },
    abuseAlerts: {
      title: '滥用预警',
      eyebrow: '用户管理',
    },
    accessStats: {
      title: '访问分析',
      eyebrow: '用户管理',
    },
    nodeTraffic: {
      title: '节点流量',
      eyebrow: '节点管理',
    },
    aiAssistant: {
      title: 'AI 助手',
      eyebrow: '用户管理',
    },
  },
  themeConfigPage: {
    sectionTitle: '主题配置',
    sectionDescription: '配置前端主题、背景、自定义样式等。',
    saveButton: '保存配置',
    fields: {
      theme: '前端主题',
      themePlaceholder: '主题名称（留空使用默认）',
      bgUrl: '背景图片 URL',
      adminPath: '管理员面板路径',
      customHtml: '自定义 HTML',
      customHtmlPlaceholder: '插入到页面中的自定义 HTML',
      customCss: '自定义 CSS',
      customCssPlaceholder: '自定义 CSS 样式',
    },
    messages: {
      loadFailed: '加载主题配置失败',
      saveSuccess: '主题配置已保存',
      saveFailed: '保存失败',
    },
  },
  nodeGroupsPage: {
    sectionTitle: '权限组管理',
    sectionDescription: '管理节点权限组：用于把多组节点绑定到不同套餐。',
    addButton: '添加权限组',
    editTitle: '编辑权限组',
    createTitle: '新建权限组',
    fields: {
      name: '组名称',
      nameRequired: '请输入组名称',
      memberCount: '成员节点',
    },
    actions: {
      edit: '编辑',
      delete: '删除',
    },
    messages: {
      createSuccess: '权限组已创建',
      updateSuccess: '权限组已更新',
      deleteSuccess: '权限组已删除',
      deleteFailed: '删除失败',
      saveFailed: '保存失败',
      deleteConfirm: '确定要删除权限组「{name}」吗？',
      deleteConfirmTitle: '删除权限组',
    },
  },
  nodeRoutesPage: {
    sectionTitle: '路由管理',
    sectionDescription: '配置节点出站路由策略。',
    addButton: '添加路由',
    editTitle: '编辑路由',
    createTitle: '新建路由',
    fields: {
      remarks: '备注',
      remarksRequired: '请输入备注',
      match: '匹配规则',
      action: '处理动作',
      actionValue: '动作参数',
    },
    actions: {
      edit: '编辑',
      delete: '删除',
    },
    messages: {
      createSuccess: '路由已创建',
      updateSuccess: '路由已更新',
      deleteSuccess: '路由已删除',
      deleteFailed: '删除失败',
      saveFailed: '保存失败',
      invalidJson: '动作参数不是合法 JSON',
      deleteConfirm: '确定要删除路由「{name}」吗？',
      deleteConfirmTitle: '删除路由',
    },
  },
  nav: {
    overview: '总览',
    system: '系统管理',
    business: '业务模块',
    dashboard: '仪表盘',
    notices: '公告管理',
    settings: '系统设置',
    security: '账号安全',
    nodes: '节点管理',
    plugins: '插件管理',
    plans: '套餐管理',
    orders: '订单管理',
    users: '用户管理',
    tickets: '工单管理',
    withdrawals: '佣金提现',
    periodCommission: '周期返佣申请',
    coupons: '优惠券管理',
    giftcards: '礼品卡管理',
    knowledge: '知识库',
    payment: '支付管理',
    logs: '系统日志',
    finance: '财务管理',
    billingDocuments: '账单与收据',
    refunds: '自助退款',
    accountDeletions: '账号注销',
    bans: '封禁与申诉',
    recharges: '充值记录',
    mailDelivery: '邮件投递',
    aiAssistant: 'AI 助手',
    accessLogs: '访问记录',
    accessStats: '访问分析',
    abuseAlerts: '滥用预警',
    nodeTraffic: '节点流量',
  },
  auth: {
    login: '登录',
    loginSubtitle: '请输入您的邮箱和密码登录系统',
    email: '邮箱地址',
    emailPlaceholder: '请输入邮箱',
    password: '密码',
    passwordPlaceholder: '请输入密码',
    forgotPassword: '忘记密码？',
    loginSuccess: '登录成功，正在进入后台',
    loginFailed: '登录失败，请稍后重试',
    logout: '退出登录',
    loginRules: {
      emailRequired: '请输入邮箱地址',
      emailInvalid: '请输入正确的邮箱格式',
      passwordRequired: '请输入密码',
    },
    twoFactor: {
      loginHint: '后台登录需要验证器（两步验证）',
      verifyTitle: '两步验证',
      verifySubtitle: '打开手机上的验证器 App，输入显示的 6 位验证码',
      recoverySubtitle: '输入一个未使用过的恢复码（用过即作废）',
      codeLabel: '验证码',
      codePlaceholder: '6 位数字',
      recoveryLabel: '恢复码',
      recoveryPlaceholder: '例如 abcde-fghjk',
      verifyAction: '验证并进入后台',
      backToPassword: '返回重新输入密码',
      useRecovery: '手机不在身边？使用恢复码',
      useAuthenticator: '改用验证器验证码',
      codeInvalid: '验证码不正确',
      recoveryUsed: '已用恢复码登录，还剩 {count} 个；建议尽快到「账号安全」重新生成',
      setupTitle: '首次登录：绑定验证器',
      setupSubtitle: '为防止密码被撞库、钓鱼后直接进入后台，管理员账号必须绑定两步验证。整个过程约一分钟。',
      setupFailed: '无法开始绑定，请重新登录',
      qrAlt: '两步验证二维码',
      setupStep1: '在手机上安装任意验证器 App（Google Authenticator、Microsoft Authenticator、Authy、1Password 都可以），扫描这个二维码。',
      setupStep2: '扫不了码就手动添加，密钥：',
      copySecret: '复制密钥',
      setupStep3: '输入验证器里显示的 6 位数字完成绑定。',
      setupAction: '完成绑定',
      recoveryTitle: '保存恢复码',
      recoveryIntro: '手机丢失或换机时，用下面任意一个恢复码代替验证码登录。每个只能用一次，这组码只显示这一次。',
      recoveryWarning: '请把恢复码保存到密码管理器或打印收好。恢复码用完又没有手机时，只能在服务器上用命令解除绑定。',
      recoveryAck: '我已妥善保存这些恢复码',
      copyAll: '复制全部',
      download: '下载 txt',
      recoveryCopied: '恢复码已复制',
      recoveryCopyFailed: '复制失败',
      recoveryFileTitle: '管理后台两步验证恢复码',
      enterPanel: '进入后台',
      enrolled: '两步验证已启用，欢迎进入后台',
    },
  },
  search: {
    placeholder: '搜索模块 / 用户 / 订单',
  },
  dashboard: {
    statsError: '仪表盘统计接口加载失败，当前显示默认占位数据',
    incomeError: '收入概览接口加载失败，当前显示空图表占位',
    nodeTrafficError: '节点流量排行接口加载失败，当前显示空状态占位',
    userTrafficError: '用户流量排行接口加载失败，当前显示空状态占位',
    queueError: '队列状态接口加载失败，当前显示默认占位数据',
    systemError: '系统状态接口加载失败，当前显示默认占位数据',
  },
  metrics: {
    trend: {
      up: '上升',
      down: '下降',
      flat: '稳定',
    },
  },
  income: {
    metricAmount: '金额',
    metricAmountHint: '收入',
    metricCount: '数量',
    metricCountHint: '订单',
    range: {
      last7Days: '最近7天',
      last30Days: '最近30天',
      last90Days: '最近90天',
      last180Days: '最近180天',
      lastYear: '最近一年',
      custom: '自定义范围',
    },
    customRangeLabel: '自定义范围',
    countUnit: '笔',
  },
  traffic: {
    nodeTitle: '节点流量排行',
    userTitle: '用户流量排行',
    nodeDescription: '按当前时间范围统计节点消耗流量',
    userDescription: '按当前时间范围统计用户消耗流量',
    emptyNode: '暂无节点流量排行数据',
    emptyUser: '暂无用户流量排行数据',
    updatedAt: '更新于 {time}',
    topLabel: 'Top {count}',
    previousLabel: '昨日 {value}',
    previousLabel_today: '昨日 {value}',
    previousLabel_7d: '前7天 {value}',
    previousLabel_30d: '前30天 {value}',
  },
  queue: {
    statusTitle: '队列状态',
    statusDescription: '展示队列整体吞吐、失败任务与工作进程状态。',
    jobsPerMinute: '每分钟任务',
    recentJobs: '近期任务',
    failedJobs: '失败任务',
    failedPeriodJobs: '近周期失败',
    pausedMaster: '暂停 Master',
    activeProcesses: '活跃进程',
    jobDetailTitle: '作业详情',
    jobDetailDescription: '展示最耗时队列、吞吐最高队列以及等待任务信息。',
    maxRuntimeQueue: '运行时间最长队列',
    maxThroughputQueue: '吞吐最高队列',
    onlineSyncWait: 'online_sync 等待数',
    recentPeriodJobs: '近周期任务数',
  },
  system: {
    logTitle: '系统日志',
    logDescription: '展示调度器、Horizon 状态与日志级别分布。',
    schedule: 'Schedule {status}',
    horizon: 'Horizon {status}',
    info: '信息',
    warning: '警告',
    error: '错误',
    totalLogs: '总日志数',
    lastSchedule: '最近调度',
  },
  userInfo: {
    title: '当前用户信息',
    description: '基于 /api/v2/user/info 接口展示当前登录管理员的账户状态。',
    avatarAlt: 'User avatar',
    planMeta: '套餐 {plan} · 佣金比例 {rate}',
    balance: '账户余额',
    commissionBalance: '佣金余额',
    totalTraffic: '总流量',
    expireAt: '到期时间',
    lastLogin: '最近登录',
    createdAt: '注册时间',
    telegramId: 'Telegram ID',
    remindExpire: '到期提醒',
    remindTraffic: '流量提醒',
    uuid: 'UUID',
    status: {
      on: '开启',
      off: '关闭',
    },
  },
  plans: {
    title: '套餐列表',
    description: '集中展示套餐价格、周期与销售状态，方便继续拆出新增/编辑弹窗。',
    create: '新建套餐',
    columns: {
      name: '套餐名称',
      transfer: '流量',
      price: '价格',
      cycle: '周期',
      status: '状态',
    },
  },
  orders: {
    title: '订单列表',
    description: '还原后台常见订单列表视图，保留用户、套餐、渠道与支付状态等核心字段。',
    filter: '筛选订单',
    export: '导出对账',
    columns: {
      orderNo: '订单号',
      userEmail: '用户邮箱',
      plan: '套餐',
      amount: '金额',
      gateway: '渠道',
      status: '状态',
    },
  },
  systemSettings: {
    title: '系统设置',
    description: '管理系统核心配置，包括站点、安全、订阅等基础参数。',
    actions: {
      save: '保存设置',
      testMail: '发送测试邮件',
    },
    panel: {
      fieldCount: '配置项',
      status: '接入状态',
      previous: '上一项',
      next: '下一项',
      first: '已是第一项',
      last: '已是最后一项',
    },
    badges: {
      live: '已接入',
      planned: '待接入',
    },
    groups: {
      site: {
        title: '站点设置',
        description: '配置站点基本信息，包括站点名称、描述、货币单位等核心设置。',
      },
      security: {
        title: '安全设置',
        description: '管理站点安全策略与注册入口，对外访问策略在这里集中控制。',
      },
      subscription: {
        title: '订阅设置',
        description: '管理用户订阅相关配置，包括可订阅线路状态、更新频率、流量统计等设置。',
      },
      invite: {
        title: '邀请&佣金设置',
        description: '邀请注册、佣金和提现设置。',
      },
      node: {
        title: '节点配置',
        description: '配置节点通信和同步设置，包括通信密钥、轮询间隔、负载均衡等高级选项。',
      },
      mail: {
        title: '邮件设置',
        description: '配置系统邮件服务，用于发送验证邮件、密码重置、通知等邮件，支持多种 SMTP 服务商。',
      },
      telegram: {
        title: 'Telegram 设置',
        description: '配置 Telegram 机器人功能，实现用户通知、账户绑定、指令交互等自动化服务。',
      },
      app: {
        title: 'APP 设置',
        description: '管理移动应用程序相关配置，包括 API 接口、版本控制、推送通知等功能设置。',
      },
      subscribeTemplate: {
        title: '订阅模板',
        description: '配置各个客户端的订阅模板。',
      },
      recharge: {
        title: '余额充值',
        description: '用户在面板里给余额充值，之后买套餐、续费、加购时余额自动抵扣。充值单与订单共用支付方式、回调和付款核验；充值记录在「充值记录」页面查看，网关没回调的可以手动确认到账。',
      },
      mcp: {
        title: 'AI 助手',
        description: '客户在面板「AI 助手」页（账号设置里有入口）照着教程把自己的 AI 连上：ChatGPT（含 Dots）、Claude、Grok 网页版走一键授权，填接入地址后跳到本站授权页点「允许」即可；OpenClaw、Hermes Agent、DeepSeek Harness 等自己装的智能体在页面上生成令牌填进配置。连上后 AI 能替他查流量、到期、订单，并按他的话下单、买流量、重置流量、开关自动续费、提交工单、提现佣金、把佣金转进余额。钱始终由客户本人在免登录付款链接里付；提现只能打到客户在邀请页填过的收款地址（AI 填不了新地址），提现工单里会注明「由客户的 AI 助手代为提交」。AI 只能操作客户自己的账户，不能登录面板、改密码、改邮箱，也拿不到订阅链接；客户随时可以在页面上断开。每次调用都记审计。节日优惠：写进公告里的优惠码，AI 会在客户购买、续费时主动推荐并自动填上；只在后台启用、没写进公告的码不会被推荐。',
      },
      payg: {
        title: '上网按量',
        description: '按 GB 付费的上网套餐：用户先买一份流量（钱包），用完再充，同一按量套餐再买会叠加流量、已用不清零。这里设置哪些套餐算按量、月度保底、首充与档位赠送、自动补充。按量套餐本身（单价、权限组、三网是否包含）在套餐管理里配置。',
      },
      billing: {
        title: '收据与账单',
        description: '付款后自动寄送收据 PDF，到期前寄送续费账单；到期后的暂停提醒与召回邮件也在这里开关。所有文档都会留档，可在「账单与收据」页面查看与重发；每份只存约 2 KB 的内容快照，下载时按快照现生成 PDF。',
      },
      ticketWorkflow: {
        title: '工单分类',
        description: '控制用户前端的工单分类与「功能建议 / 意见反馈」入口。隐藏的分类不再出现在新建工单的选项里，已有工单不受影响。',
      },
      accessLog: {
        title: '用户访问记录',
        description: 'Rust 节点按连接记下每个用户访问的目标、端口、客户端 IP 和上下行流量，每隔几分钟打包上传，面板写进 S3 兼容存储，库里只放索引和每日汇总。在「访问记录」页按用户查询和导出。Go 版 V2bX 节点不受影响。开启前请在服务条款里告知用户。',
      },
      abuse: {
        title: '滥用预警',
        description: '面板每 5 分钟检查一次，发现疑似滥用的账号就在「滥用预警」页记一条并发通知。只预警，不会自动封禁或限速。下面每条判定的阈值填 0 表示不看这一条。默认阈值是估的，建议先打开预警、关掉两个通知开关跑几天，在预警页的「规则与试算」里看各阈值会命中多少用户，调好再开通知。扫描、垃圾邮件、BT、高频连接、名单网站、多账号同源、挂机和「一天内的来源网段」来自访问记录，只覆盖 Rust 节点，并且要先开启用户访问记录。最下面可以给某个套餐单独设阈值、让某个节点不参与某几条规则。',
      },
      ticketAttachment: {
        title: '工单附件',
        description: '用户与客服在工单里互发截图 / 文件。支持剪贴板粘贴与拖拽上传，存储可选本地或 S3 兼容对象存储，并按保留期自动清理。',
      },
    },
    fields: {
      ticketFeedbackEnable: {
        label: '开放建议与反馈',
        description: '开启后用户可以提交「功能建议 / 意见与体验」类工单，管理员可标记处理状态并反馈进展。',
      },
      ticketCategoryHidden: {
        label: '隐藏的工单分类',
        description: '勾选的分类不会出现在用户新建工单的选项中；「其他」始终保留，提现相关工单由系统自动归类。',
      },
      billingReceiptEnable: {
        label: '付款后寄送收据',
        description: '订单支付成功并开通后，向用户邮箱寄送一份带 PDF 附件的收据。',
      },
      billingInvoiceEnable: {
        label: '到期前寄送续费账单',
        description: '订阅到期前寄送续费账单 PDF，并附上可选的其他套餐；开启自动续费且余额充足的用户只收第一封。',
      },
      billingInvoiceDays: {
        label: '提前天数',
        description: '到期前多少天寄送第一封续费账单（0–30）；到期前 24 小时会再寄送一封提醒。',
      },
      billingPayLinkEnable: {
        label: '邮件里直接付款',
        description: '账单邮件和 PDF 里的「立即付款」按钮打开免登录付款页：不用密码，只能支付这一张账单，余额会自动抵扣。关闭后按钮改为跳转到需要登录的续费页。',
      },
      billingPayLinkDays: {
        label: '到期后仍可付款的天数',
        description: '订阅到期后，付款链接还能继续用多少天（0–30，0 = 到期即失效）。到期当天的「服务已暂停」邮件在这段时间里也会用同一个付款链接。',
      },
      billingExpiredEnable: {
        label: '到期后寄送暂停提醒',
        description: '订阅到期两天内仍未续费的用户会收到一封「服务已暂停」邮件，附带续费入口。',
      },
      billingWinbackEnable: {
        label: '流失召回邮件',
        description: '到期后按设定的天数向未续费用户寄送召回邮件，可附带优惠码。',
      },
      billingWinbackDays: {
        label: '召回时间点',
        description: '到期后的第几天寄送召回邮件，多个时间点用英文逗号分隔。',
        placeholder: '7,30',
      },
      billingWinbackCoupon: {
        label: '召回优惠码',
        description: '填写后台已创建的优惠券码，召回邮件会附带该优惠码及直达结账的链接；留空则不附带。',
        placeholder: '请输入优惠券码',
      },
      billingRecommendPlanIds: {
        label: '账单推荐套餐',
        description: '续费账单里展示的其他套餐 ID，用英文逗号分隔；留空则自动挑选在售套餐。',
        placeholder: '例如 1,2,3',
      },
      billingLocale: {
        label: '文档语言',
        description: '收据与账单 PDF 使用的语言。',
      },
      billingIssuer: {
        label: '开具方名称',
        description: '显示在收据与账单抬头的开具方名称，留空则使用站点名称。',
        placeholder: '请输入开具方名称',
      },
      billingLogo: {
        label: '文档 Logo',
        description: 'PDF 抬头使用的 Logo 图片地址（PNG / JPG），留空则使用站点 Logo。',
        placeholder: 'https://',
      },
      rechargeEnable: {
        label: '开启余额充值',
        description: '关闭后用户端隐藏充值入口、不能新下充值单；已经发出的收款链接付了钱照样入账。',
      },
      rechargeMinAmount: {
        label: '单笔最低充值（元）',
        description: '最多两位小数。',
      },
      rechargeMaxAmount: {
        label: '单笔最高充值（元）',
        description: '不能低于最低金额。',
      },
      rechargeBonusTiers: {
        label: '充值赠送',
        description: '充值满门槛即赠送对应金额，多档时取满足条件的最高一档；赠送额在下单时定死，之后改档位不影响已下的单。赠送不能超过该档门槛。',
      },
      mcpEnable: {
        label: '开启 AI 助手',
        description: '打开后所有付过款的客户都能在面板「AI 助手」页连接自己的 AI（后台管理员账号始终不能连）。关闭时 /mcp 一律拒绝，已发的令牌也用不了，面板不显示「AI 助手」入口和页面；下单与付款和关闭前完全一样。',
      },
      mcpEndpointUrl: {
        label: '接入地址',
        description: '客户填进 AI 的完整地址（含 https:// 与 /mcp）。用一个独立子域名：经 Cloudflare 代理、不经加密中间件，只转发 /mcp、/oauth/ 和 /.well-known/oauth- 开头的路径（后两类是一键授权用的）。留空则按站点网址拼出 <站点网址>/mcp，此时一键授权不可用。',
        placeholder: 'https://ai.example.com/mcp',
      },
      mcpOauthEnable: {
        label: '一键授权（OAuth）',
        description: 'ChatGPT、Claude、Grok 网页版只认这种方式：客户在 AI 里填接入地址，跳到本站授权页登录并点「允许」就连上，不用碰令牌。关闭后这些软件连不上，只剩手动生成令牌（OpenClaw、Hermes Agent 等）；已经连上的照常可用，到期换新时才失效。',
      },
      mcpOrderEnable: {
        label: '允许 AI 替客户操作',
        description: '总闸。关闭后所有令牌都只剩查询：下单、充值、取消订单、重置流量、开关自动续费、工单、礼品卡、重置订阅、佣金提现与转余额这些工具整个不出现；已建的订单、付款链接和已提交的提现不受影响。',
      },
      mcpDailyOrderLimit: {
        label: '每个账号每天最多通过 AI 下单',
        description: '新购、续费、换套餐、买流量、重置包、充值合计，同一账号的所有 AI 连接一起算。填 0 = 不能下单，其他操作不受影响。',
      },
      mcpRatePerMinute: {
        label: '每分钟调用上限',
        description: '按账号计（同一账号的所有 AI 连接合计），超过返回「调用太频繁」。',
      },
      mcpRatePerDay: {
        label: '每天调用上限',
        description: '按账号计（同一账号的所有 AI 连接合计）。',
      },
      mcpTokenIdleDays: {
        label: '令牌闲置失效（天）',
        description: '这么多天没用过的令牌自动失效（一键授权的连接同样），每次使用都会往后顺延。',
      },
      paygPlanIds: {
        label: '按量套餐',
        description: '填套餐 ID，多个用逗号分隔；留空 = 关闭按量钱包，所有套餐照原来的一次性套餐处理。套餐须有一次性价格和流量（单价 = 一次性价格 ÷ 流量 GB），流量重置方式须为「不重置」，否则保存会被拒绝。',
        placeholder: '例如 88',
      },
      paygMonthlyFloor: {
        label: '月度保底（元）',
        description: '某个自然月有使用、但用量折算不足这个金额时，次月初从按量余额补扣差额；余额不够扣到 0，不欠费。整月没用不扣。填 0 = 不设保底。',
      },
      paygFirstBonusGb: {
        label: '首充赠送（GB）',
        description: '每个用户第一次买按量套餐时额外送的流量，只送一次。填 0 = 不送。',
      },
      paygBonusTiers: {
        label: '充值赠送',
        description: '单笔按量充值的折前金额满门槛，按单价折成流量赠送；多档时取满足条件的最高一档。赠送部分换包月时不折成钱。赠送不能超过该档门槛。',
        empty: '没有赠送档位，充多少到账多少',
        tip: '按本单折前金额判断档位（邀请折扣不会让人掉档）；改档位只影响之后开通的单。',
      },
      paygAutoTopupEnable: {
        label: '允许自动补充',
        description: '打开后用户可以在面板里开启「自动补充」：按量余额低于门槛时，用账户余额买一份起充份额并立即到账；账户余额不够就不买。关闭后所有用户都不会自动补充。',
      },
      paygAutoTopupThreshold: {
        label: '自动补充门槛（元）',
        description: '按量余额（剩余流量 × 单价）低于这个金额时触发，每人每天最多 10 次。',
      },
      rechargeQuickAmounts: {
        label: '快捷金额（元）',
        description: '充值弹窗里的快捷按钮，用逗号分隔；超出上下限的会被忽略。留空则用前端默认（30 / 50 / 100 / 200 / 300 / 500）。',
        placeholder: '30,50,100,200,300,500',
      },
      billingInvoiceRetentionDays: {
        label: '旧账单保留天数',
        description: '默认 0 = 永久保留，用户能看到完整的账单历史（每份只占约 2 KB）。填 N 后，到期日早于 N 天前、且已续费或已失效的续费账单在每天 03:40 删除（续费那一单自有收据）；待付款的账单和所有收据都不会删。',
      },
      accessLogEnable: {
        label: '记录用户访问',
        description: '开启并配好下方存储后，Rust 节点在 5 分钟内开始记录（每次握手时读取这个开关）。关闭后节点停止记录，已上传的记录按保留期清理。',
      },
      accessLogRetentionDays: {
        label: '保留天数',
        description: '1–365，默认 30。每天 03:25 删除过期的对象、索引和汇总；建议同时在存储桶上给「对象前缀/v1/」设同样天数的生命周期规则。',
      },
      accessLogInterval: {
        label: '打包间隔（秒）',
        description: '60–3600，默认 300。节点每隔这么久封一批上传；间隔越长对象越少，但最近的记录要等更久才能查到。',
      },
      accessLogS3Endpoint: {
        label: 'S3 Endpoint',
        description: '留空使用 AWS 官方地址（按 Region 拼接）。R2 填 https://账号ID.r2.cloudflarestorage.com，MinIO 填自建地址。',
        placeholder: 'https://ACCOUNT_ID.r2.cloudflarestorage.com',
      },
      accessLogS3Region: {
        label: 'Region',
        description: 'R2 填 auto，AWS 填真实区域如 ap-northeast-1，MinIO 一般填 us-east-1。',
        placeholder: 'auto',
      },
      accessLogS3Bucket: {
        label: 'Bucket',
        description: '建议单独建一个桶，不要公开读。导出的明细走 10 分钟有效的预签名链接下载。',
        placeholder: 'xboard-access-logs',
      },
      accessLogS3AccessKey: {
        label: 'Access Key ID',
        description: '只需对该桶的读、写、删权限。',
      },
      accessLogS3SecretKey: {
        label: 'Secret Access Key',
        description: '只在服务端使用，不会下发给节点或任何前端。',
      },
      accessLogS3PathStyle: {
        label: '路径式访问（Path-style）',
        description: '开启后对象地址形如「端点 / 存储桶 / 对象键」，关闭则为「存储桶.端点 / 对象键」。R2 / MinIO 建议开启。',
      },
      accessLogS3Prefix: {
        label: '对象前缀',
        description: '记录放在「前缀/v1/」下，导出放在「前缀/exports/」下。',
        placeholder: 'access-logs',
      },
      accessLogStorageTestAction: {
        label: '测试存储连接',
        description: '用上方当前填写的配置（无需先保存）写入、按字节范围读回并删除一个探针文件。',
      },
      abuseEnable: {
        label: '开启滥用预警',
        description: '开启后面板每 5 分钟检查一次，命中的账号记入「滥用预警」页。关闭后不再检查，已有的预警保留。',
      },
      abuseNotifyTelegram: {
        label: 'Telegram 即时通知',
        description: '新预警当场推给绑定了 Telegram 的管理员，不推给客服。同一用户同一条规则 24 小时内只推一次，一轮最多单独推 10 条，多出来的合成一条。',
      },
      abuseNotifyEmail: {
        label: '每日邮件汇总',
        description: '每天 9:00 发一封，列出上一封以来新增的预警，没有新增就不发。',
      },
      abuseAlertEmails: {
        label: '邮件收件人',
        description: '多个邮箱用英文逗号分隔。留空则发给全部管理员。',
      },
      abuseShareEnable: {
        label: '账号共享：检查',
        description: '关闭后下面四项都不看。来源网段的算法：IPv4 取前 24 位，IPv6 取前 48 位，所以一部手机同时有 IPv4 和 IPv6、家里几台设备各有各的 IPv6 地址，都只算一两个网段。',
      },
      abuseShareOnline: {
        label: '账号共享：同时在线的来源网段（个）',
        description: '默认 6。同一账号此刻从这么多个不同网段在线，并且持续达到下一项的时间才预警。数据来自节点的在线上报，覆盖全部节点。',
      },
      abuseShareOnlineMinutes: {
        label: '账号共享：持续多久才预警（分钟）',
        description: '5 到 1440，默认 30。避免换网络、切换基站这类短暂重叠被算进去。',
      },
      abuseShareDaily: {
        label: '账号共享：一天内出现过的来源网段（个）',
        description: '默认 15。同一账号一天里先后从这么多个不同网段连接过。来自访问记录，只覆盖 Rust 节点。',
      },
      abuseShareDevices: {
        label: '账号共享：同时在线的来源网段超出设备上限（个）',
        description: '默认 2。只看设了设备上限的用户：同时在线的来源网段数比他的设备上限多出这么多个，并且持续达到上面的时间才预警。留 2 个的余量是因为一部手机同时走 IPv4 和 IPv6 就是两个网段，单设备套餐不能因此被算成共享。覆盖全部节点。',
      },
      abuseTrafficEnable: {
        label: '流量异常：检查',
        description: '关闭后下面五项都不看。这里的流量是实际流量，已经把节点倍率除回去，覆盖全部节点。',
      },
      abuseTrafficDaily: {
        label: '流量异常：单日流量（GB）',
        description: '默认 100。一个账号一天的实际流量达到这个数就预警。',
      },
      abuseTrafficSpike: {
        label: '流量异常：远超本人平时的下限（GB）',
        description: '默认 30。单日流量达到这个数，并且达到本人之前 7 天日均的若干倍（下一项）才预警。用户要有至少 3 天记录才比较，新用户只看上一项。',
      },
      abuseTrafficSpikeMultiple: {
        label: '流量异常：是平时的多少倍',
        description: '2 到 1000，默认 5。',
      },
      abuseTrafficNew: {
        label: '流量异常：新注册账号的单日流量（GB）',
        description: '默认 20。注册不到下一项天数的账号，一天的实际流量达到这个数就预警。试用号、刚买就猛跑的号多半是拿去分享或者跑任务的，不等它跑到上面的单日流量。',
      },
      abuseTrafficNewDays: {
        label: '流量异常：注册多少天以内算新账号',
        description: '1 到 90，默认 3。',
      },
      abuseScanEnable: {
        label: '扫描、爆破：检查',
        description: '关闭后下面五项都不看。只看直接连 IP 的连接，目标是域名的不算。来自访问记录，只覆盖 Rust 节点。访问记录里只有连上的连接，所以这里数的是扫到的、开着的那部分，连不上的看不到；节点不为预警多记任何东西。',
      },
      abuseScanSensitive: {
        label: '扫描：一小时内在敏感端口上连通的不同 IP（个）',
        description: '默认 50。例如一小时内连通了 50 台不同机器的 22 端口。',
      },
      abuseScanSilent: {
        label: '扫描：一小时内连上却没有任何返回的不同 IP 和端口（个）',
        description: '默认 300。连上以后对方一个字节都没有返回的目标数，高位端口不算在这里（归到 BT、P2P）。',
      },
      abuseScanPorts: {
        label: '扫描：五分钟内在同一 IP 上连通的不同端口（个）',
        description: '默认 100。只数连通的端口，普通主机开着的端口到不了这个数，所以只有目标大片端口都应答时才会命中。',
      },
      abuseScanBrute: {
        label: '爆破：一小时内对同一 IP 敏感端口的连接（次）',
        description: '默认 300。对同一台机器的同一类登录端口反复连接。',
      },
      abuseSensitivePorts: {
        label: '敏感端口',
        description: '远程登录、文件共享、数据库、远程桌面等常被批量扫的端口。写法是用英文逗号分隔，区间用短横线，例如 22,23,5900-5910。',
      },
      abuseSpamEnable: {
        label: '垃圾邮件：检查',
        description: '关闭后下面三项都不看。来自访问记录，只覆盖 Rust 节点。',
      },
      abuseSpamConns: {
        label: '垃圾邮件：一小时内发信端口的连接（次）',
        description: '默认 30。普通邮件客户端一小时很少超过十几次。',
      },
      abuseSpamServers: {
        label: '垃圾邮件：一小时内连接的不同邮件服务器（个）',
        description: '默认 10。',
      },
      abuseMailPorts: {
        label: '发信端口',
        description: '默认 25,465,587,2525。写法同敏感端口。',
      },
      abuseP2pEnable: {
        label: 'BT、P2P：检查',
        description: '关闭后下面三项都不看。来自访问记录，只覆盖 Rust 节点。',
      },
      abuseP2pPeers: {
        label: 'BT、P2P：一小时内直连高位端口的不同 IP（个）',
        description: '默认 300。直接连 IP、端口在 1024 以上并且不在敏感端口表里的目标数。',
      },
      abuseP2pTrackers: {
        label: 'BT、P2P：一小时内连接 tracker 的次数',
        description: '默认 20。连接 tracker 端口，或者域名里带 tracker、torrent 的目标。',
      },
      abuseTrackerPorts: {
        label: 'tracker 端口',
        description: '默认 6881-6889,6969。写法同敏感端口。',
      },
      abuseFloodEnable: {
        label: '高频连接、CC 攻击：检查',
        description: '关闭后下面两项都不看。来自访问记录，只覆盖 Rust 节点。',
      },
      abuseFloodConns: {
        label: '高频连接：一小时内的连接数（条）',
        description: '默认 30000。参考：2026 年 11 月线上实测，平均每个用户一天约 700 条连接。',
      },
      abuseFloodTarget: {
        label: '高频连接：一小时内对同一目标的连接（条）',
        description: '默认 5000。对同一个 IP 或域名的同一端口。',
      },
      abuseWatchEnable: {
        label: '访问名单网站：检查',
        description: '关闭后下面两项都不看。名单是空的时候这条规则本来也不生效。来自访问记录，只覆盖 Rust 节点。',
      },
      abuseWatchDomains: {
        label: '名单网站',
        description: '一行一个，最多 2000 条，# 开头的行是注释。带点的按域名算，连同子域名一起（bad.example 也匹配 www.bad.example，不匹配 notbad.example）；不带点的是关键字，域名里含它就算，至少 3 个字符；IP 按原样匹配。直接贴网址也行，会去掉 https:// 和路径。访问记录里只有域名和 IP，没有网址路径，所以只能按站点判。',
        placeholder: '# 一行一个\nbad.example\ncasino\n203.0.113.66',
      },
      abuseWatchHits: {
        label: '访问名单网站：一小时内访问的次数',
        description: '默认 1，访问一次就预警。预警里会列出访问了名单里的哪些目标、各多少次。',
      },
      abuseMultiEnable: {
        label: '多账号同源：检查',
        description: '关闭后下一项不看。看的是同一个来源 IP 上有没有一组互相关联的账号（一个邀请了另一个、同一个邀请人，或注册时间相差不到一天），批量注册试用号、自己邀请自己拿返利、一个人倒卖一堆号会这样。只是在同一个校园网、公司出口上的不相干账号不算。来自访问分析的每日汇总，只覆盖 Rust 节点。',
      },
      abuseMultiAccounts: {
        label: '多账号同源：同一个来源 IP 上互相关联的账号（个）',
        description: '默认 4。有关联的账号连成一组，组里到了这么多个才预警，一组只记一条：记在邀请了组里最多人的那个账号上，没有邀请关系就记在最早注册的账号上，其余账号和各自的关系列在预警里。宿舍里一个人拉了几个室友注册也会被连成一组，确认没问题的可以在预警页给这个账号加豁免，或者把这个数调高。',
      },
      abuseBotEnable: {
        label: '挂机、当服务器用：检查',
        description: '关闭后下面三项都不看。人会睡觉，下载器、爬虫、拿节点做中转或者共享给很多人的账号不会：连续几天、每天有二十来个小时都在跑流量。来自访问分析的每日汇总，只覆盖 Rust 节点。',
      },
      abuseBotHours: {
        label: '挂机：一天里有多少个小时在跑流量',
        description: '0 到 24，默认 20。只数流量超过下面门槛的小时。连续几天里最少的那天也达到这个数才预警，预警记在昨天名下。',
      },
      abuseBotDays: {
        label: '挂机：连续多少天',
        description: '1 到 14，默认 3。',
      },
      abuseBotHourMb: {
        label: '挂机：一个小时多少流量才算在用（MB）',
        description: '默认 50。手机后台偶尔几 KB 的心跳不算。',
      },
      abusePlanOverrides: {
        label: '按套餐单独设阈值',
        description: '某个套餐在某条判定上用自己的阈值，没单独设的套餐用上面的。填 0 表示这个套餐不看这一条。单位和上面一样（流量是 GB）。',
      },
      abuseNodeExempt: {
        label: '按节点豁免规则',
        description: '这个节点上的连接不参与选中的规则。例如允许 BT 的节点不看「BT、P2P」，落地在家宽的节点不看「账号共享」。',
      },
      ticketAttachmentEnable: {
        label: '启用工单附件',
        description: '关闭后用户前端不显示上传入口，已有附件仍可查看。',
      },
      ticketAttachmentMaxSizeMb: {
        label: '单个附件上限（MB）',
        description: '1–20。超过 20 会被 Swoole / PHP 的请求体上限直接掐断，前端只能看到网络错误。',
      },
      ticketAttachmentMaxCount: {
        label: '每条消息附件数',
        description: '1–10。同时也是单个用户「已上传但未发送」附件的囤积上限。',
      },
      ticketAttachmentAllowedExtensions: {
        label: '允许的扩展名',
        description: '逗号分隔。图片按内容识别（粘贴的截图文件名不可靠），非图片会校验内容 MIME 与扩展名相符；SVG / HTML 即便允许也只会以下载方式提供。',
        placeholder: 'jpg,jpeg,png,gif,webp,pdf,txt,log,zip',
      },
      ticketAttachmentDailyQuotaMb: {
        label: '单用户每日额度（MB）',
        description: '24 小时内上传总量，0 = 不限制。管理员回复不受此限。',
      },
      ticketAttachmentRetentionDays: {
        label: '自动清理',
        description: '超过保留期的附件由每日计划任务删除文件与记录；未随消息发出的附件 24 小时后一并回收。',
      },
      ticketAttachmentDriver: {
        label: '存储位置',
        description: '本地存放在 storage/app/ticket-attachments（不经 storage:link 公开）；S3 兼容 Cloudflare R2、MinIO、Backblaze B2、阿里云 OSS 等。切换后旧附件仍按上传时的位置读取。',
      },
      ticketAttachmentS3Endpoint: {
        label: 'S3 Endpoint',
        description: '留空使用 AWS 官方地址（按 Region 拼接）。R2 填 https://账号ID.r2.cloudflarestorage.com，MinIO 填自建地址。',
        placeholder: 'https://ACCOUNT_ID.r2.cloudflarestorage.com',
      },
      ticketAttachmentS3Region: {
        label: 'Region',
        description: 'R2 填 auto，AWS 填真实区域如 ap-northeast-1，MinIO 一般填 us-east-1。',
        placeholder: 'auto',
      },
      ticketAttachmentS3Bucket: {
        label: 'Bucket',
        description: '存储桶名称。桶不需要公开读，下载走 10 分钟有效的预签名链接。',
        placeholder: 'xboard-tickets',
      },
      ticketAttachmentS3AccessKey: {
        label: 'Access Key ID',
        description: '仅需对该桶的读写删权限。',
      },
      ticketAttachmentS3SecretKey: {
        label: 'Secret Access Key',
        description: '只在服务端使用，不会下发给任何前端。',
      },
      ticketAttachmentS3PathStyle: {
        label: '路径式访问（Path-style）',
        description: '开启后对象地址形如「端点 / 存储桶 / 对象键」，关闭则为「存储桶.端点 / 对象键」。R2 / MinIO 建议开启。',
      },
      ticketAttachmentS3Prefix: {
        label: '对象前缀',
        description: '对象 key 的目录前缀，方便与桶内其它文件隔离。',
        placeholder: 'ticket-attachments',
      },
      ticketAttachmentS3PublicUrl: {
        label: '公开访问地址（可选）',
        description: '桶已公开读或前置了 CDN 时填写，下载将直接跳转到「该地址 + 对象键」；留空则使用有效期 10 分钟的预签名链接。',
        placeholder: 'https://files.example.com',
      },
      ticketAttachmentStorageTestAction: {
        label: '测试存储连接',
        description: '用上方当前填写的配置（无需先保存）写入、读回并删除一个探针文件。',
      },
      appName: {
        label: '站点名称',
        description: '用于显示需要站点名称的地方。',
        placeholder: '请输入站点名称',
      },
      appDescription: {
        label: '站点描述',
        description: '用于显示需要站点描述的地方。',
        placeholder: '请输入站点描述',
      },
      appUrl: {
        label: '站点网址',
        description: '当前网站最新地址，将会在邮件等需要用于网址处体现。',
        placeholder: 'https://example.com',
      },
      forceHttps: {
        label: '强制 HTTPS',
        description: '当站点没有使用 HTTPS，CDN 或反代开启强制 HTTPS 时需要开启。',
      },
      emailVerify: {
        label: '邮箱验证',
        description: '开启后将会强制要求用户进行邮箱验证。',
      },
      safeModeEnable: {
        label: '安全模式',
        description: '开启后除了站点 URL 以外的绑定本站点的域名访问问都将会被拦截 403。',
      },
      banGmailAlias: {
        label: '禁止使用 Gmail 多别名',
        description: '开启后 Gmail 多别名将无法注册。',
      },
      emailWhitelistEnable: {
        label: '邮箱后缀白名单',
        description: '开启后在名单中的邮箱后缀才允许进行注册。',
      },
      securePath: {
        label: '后台路径',
        description: '后台管理路径，修改后将会改变管理员的 admin 路径。',
        placeholder: '请输入后台路径',
      },
      emailWhitelistSuffix: {
        label: '邮箱后缀白名单',
        description: '开启后在名单中的邮箱后缀才允许进行注册。',
        placeholder: '例如 qq.com,gmail.com',
      },
      enableCaptcha: {
        label: '启用验证码',
        description: '开启后用户注册时需要通过验证码验证。',
      },
      captchaType: {
        label: '验证码类型',
        description: '当前安全配置使用的验证码驱动类型。',
        placeholder: 'recaptcha 或 turnstile',
      },
      recaptchaSiteKey: {
        label: 'reCAPTCHA 站点密钥',
        description: '输入分配给 reCAPTCHA 的站点密钥。',
        placeholder: '请输入 reCAPTCHA 站点密钥',
      },
      recaptchaKey: {
        label: 'reCAPTCHA 密钥',
        description: '输入分配给 reCAPTCHA 的密钥。',
        placeholder: '请输入 reCAPTCHA 密钥',
      },
      recaptchaV3SiteKey: {
        label: 'reCAPTCHA v3 站点密钥',
        description: '输入分配给 reCAPTCHA v3 的站点密钥。',
        placeholder: '请输入 reCAPTCHA v3 站点密钥',
      },
      recaptchaV3SecretKey: {
        label: 'reCAPTCHA v3 密钥',
        description: '输入分配给 reCAPTCHA v3 的服务端密钥。',
        placeholder: '请输入 reCAPTCHA v3 密钥',
      },
      recaptchaV3ScoreThreshold: {
        label: 'reCAPTCHA v3 分数阈值',
        description: '用于控制 reCAPTCHA v3 风险判定阈值。',
      },
      turnstileSiteKey: {
        label: 'Turnstile 站点密钥',
        description: '输入分配给 Cloudflare Turnstile 的站点密钥。',
        placeholder: '请输入 Turnstile 站点密钥',
      },
      turnstileSecretKey: {
        label: 'Turnstile 密钥',
        description: '输入分配给 Cloudflare Turnstile 的服务端密钥。',
        placeholder: '请输入 Turnstile 密钥',
      },
      googleLoginEnable: {
        label: '启用 Google 登录',
        description: '开启后用户可以通过 Google 账号注册或登录站点。',
      },
      googleClientId: {
        label: 'Google Client ID',
        description: 'Google Cloud OAuth 2.0 客户端 ID。',
        placeholder: '请输入 Google OAuth Client ID',
      },
      googleClientSecret: {
        label: 'Google Client Secret',
        description: 'Google Cloud OAuth 2.0 客户端密钥，仅服务端使用。',
        placeholder: '请输入 Google OAuth Client Secret',
      },
      googleRedirectUri: {
        label: 'Google 回调地址',
        description: '留空时默认使用 站点网址 + /api/v1/passport/auth/google/callback；该地址必须添加到 Google OAuth 授权回调 URI。',
        placeholder: 'https://example.com/api/v1/passport/auth/google/callback',
      },
      ipRegisterLimit: {
        label: 'IP 注册限制',
        description: '开启后将限制同一 IP 的注册次数。',
      },
      registerLimitCount: {
        label: '注册次数',
        description: '同一 IP 允许的最大注册次数。',
        placeholder: '请输入次数',
      },
      registerLimitDuration: {
        label: '限制时长',
        description: '注册限制的持续时间（分钟）。',
        placeholder: '请输入分钟数',
      },
      passwordLimit: {
        label: '密码尝试限制',
        description: '开启后将限制密码尝试次数。',
      },
      passwordTryCount: {
        label: '尝试次数',
        description: '允许的最大密码尝试次数。',
        placeholder: '请输入次数',
      },
      passwordLimitDuration: {
        label: '锁定时长',
        description: '账户锁定的持续时间（分钟）。',
        placeholder: '请输入分钟数',
      },
      adminSessionDays: {
        label: '后台登录有效期（天）',
        description: '通过两步验证后的后台会话保留多少天；到期需重新输入密码并再次验证。1 到 90 天，默认 7 天。改动只影响之后的新登录。',
        placeholder: '默认 7',
      },
      logo: {
        label: 'LOGO',
        description: '用于显示需要 LOGO 的地方。',
        placeholder: '请输入 LOGO URL，不配置可留空',
      },
      subscribeUrl: {
        label: '订阅 URL',
        description: '多个订阅地址请使用英文逗号分隔。',
        placeholder: 'https://sub.example.com,https://backup.example.com',
      },
      planChangeEnable: {
        label: '允许用户更改订阅',
        description: '开启后用户将会可以对订阅计划进行变更。',
      },
      resetTrafficMethod: {
        label: '月流量重置方式',
        description: '全局流量重置方式，默认每月 1 号，可以在订阅管理内订阅单独设置。',
      },
      surplusEnable: {
        label: '开启折抵方案',
        description: '开启后用户更换订阅将会由系统对原有订阅进行折抵，方案参考文档。',
      },
      newOrderEventId: {
        label: '当订阅新购时触发事件',
        description: '新购订阅完成时将触发该任务。',
      },
      renewOrderEventId: {
        label: '当订阅续费时触发事件',
        description: '续费订阅完成时将触发该任务。',
      },
      changeOrderEventId: {
        label: '当订阅变更时触发事件',
        description: '变更订阅完成时将触发该任务。',
      },
      subscribePath: {
        label: '订阅路径',
        description: '订阅路径，修改后将会改变原有的 subscribe 路径。当前订阅路径格式：「订阅路径/xxxxxxxxxx」，修改订阅路径后，可能需要重启服务才能生效。',
        placeholder: '请输入订阅路径',
      },
      addonGroupLabel: {
        label: '增值节点组显示名',
        description: '用户端套餐页与节点页里增值节点组区块的标题，例如「高级线路」「专线」。留空则用默认文案「增值节点」。每个组自身的名字在套餐编辑器里逐组设置。',
        placeholder: '留空则显示「增值节点」',
      },
      autoRenewEnable: {
        label: '自动续费',
        description: '全站开关。开启后用户可在仪表盘打开「自动续费」：到期前余额足够时，系统按上次的套餐、周期和配置用余额自动续费（不用优惠券，含专属折扣；余额不够整笔就不扣）。关闭后用户端不显示开关、后台任务不跑。',
      },
      autoRenewLeadHours: {
        label: '自动续费提前小时数',
        description: '到期前多少小时开始尝试自动续费（每小时检查一次）。',
      },
      autoRenewGraceHours: {
        label: '到期后宽限小时数',
        description: '到期后多少小时内余额补足了仍会自动续费；0 = 过期即不再尝试。',
      },
      renewPromptDays: {
        label: '快捷续费提醒提前天数',
        description: '到期前多少天在用户仪表盘显示「一键续费 / 选择其他套餐」提醒卡；0 = 不显示。用户只能按周期暂时收起，没有永久关闭。',
      },
      showInfoToServerEnable: {
        label: '在订阅中展示订阅信息',
        description: '开启后将会在用户订阅中展示订阅信息。',
      },
      showProtocolToServerEnable: {
        label: '在订阅中线路名称中显示协议名称',
        description: '开启后订阅线路名称将协议名称（例如：[Hy2]香港）。',
      },
      ticketReplyLimit: {
        label: '工单等待回复限制',
        description: '开启后，用户在管理员回复前无法在同一工单内连续发送消息。',
      },
      ticketActiveSubscriptionRequired: {
        label: '仅购买用户可开工单',
        description: '开启后，仅允许有活跃套餐、有余额或佣金余额、或历史上下过订单的用户新建普通工单。',
      },
      defaultRemindExpire: {
        label: '默认到期提醒',
        description: '新用户订阅默认开启到期提醒。',
      },
      defaultRemindTraffic: {
        label: '默认流量提醒',
        description: '新用户订阅默认开启流量提醒。',
      },
      inviteForce: {
        label: '开启强制邀请',
        description: '开启后只有被邀请的用户才可以进行注册。',
      },
      inviteCommission: {
        label: '邀请佣金百分比',
        description: '默认全局的佣金分配比例，你可以在用户管理单独配置单个比例。',
        placeholder: '请输入佣金比例',
      },
      inviteGenLimit: {
        label: '用户可创建邀请码上限',
        description: '用户可创建邀请码上限。',
        placeholder: '请输入邀请码上限',
      },
      inviteNeverExpire: {
        label: '邀请码永不失效',
        description: '开启后邀请码被使用后将不会失效，否则使用过后即失效。',
      },
      commissionFirstTimeEnable: {
        label: '佣金仅首次发放',
        description: '开启后被邀请人首次支付时才会产生佣金，可以在用户管理对用户进行单独配置。',
      },
      commissionAutoCheckEnable: {
        label: '佣金自动确认',
        description: '开启后佣金将在订单完成 3 日后自动进行确认。',
      },
      commissionWithdrawLimit: {
        label: '提现单申请门槛(元)',
        description: '小于门槛金额的提现单将不会被提交。',
        placeholder: '请输入提现门槛',
      },
      commissionWithdrawMinInvitees: {
        label: '提现所需付费被邀请人数',
        description:
          '不同的付费被邀请人（有已完成且实付大于 0 的订单，按人去重）达到该数量才能申请提现，与金额门槛叠加；0 表示不限制。用来抬高「自己邀请自己」的成本：要先养出这么多真实付费账号才能把佣金提成现金。',
        placeholder: '0 表示不限制',
      },
      commissionTransferRequireInvitees: {
        label: '佣金划转余额同样受人数门槛',
        description:
          '开启后，佣金划转到账户余额也要求付费被邀请人数达标。不开启时自邀者可以不提现、直接把佣金划成余额抵下一单，提现门槛就被绕过了。',
      },
      inviteFirstOrderDiscount: {
        label: '被邀请人首单优惠（%）',
        description:
          '通过邀请链接注册的用户第一笔套餐订单自动减价的百分比，填 12 表示 88 折，0 表示不给。与优惠券不叠加，自动取两者中较大的一个；佣金按折后实付金额计算。流量加油包不享受。',
        placeholder: '0 表示不给',
      },
      commissionTierEnable: {
        label: '按邀请人数阶梯提高佣金比例',
        description:
          '开启后，没有单独设置比例的推广者按「不同付费被邀请人数」自动升档：未达档位 2 用全局比例，达到档位 2 / 3 用对应比例。用户管理里单独设置的比例优先。',
      },
      commissionTier2Min: {
        label: '档位 2：所需付费被邀请人数',
        description: '付费被邀请人数达到该值起按档位 2 的比例发佣。',
        placeholder: '例如 10',
      },
      commissionTier2Rate: {
        label: '档位 2：佣金比例（%）',
        description: '达到档位 2 后的佣金百分比。',
        placeholder: '例如 15',
      },
      commissionTier3Min: {
        label: '档位 3：所需付费被邀请人数',
        description: '付费被邀请人数达到该值起按档位 3 的比例发佣，应大于档位 2。',
        placeholder: '例如 30',
      },
      commissionTier3Rate: {
        label: '档位 3：佣金比例（%）',
        description: '达到档位 3 后的佣金百分比。',
        placeholder: '例如 20',
      },
      commissionPeriodAutoEnable: {
        label: '开放周期返佣申请',
        description:
          '开启后，跟随站点默认返佣方式的推广者在「当前仍在订阅有效期内的付费被邀请人」达到下方人数时，可以在邀请页申请周期返佣（好友每次付费、含续费都返），要在「用户管理 → 周期返佣申请」审核通过才开通。已开通的人数低于该值时自动取消资格（下单时、打开邀请页时、每天 04:10 巡检），之后再达标要重新申请。用户管理里单独设置的返佣方式优先。关闭后已开通的也暂停按周期返佣，重新打开后仍达标的照常生效。',
      },
      commissionPeriodAutoMinInvitees: {
        label: '申请周期返佣所需有效付费被邀请人数',
        description: '按当前订阅有效的付费被邀请人去重计数，订阅到期会使人数下降；已开通的推广者低于该人数会被自动取消资格。',
        placeholder: '例如 50',
      },
      commissionNotifyEnable: {
        label: '佣金入账通知',
        description:
          '给推广者发佣金入账的汇总邮件（已绑定 Telegram 的再推一条），多久一封见下面的「发送频率」；用户可在「通知偏好 → 推广与佣金」里关闭。',
      },
      commissionNotifyFrequency: {
        label: '佣金入账通知发送频率',
        description:
          '每周：每周一 12:00 汇总上周入账，一人一封；每天：每天 12:00 汇总前一天；每笔：每轮结算后马上发，推广做得好的人一天可能收好几封。一封最多列 30 笔。',
      },
      commissionLeaderboardEnable: {
        label: '邀请页显示月度榜单',
        description: '用户邀请页显示本月佣金前 10 名（邮箱脱敏）和自己的名次。',
      },
      commissionWithdrawMethod: {
        label: '提现方式（旧版前端）',
        description: '仅供未升级的旧前端使用，多个用逗号分隔。新前端使用下方的「提现链」列表。',
        placeholder: '请输入提现方式，多个用逗号分隔',
      },
      commissionWithdrawChains: {
        label: '提现链',
        description:
          '用户可选的收款链。选定网络后，地址格式、区块浏览器链接、通道费会自动按该网络填好，无需逐项手填；地址格式在用户端即时校验并在服务端二次校验。通道费以 USDT 计，会从用户的到账金额中扣除并在前端明示。',
      },
      commissionWithdrawMax: {
        label: '单笔提现上限',
        description: '单位为站点货币，0 表示不限制。',
      },
      commissionWithdrawRateSource: {
        label: '汇率来源',
        description:
          '自动：系统每 10 分钟取一次 USDT 行情（人民币取币安 C2C 场外价），可以在行情价上加上浮；手动：你自己定一个固定汇率，不跟行情。',
      },
      commissionWithdrawUsdtRate: {
        label: 'USDT 汇率',
        description:
          '用于把佣金金额折算成 USDT：应得 USDT = 佣金 ÷ 汇率。汇率越高，你打款时付的 USDT 越少。',
      },
      commissionWithdrawRequireQrcode: {
        label: '必须上传收款二维码',
        description: '开启后用户申请时必须附上收款地址二维码图片（依赖「工单附件」功能已开启）。',
      },
      commissionWithdrawThanks: {
        label: '结算感谢语',
        description: '标记已打款后自动回复到工单并发送邮件给用户的结尾文案。',
        placeholder: '感谢你对我们的支持！佣金已按你提交的地址打款，请注意查收。',
      },
      withdrawCloseEnable: {
        label: '关闭提现',
        description: '关闭后将禁止用户申请提现，且返消佣金将会直接进入用户余额。',
      },
      commissionDistributionEnable: {
        label: '三级分销',
        description: '开启后将佣金转按照设置的 3 成比例进行分成，三成比例合计请不要大于 100%。',
      },
      commissionDistributionL1: {
        label: '一级分销比例',
        description: '一级分销佣金比例。',
        placeholder: '请输入一级分销比例',
      },
      commissionDistributionL2: {
        label: '二级分销比例',
        description: '二级分销佣金比例。',
        placeholder: '请输入二级分销比例',
      },
      commissionDistributionL3: {
        label: '三级分销比例',
        description: '三级分销佣金比例。',
        placeholder: '请输入三级分销比例',
      },
      serverToken: {
        label: '通讯密钥',
        description: 'Xboard 与节点通讯的密钥，以便数据不会被人获取。',
        placeholder: '请输入通讯密钥',
      },
      serverPullInterval: {
        label: '节点拉取动作轮询间隔',
        description: '节点从面板获取数据的间隔频率。',
        placeholder: '请输入轮询间隔',
      },
      serverPushInterval: {
        label: '节点推送动作轮询间隔',
        description: '节点推送数据回面板的间隔频率。',
        placeholder: '请输入轮询间隔',
      },
      deviceLimitMode: {
        label: '设备限制模式',
        description: '宽松模式下，同一 IP 地址使用多个节点只统计为一个设备。',
      },
      websocketEnable: {
        label: '启用 WebSocket 通信',
        description: '开启后节点将通过 WebSocket 与面板进行实时通信，延迟更低、推送更及时。',
      },
      websocketUrl: {
        label: 'WebSocket 地址',
        description: '节点连接面板的 WebSocket 地址。',
        placeholder: 'wss://example.com/ws',
      },
      emailHost: {
        label: 'SMTP主机',
        description: 'SMTP 服务器地址，例如：smtp.gmail.com',
        placeholder: '请输入 SMTP 主机',
      },
      emailPort: {
        label: 'SMTP端口',
        description: 'SMTP 服务器端口，常用端口：25, 465, 587',
        placeholder: '请输入 SMTP 端口',
      },
      emailEncryption: {
        label: '加密方式',
        description: '邮件加密方式。',
      },
      emailUsername: {
        label: 'SMTP用户名',
        description: 'SMTP 认证用户名。',
        placeholder: '请输入 SMTP 用户名',
      },
      emailPassword: {
        label: 'SMTP密码',
        description: 'SMTP 认证密码或应用专用密码。',
        placeholder: '请输入 SMTP 密码',
      },
      emailFromAddress: {
        label: '发件人地址',
        description: '发件人邮箱地址。',
        placeholder: '请输入发件人地址',
      },
      emailTemplate: {
        label: '邮件模板',
        description: '自定义邮件模板方式请查看文档。',
      },
      remindMailEnable: {
        label: '邮件提醒',
        description: '开启后用户订阅即将到期或流量不足时会收到邮件推送。到期、流量两类提醒都按周期只发一封，不会每天重复。',
      },
      remindTrafficPercent: {
        label: '流量预警阈值',
        description: '本周期流量用到这个百分比时发一封预警（50–99，默认 80）。同一周期只发一次；流量重置或升级套餐后重新计算。',
      },
      remindTrafficExhaustedEnable: {
        label: '流量用完通知',
        description: '流量用完时再发一封「本周期流量已用完」，附重置日期与加购 / 升级入口；同一周期只发一次。',
      },
      mailDigestEnable: {
        label: '投递失败日报',
        description: '开启后，前一天有投递失败或暂停投递时，每天 09:00 向管理员邮箱寄送一份汇总报告；没有失败时不打扰。',
      },
      notifyOptionalCategories: {
        label: '允许用户关闭的通知',
        description: '用户在面板「通知设置」和邮件页脚的偏好页里能自己关掉的类别；没勾选的类别显示为「始终发送」，用户关也关不掉。收据、提现结果、验证码等交易类邮件不在其中，永远发送。',
      },
      notifyFooterLabel: {
        label: '邮件页脚链接文案',
        description: '账单、提醒、公告、活动邮件底部那行小字链接的文案，点开是免登录的通知偏好页。留空为「管理通知偏好」。',
        placeholder: '管理通知偏好',
      },
      emailVerifyNudgeEnable: {
        label: '邮箱软验证',
        description: '注册和购买流程不变；注册成功或付款开通后往邮箱发一封带一次性链接的验证邮件，面板常驻提示并倒数宽限期。老用户不群发，下一次付款后才开始。用验证码注册和 Google 登录的账号自动算已验证。',
      },
      emailVerifyGraceDays: {
        label: '宽限天数',
        description: '从发出第一封验证邮件起算，这么多天内没验证的账户进入限制状态（1–90，默认 14）。',
      },
      emailVerifyRestrictMode: {
        label: '限制状态限制什么',
        description: '任何方式下都不拦下单、续费和付款。「功能限制」：订阅照常，新建工单（支付与订单类除外）、佣金提现、佣金转余额前必须先验证；「暂停订阅」：在此之上订阅链接也暂停更新、节点不再下发该用户；「只提示」：横幅一直显示但不限制。验证或更换邮箱后立即恢复。',
      },
      emailVerifyRemindDays: {
        label: '到期前提醒天数',
        description: '宽限期只剩这么多天时再发一封提醒邮件，每人只发一次；0 = 不提醒。',
      },
      emailVerifyMxCheck: {
        label: '注册时检查邮箱域名',
        description: '注册和换邮箱时查一次域名的 MX / A 记录，连收信服务器都没有的域名（乱敲的）直接拒绝；DNS 查不到结果时放行，不影响正常用户。',
      },
      notifyListUnsubscribeEnable: {
        label: '批量邮件带一键退订头',
        description: '服务公告与活动邮件附带 List-Unsubscribe / List-Unsubscribe-Post 头，Gmail、Yahoo 会在邮件顶部显示「退订」并一键关闭该类别。这是它们对批量发件人的送达率要求，关掉会增加进垃圾箱的概率。',
      },
      mailLogRetentionDays: {
        label: '投递日志保留天数',
        description: '「邮件投递」页的日志按此保留期每天清理（到期 / 流量提醒每天都会记一行）。0 = 永久保留。',
      },
      mailTestAction: {
        label: '发送测试邮件',
        description: '立即使用当前邮件配置发送一封测试邮件。',
      },
      telegramBotToken: {
        label: '机器人令牌',
        description: '请填入从 BotFather 获取的令牌。',
        placeholder: '请输入机器人令牌',
      },
      telegramWebhookAction: {
        label: '设置Webhook',
        description: '设置机器人的 webhook，不设置将无法收到 Telegram 通知。',
      },
      telegramBotEnable: {
        label: '启用Telegram绑定引导',
        description: '开启后将在用户端显示 Telegram 绑定引导，帮助用户绑定 Telegram 账户以接收通知。',
      },
      telegramDiscussLink: {
        label: '群组链接',
        description: '填写后将在用户端显示或在需要的地方使用。',
        placeholder: '请输入群组链接',
      },
      windowsVersion: {
        label: 'Windows版本',
        description: 'Windows 客户端当前版本号',
        placeholder: '请输入 Windows 版本',
      },
      windowsDownloadUrl: {
        label: 'Windows下载地址',
        description: 'Windows 客户端下载链接',
        placeholder: '请输入 Windows 下载地址',
      },
      macosVersion: {
        label: 'macOS版本',
        description: 'macOS 客户端当前版本号',
        placeholder: '请输入 macOS 版本',
      },
      macosDownloadUrl: {
        label: 'macOS下载地址',
        description: 'macOS 客户端下载链接',
        placeholder: '请输入 macOS 下载地址',
      },
      androidVersion: {
        label: 'Android版本',
        description: 'Android 客户端当前版本号',
        placeholder: '请输入 Android 版本',
      },
      androidDownloadUrl: {
        label: 'Android下载地址',
        description: 'Android 客户端下载链接',
        placeholder: '请输入 Android 下载地址',
      },
      subscribeTemplateSingbox: {
        label: '订阅模板',
        description: '',
      },
      tosUrl: {
        label: '用户协议 URL',
        description: '用于注册页或前台跳转到服务条款说明。',
        placeholder: 'https://example.com/tos',
      },
      stopRegister: {
        label: '停止新用户注册',
        description: '开启后，前台将关闭新的用户注册入口。',
      },
      tryOutPlanId: {
        label: '试用套餐 ID',
        description: '设置试用功能绑定的套餐 ID，0 表示关闭试用套餐。',
        placeholder: '请输入套餐 ID',
      },
      tryOutHour: {
        label: '试用时长',
        description: '单位为小时，用于控制新用户试用套餐的持续时间。',
        placeholder: '请输入试用小时数',
      },
      currency: {
        label: '货币代码',
        description: '用于订单与套餐显示的默认货币代码，例如 CNY、USD。',
        placeholder: 'CNY',
      },
      currencySymbol: {
        label: '货币符号',
        description: '用于金额展示前缀，例如 ￥、$。',
        placeholder: '￥',
      },
    },
    templateTabs: {
      singbox: 'Sing-box',
      clash: 'Clash',
      clashmeta: 'Clash Meta',
      stash: 'Stash',
      surge: 'Surge',
      surfboard: 'Surfboard',
    },
    selectOptions: {
      commissionNotifyFrequency: {
        weekly: '每周一封（周一中午）',
        daily: '每天一封（中午）',
        instant: '每笔入账都发',
      },
      emailVerifyRestrictMode: {
        features: '功能限制（工单、佣金提现前先验证，不拦付款）',
        subscribe: '暂停订阅（再加上订阅链接停更）',
        none: '只提示，不限制',
      },
      notifyOptionalCategories: {
        billing: '账单与到期提醒',
        usage: '流量与用量',
        support: '工单回复',
        announcement: '服务公告',
        marketing: '活动与优惠',
      },
      billingLocale: {
        'zh-CN': '简体中文',
        'zh-TW': '繁體中文',
        'en-US': 'English',
      },
      ticketCategoryHidden: {
        connection: '节点与连接',
        client: '客户端使用',
        subscription: '订阅与套餐',
        billing: '支付与订单',
        account: '账号与安全',
        suggestion: '功能建议',
        experience: '意见与体验',
      },
      commissionWithdrawRateSource: {
        auto: '自动：币安 C2C 行情价（可加上浮）',
        manual: '手动：固定汇率',
      },
      ticketAttachmentDriver: {
        local: '本地存储',
        s3: 'S3 兼容对象存储',
      },
      ticketAttachmentRetentionDays: {
        0: '永久保留',
        180: '保留半年',
        365: '保留一年',
        730: '保留两年',
        1095: '保留三年',
      },
      captchaType: {
        recaptcha: 'Google reCAPTCHA v2',
        'recaptcha-v3': 'Google reCAPTCHA v3',
        turnstile: 'Cloudflare Turnstile',
      },
      resetTrafficMethod: {
        0: '每月1号',
        1: '按月重置',
        2: '不重置',
        3: '每年1月1号',
        4: '按年重置',
      },
      orderEventId: {
        0: '不执行任何动作',
        1: '重置用户流量',
      },
      deviceLimitMode: {
        0: '严格模式',
        1: '宽松模式',
      },
      emailEncryption: {
        none: '无',
        ssl: 'SSL/TLS',
        tls: 'STARTTLS',
      },
    },
    preview: {
      invite: {
        rate: '返佣比例',
        cycle: '结算周期',
      },
      node: {
        sync: '节点同步策略',
        audit: '审计策略',
      },
      mail: {
        transport: '邮件通道',
        sender: '发件身份',
      },
      telegram: {
        bot: '机器人状态',
        notify: '通知投递',
      },
      app: {
        download: '下载地址',
        release: '发布渠道',
      },
      template: {
        user: '用户模板',
        node: '节点模板',
      },
    },
    previewValues: {
      pending: '后续接入',
    },
    messages: {
      saveSuccess: '系统设置已保存',
      saveFailed: '系统设置保存失败',
      testMailSuccess: '邮件发送成功',
      testMailFailed: '发送测试邮件失败',
      telegramWebhookSuccess: 'Telegram Webhook 设置成功',
      telegramWebhookFailed: 'Telegram Webhook 设置失败',
      testTicketStorageSuccess: '附件存储读写正常',
      testTicketStorageFailed: '附件存储测试失败',
      testAccessLogStorageSuccess: '访问记录存储读写正常',
      testAccessLogStorageFailed: '访问记录存储测试失败',
    },
    testMail: {
      title: '发送测试邮件',
      successDescription: '测试邮件已成功发送，请检查收件邮箱',
      detailTitle: '发送详情',
      configTitle: '配置信息',
      detail: {
        email: '收件地址',
        subject: '邮件主题',
        template: '模板名称',
      },
      config: {
        driver: '驱动',
        host: '服务器',
        port: '端口',
        encryption: '加密方式',
        from: '发件人',
      },
    },
  },
  tickets: {
    title: '工单列表',
    description: '工单页采用更贴近运营后台的列表结构，便于后续加入会话详情抽屉和客服分配。',
    actions: {
      pendingOnly: '仅看未处理',
      assign: '分配客服',
    },
    columns: {
      id: '工单号',
      subject: '主题',
      userEmail: '用户邮箱',
      priority: '优先级',
      updatedAt: '最近更新',
      status: '状态',
    },
  },
  notices: {
    title: '公告管理',
    description: '精简展示公告列表，内容仅在新增或编辑弹窗中维护。',
    actions: {
      create: '添加公告',
      refresh: '刷新列表',
      sort: '排序',
    },
    sortDialogTitle: '排序公告',
    columns: {
      id: 'ID',
      show: '显示状态',
      title: '标题',
      actions: '操作',
      createdAtLabel: '创建',
      updatedAtLabel: '更新',
    },
    sort: {
      empty: '未排序',
    },
    empty: {
      title: '没有匹配的公告',
      description: '试试清空搜索词或切换显示状态筛选。',
    },
    messages: {
      refreshed: '公告列表已刷新',
      createPending: '新增公告弹窗下一步接入',
      createSuccess: '公告已新增',
      sortingEnabled: '已进入排序模式，后续可接拖拽或数字排序保存。',
      sortingDisabled: '已退出排序模式',
      editPending: '编辑公告「{title}」的弹窗下一步接入',
      editSuccess: '公告已保存',
      deletePending: '确定要删除公告「{title}」吗？该操作不可恢复。',
      deleteConfirmTitle: '删除公告',
      deleteSuccess: '公告已删除',
      deleteFailed: '删除公告失败',
      sortSaved: '排序已保存',
      sortFailed: '排序保存失败',
      saveFailed: '保存公告失败',
      showIdMissing: '公告ID缺失，无法更新显示状态',
      showUpdated: '公告显示状态已更新',
      showUpdateFailed: '更新公告显示状态失败',
    },
    searchPlaceholder: '搜索公告标题或 ID',
  },
  nodes: {
    title: '节点管理',
    description: '管理所有节点，包括添加、删除、编辑等操作。',
    loadFallback: '节点接口加载失败，当前展示的是本地兜底节点数据。',
    add: '添加节点',
    refresh: '刷新节点',
    searchPlaceholder: '搜索节点名称/地区',
    protocolPlaceholder: '类型',
    groupPlaceholder: '权限组',
    statusPlaceholder: '状态',
    protocolAll: '全部类型',
    groupAll: '全部权限组',
    statusAll: '全部状态',
    statusOnline: '在线',
    statusAbnormal: '异常',
    statusOffline: '离线',
    summary: {
      all: '全部节点',
      online: '在线节点',
      abnormal: '异常节点',
      offline: '离线节点',
    },
    groupFallback: '组#{id}',
    groupEmpty: '未分组',
    tags: {
      primary: '主力',
      lowLatency: '低延迟',
      backup: '备用',
      maintenance: '维护',
    },
    table: {
      id: '节点ID',
      visible: '显示',
      node: '节点',
      address: '地址',
      onlineUsers: '在线用户',
      runtime: '实时',
      rate: '倍率',
      status: '状态',
      groups: '权限组',
      actions: '操作',
    },
    actions: {
      edit: '编辑',
      copy: '复制',
      delete: '删除',
    },
    runtime: {
      speedPending: '计算中',
      speedPendingHint: '节点刚上报第一次或刚重启，下一次上报（约 1 分钟）后显示速率',
      speedHint: '上行 / 下行，约 1 分钟平均',
      connections: '连接 {count}',
      cpu: 'CPU {value}%',
      trafficUncertain: '流量待确认 {count} 批',
      trafficUncertainHint: '这些流量上报发出后没收到面板确认，可能已经入账；节点不会自动重发，以免重复计费',
      syncFailed: '同步失败 {count} 次',
      pressure: '负载 {value}%',
      pressureBy: '负载 {value}%（{source}）',
      pressureHint: '节点自评：CPU、连接名额、线路三者中最忙的一项；内存不足、暂停接入新连接时为 100%。持续高负载 10 分钟会进系统告警',
      pressureSource: {
        cpu: 'CPU',
        sessions: '连接名额',
        egress: '线路',
        memory: '内存不足',
      },
    },
    pagination: {
      eyebrow: '分页导航',
      pageSummary: '第 {page} 页 · 共 {total} 页',
      pageDetail: '当前每页 {limit} 条，累计 {count} 条节点记录',
    },
    messages: {
      listRefreshed: '已刷新当前节点列表',
      deleteConfirmTitle: '删除节点',
      deleteConfirmMessage: '确认删除节点「{name}」吗？',
      deleteConfirmOk: '删除',
      deleteConfirmCancel: '取消',
      deleteSuccess: '节点已删除',
      deleteFailed: '删除节点失败',
      copySuccess: '节点已复制',
      copyFailed: '复制节点失败',
      addressCopied: '已复制地址: {address}',
      addressCopyFailed: '复制地址失败',
      saveFailed: '保存节点失败',
      showIdMissing: '节点ID缺失，无法更新显示状态',
      showUpdated: '显示状态已更新',
      showUpdateFailed: '更新显示状态失败',
      updated: '节点已更新',
      added: '{protocol} 节点已添加',
    },
  },
  plugins: {
    status: {
      enabled: '已启用',
      disabled: '已停用',
      notInstalled: '未安装',
      protected: '受保护',
    },
    types: {
      feature: '功能',
      payment: '支付',
      other: '其他',
    },
  },
  users: {
    title: '用户列表',
    description: '统一用户列表、订阅套餐与余额状态，为后续接搜索筛选和操作列预留结构。',
    export: '批量导出',
    columns: {
      email: '邮箱',
      plan: '套餐',
      balance: '余额',
      status: '状态',
    },
  },
  defaults: {
    dashboardStatsAuthFailed: '仪表盘接口鉴权失败，请先重新登录后再重试',
    dashboardRequestFailed: 'Dashboard request failed: {status}',
    dashboardStatusFailed: '仪表盘接口返回失败状态',
    dashboardCodeFailed: '仪表盘接口返回异常状态码',
    statsLoadFailed: '仪表盘统计加载失败',
    incomeLoadFailed: '收入概览加载失败',
    nodeRankLoadFailed: '节点流量排行加载失败',
    userRankLoadFailed: '用户流量排行加载失败',
    userInfoLoadFailed: '用户信息加载失败',
  },
  time: {
    justNow: '刚刚',
    minutesAgo: '{count} 分钟前',
  },
}
