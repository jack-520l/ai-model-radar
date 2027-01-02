/* AI大模型雷达 — 界面多语言文案集中配置（当前：简体中文 zh-CN，预留 en 扩展） */
(() => {
  const MESSAGES = {
    "zh-CN": {
      "app.title": "AI大模型雷达 · AI大模型榜单与对比",
      "app.brand": "AI大模型雷达",
      "nav.ranking": "榜单",
      "nav.compare": "对比",
      "nav.news": "动向",
      "nav.share": "🌐 分享网址",
      "nav.shareLocal": "📱 手机/公网",
      "nav.sync": "同步",
      "nav.syncing": "同步中",

      "subtab.all": "全部模型",
      "subtab.flagship": "旗舰对比",
      "subtab.domesticBench": "国内对标",

      "picker.openBtn": "帮我选",
      "picker.title": "3 步帮我选模型",
      "picker.desc": "按用途、预算与地区从当前真实评分中筛选最合适的 3 款模型。",
      "picker.closeBtn": "收起",
      "picker.qUse": "1. 主要用途",
      "picker.qBudget": "2. 预算范围",
      "picker.qRegion": "3. 地区偏好",
      "picker.includeInsuff": "包含数据不足模型（<5/9）",
      "picker.budgetAny": "不限",
      "picker.budgetMid": "适中（约≤¥2.88/10万字）",
      "picker.budgetCheap": "省钱（约≤¥1.08/10万字）",
      "picker.budgetHint": "综合价按输入75%、输出25%计算",
      "picker.regionAny": "不限",
      "picker.regionDomestic": "仅国内",
      "picker.reasonLabel": "推荐理由",
      "picker.weaknessLabel": "主要短板",

      "hero.overallTop": "综合第一",
      "hero.valueTop": "高能力中最省钱",
      "hero.domesticTop": "国内第一",
      "hero.scoreSuffix": "分",
      "hero.capScorePrefix": "能力",
      "hero.cap85Note": "能力分85以上",

      "summary.methodologyBtn": "计分说明",
      "summary.latestNewsTag": "最新动向",
      "summary.allNewsArrow": "全部 {count} 条 →",
      "summary.line": "共收录 {total} 款模型（{qualified} 款盲测达标 / {insufficient} 款数据不足） · 评分日期 {scoreDate} · 更新 {liveUpdated}",
      "summary.loading": "正在加载榜单与评测数据...",
      "summary.loadError": "数据加载失败，请点击下方重试。",

      "ranking.customWeights": "自定义能力权重",
      "ranking.weightHint": "拖动滑块实时按 100% 归一化重排，详细规则见计分说明。",
      "ranking.resetWeights": "恢复默认",
      "ranking.filterAll": "全部",
      "ranking.filterOpen": "开源",
      "ranking.filterClosed": "闭源",
      "ranking.filterDomestic": "国内",
      "ranking.filterGlobal": "海外",
      "ranking.onlyQualified": "只看盲测达标模型",
      "ranking.searchPlaceholder": "搜索模型或厂商...",
      "ranking.sortWeighted": "按综合加权分",
      "ranking.sortElo": "按 LMArena 盲测分",
      "ranking.sortCoding": "按编程与前端分",
      "ranking.sortChinese": "按中文与写作分",
      "ranking.sortPrice": "按单价从低到高",
      "ranking.colRank": "排名",
      "ranking.changeCompared": "较上一评分日期 {date} 的排名变化",
      "ranking.ruleUpdatedBadge": "规则已更新",
      "ranking.ruleUpdatedNote": "计分或排名规则已更新，暂不对比历史名次。",
      "ranking.newEntry": "新上榜",
      "ranking.colModel": "模型",
      "ranking.colScore": "综合得分",
      "ranking.colSource": "盲测与评测来源",
      "ranking.colCost": "上下文与成本（每10万字）",
      "ranking.colAction": "操作",
      "ranking.btnDetail": "详情",
      "ranking.btnCompare": "对比",
      "ranking.btnSelected": "已选",
      "ranking.emptyFiltered": "没有匹配当前筛选条件的模型。",
      "ranking.loading": "正在加载实时榜单与评测数据，请稍候...",
      "ranking.insufficientBadge": "数据不足",
      "ranking.insufficientTitle": "数据不足 · 仅供参考（{count} 款）",
      "ranking.insufficientNote": "官方盲测覆盖少于 {min}/9，暂不参与各家旗舰榜正式排名，不代表模型能力较弱。",

      "flagship.estimateNotice": "按本站评分估算，不代表实际体验等同。",
      "flagship.rulesLink": "查看计分与对标规则",
      "flagship.vendorTitle": "各家旗舰榜",
      "flagship.vendorDesc": "每家厂商取正式榜（盲测 ≥5/9）综合得分最高的一款，无达标型号者列入数据不足。",
      "flagship.insufficientVendorTitle": "数据不足厂商（{count} 家）",
      "flagship.benchTitle": "国内对标表",
      "flagship.benchDesc": "按不含价格的五维能力分匹配最接近的国外正式榜模型。",
      "bench.vsLabel": "对标",
      "bench.diffPrefix": "总分差",
      "bench.capScoreShort": "能力分",
      "bench.closeBadge": "接近",
      "bench.refOnlyBadge": "数据不足，仅供参考",
      "bench.gapBadge": "有一定差距",
      "bench.higherPrefix": "高",
      "bench.behindPrefix": "落后",
      "bench.tieText": "持平",
      "bench.pointUnit": "分",
      "bench.structCloseBadge": "总分接近，能力结构不同",
      "bench.structDiffBadge": "能力结构不同",
      "bench.expand": "展开 ▾",
      "bench.collapse": "收起 ▴",
      "bench.dimDiffLabel": "各维度分差（国内 − 国外）",
      "bench.priceCompareLabel": "两者价格（每10万字估算）",
      "bench.textOnlyNote": "多模态：不支持图像输入（按基线50分计）",

      "compare.title": "多模型横向对比",
      "compare.desc": "选择 2～4 款模型同台对比核心能力与性价比。",
      "compare.comboTop3": "全球三大旗舰",
      "compare.comboDomestic3": "国产主力三强",
      "compare.comboOpen3": "开源代表三强",
      "compare.radarTitle": "六维能力雷达图",
      "compare.radarHintDesktop": "悬停下方模型名称可单独高亮。",
      "compare.radarHintMobile": "点击下方模型名称可单独高亮。",
      "compare.quadrantTitle": "能力 vs 价格性价比象限图",
      "compare.quadrantDesc": "越靠左上角代表能力更强、价格更低。",
      "compare.quadrantNote": "横轴为对数单价，纵轴为{axis}，{verb}圆点可查看得分与价格。",
      "compare.matrixTitle": "规格与分项表现逐项对比",
      "compare.matrixDesc": "逐项标明官方盲测、补充评测源或 API 定价。",
      "compare.priceNote": "每 10 万字价格为估算值，实际因模型分词和汇率而异（详见计分说明）。",

      "news.title": "AI 大模型实时动向",
      "news.desc": "自动汇聚国内外主流大模型发布、评测与开源动态。",
      "news.refreshBtn": "刷新动向",
      "news.filterCategory": "事件类型",
      "news.filterVendor": "厂商标签",
      "news.searchPlaceholder": "输入关键词搜索动向...",
      "news.emptyFiltered": "当前筛选条件下暂无动向。",

      "sources.backToRanking": "← 返回榜单",
      "sources.cloudTitle": "云端 24 小时自动同步",
      "sources.cloudDesc": "公开版由 GitHub Actions 每 30 分钟自动抓取更新，遇限流自动重试并保留上次成功数据。",
      "sources.localTitle": "自动同步频率",
      "sources.localDesc": "本地服务运行时后台定时静默更新榜单、价格与资讯。",
      "sources.addTitle": "添加自定义 RSS 订阅源",
      "sources.addDesc": "支持任意公开 RSS 2.0 / Atom 订阅链接。",
      "sources.statusTitle": "数据源运行状态",
      "sources.statusDesc": "单源异常不影响其余数据源同步。",
      "sources.syncAllBtn": "立即全部同步",
      "sources.logsTitle": "最近采集记录",

      "footer.modePublic": "AI大模型雷达 · 免费公开网站（云端自动更新）",
      "footer.modeLocal": "AI大模型雷达 · 本地与公网双模式",
      "footer.guideLink": "排名说明",
      "footer.sourcesLink": "采集与数据源",
      "footer.methodologyLink": "计分说明",

      "guide.bannerTag": "公告",
      "guide.bannerMsg": "榜单数据来源、综合得分权重、数据不足标注及价格换算规则已整理上线。",
      "guide.bannerLink": "查看排名说明 →",
      "guide.title": "AI 大模型雷达排名说明",
      "guide.backToRanking": "← 返回榜单",
    },
    // 预留英文扩展：下一步只需补充 en 键值即可一键切换全站中英文
    en: {},
  };

  const I18N = {
    locale: "zh-CN",
    messages: MESSAGES,
    t(key, vars = {}) {
      const pack = MESSAGES[this.locale] || MESSAGES["zh-CN"];
      let tmpl = pack[key] ?? MESSAGES["zh-CN"][key] ?? key;
      for (const [k, v] of Object.entries(vars)) {
        tmpl = tmpl.replaceAll(`{${k}}`, String(v ?? ""));
      }
      return tmpl;
    },
    applyDom(root = document) {
      root.querySelectorAll("[data-i18n]").forEach((el) => {
        el.textContent = this.t(el.dataset.i18n);
      });
      root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
        el.setAttribute("placeholder", this.t(el.dataset.i18nPlaceholder));
      });
      root.querySelectorAll("[data-i18n-title]").forEach((el) => {
        el.setAttribute("title", this.t(el.dataset.i18nTitle));
      });
    },
  };

  window.RADAR_I18N = I18N;
})();
