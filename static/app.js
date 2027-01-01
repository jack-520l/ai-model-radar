/* AI大模型雷达 V5 — 免费公网公开版 (GitHub Pages + Actions 自动采集) & 本地多端双模式无缝兼容 */
(() => {
  const COMPARE_COLORS = ["#2563eb", "#0d9488", "#d97706", "#db2777"];
  const USD_TO_CNY = 7.2;

  const TAG_RULES = [
    ["OpenAI", ["openai", "chatgpt", "gpt-5", "gpt-6", "o3", "o4", "astra", "sora"]],
    ["Google Gemini", ["gemini", "google ai", "deepmind", "gemma", "carbon", "argon", "neon", "hydrogen", "helium"]],
    ["Anthropic Claude", ["anthropic", "claude", "opus", "sonnet", "fable", "haiku"]],
    ["DeepSeek", ["deepseek", "深度求索"]],
    ["通义千问 Qwen", ["qwen", "通义", "千问", "阿里云"]],
    ["智谱 GLM", ["zhipu", "智谱", "glm-", "glm ", "chatglm", "z.ai"]],
    ["Kimi", ["kimi", "moonshot", "月之暗面"]],
    ["Xiaomi MiMo", ["mimo", "xiaomi", "小米"]],
    ["MiniMax", ["minimax"]],
    ["Meta", ["meta ai", "llama", "muse wonder", "muse spark"]],
    ["xAI Grok", ["xai", "grok"]],
    ["百度文心", ["ernie", "文心", "baidu", "百度"]],
    ["字节豆包", ["doubao", "dola seed", "seed-2.", "seed2.", "豆包", "bytedance", "字节跳动"]],
    ["腾讯混元", ["hunyuan", "hy4", "腾讯混元", "tencent"]],
    ["阶跃星辰", ["stepfun", "step-5", "step 5", "step-3", "阶跃星辰"]],
    ["Mistral", ["mistral", "mixtral"]],
    ["Microsoft AI", ["mai-code", "microsoft ai", "phi-"]],
  ];

  const state = {
    isStaticPublic: false,
    exportedAt: "",
    publicInfo: {
      public_url: "https://jack-520l.github.io/ai-model-radar/",
      repo_url: "https://github.com/jack-520l/ai-model-radar",
      actions_url: "https://github.com/jack-520l/ai-model-radar/actions",
      host_provider: "GitHub Pages + GitHub Actions 免费云端托管",
    },
    models: [],
    dimensions: [],
    features: [],
    presets: [],
    boardsMeta: [],
    defaultWeights: {},
    weights: {},
    activePresetId: "balanced",
    weightsExpanded: false,
    categories: [],
    vendorTags: [],
    news: [],
    sources: [],
    logs: [],
    settings: { auto_interval_minutes: 15 },
    syncState: { is_collecting: false, last_sync_at: "", next_sync_at: "", last_summary: "" },
    summaryStats: {},
    accessInfo: { local_url: "http://127.0.0.1:8765", primary_lan_url: "http://127.0.0.1:8765", lan_urls: [], port: 8765 },
    activeTab: "ranking",
    modelFilter: "all",
    modelSearch: "",
    modelSort: "weighted",
    dockCompareIds: [],
    compareIds: ["gpt-6-3-astra-max", "claude-opus-5-6", "claude-fable-5-2"],
    radarHighlightId: null,
    newsCategory: "全部",
    newsTag: "全部",
    newsSearch: "",
    pollTimer: null,
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function isKnownStaticHost() {
    const h = (window.location.hostname || "").toLowerCase();
    return (
      window.location.protocol === "file:" ||
      h.endsWith(".github.io") ||
      h.endsWith(".pages.dev") ||
      h.endsWith(".netlify.app") ||
      h.endsWith(".vercel.app")
    );
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isNum(v) {
    return v !== null && v !== undefined && Number.isFinite(Number(v));
  }

  function hasAnyPrice(m) {
    return isNum(m.input_price) && isNum(m.output_price) && (Number(m.input_price) > 0 || Number(m.output_price) > 0);
  }

  function computeCostScoreJs(inPrice, outPrice) {
    const blended = Math.max(0, Number(inPrice) * 0.75 + Number(outPrice) * 0.25);
    if (blended <= 0.06) return 99.0;
    const sc = 99.0 - 17.5 * Math.log10(blended / 0.06);
    return Math.round(Math.max(52.0, Math.min(99.0, sc)) * 10) / 10;
  }

  function detectTagsJs(blobText) {
    const low = String(blobText || "").toLowerCase();
    const out = [];
    for (const [tag, kws] of TAG_RULES) {
      if (kws.some((k) => low.includes(k))) out.push(tag);
      if (out.length >= 4) break;
    }
    return out;
  }

  function showToast(msg, type = "ok") {
    const box = $("#toastContainer");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(okMsg, "ok"),
        () => showToast(`请手动复制：${text}`, "ok")
      );
    } else {
      showToast(`请手动复制：${text}`, "ok");
    }
  }

  function formatContext(k) {
    if (!isNum(k)) return "未知";
    if (k >= 1000) return `${(k / 1000).toFixed(k % 1000 === 0 ? 0 : 1)}M`;
    return `${k}K`;
  }

  function avgPrice(m) {
    if (!hasAnyPrice(m)) return null;
    return Number(m.input_price) * 0.75 + Number(m.output_price) * 0.25;
  }

  function priceToCnyHint(m) {
    if (!hasAnyPrice(m)) return "暂无公开标准价";
    const costCny = (Number(m.input_price) * 0.1 + Number(m.output_price) * 0.02) * USD_TO_CNY;
    return `约 ¥${costCny.toFixed(2)} / 10万字`;
  }

  function formatRelativeTime(iso) {
    if (!iso) return "刚刚";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
    const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000);
    if (diffSec < 60) return "刚刚";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
    if (diffSec < 86400 * 14) return `${Math.floor(diffSec / 86400)} 天前`;
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  function formatClockTime(iso) {
    if (!iso) return "尚未同步";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}:${String(dt.getSeconds()).padStart(2, "0")}`;
  }

  function normalizeWeights(rawWeights) {
    const keys = state.dimensions.map((d) => d.key);
    const sum = keys.reduce((acc, k) => acc + Math.max(0, Number(rawWeights[k] || 0)), 0);
    const out = {};
    if (sum <= 0) {
      keys.forEach((k) => { out[k] = 100 / keys.length; });
      return out;
    }
    keys.forEach((k) => { out[k] = (Math.max(0, Number(rawWeights[k] || 0)) / sum) * 100; });
    return out;
  }

  function computeIntPercents(norm) {
    const parts = state.dimensions.map((d) => {
      const exact = norm[d.key] || 0;
      const floored = Math.floor(exact);
      return { key: d.key, val: floored, rem: exact - floored };
    });
    let diff = 100 - parts.reduce((a, b) => a + b.val, 0);
    parts.slice().sort((a, b) => b.rem - a.rem).forEach((p) => {
      if (diff > 0) { p.val += 1; diff -= 1; }
    });
    return Object.fromEntries(parts.map((p) => [p.key, p.val]));
  }

  function computeWeightedScore(model, normWeights) {
    let total = 0;
    let activeWeight = 0;
    state.dimensions.forEach((d) => {
      const w = normWeights[d.key] || 0;
      if (w <= 0) return;
      const val = model.dimensions[d.key];
      if (isNum(val)) {
        total += Number(val) * w;
        activeWeight += w;
      }
    });
    return activeWeight > 0 ? total / activeWeight : null;
  }

  function buildHfVerifyUrl(config, modelName) {
    if (!config || !modelName) return "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset";
    const params = new URLSearchParams({
      dataset: "lmarena-ai/leaderboard-dataset",
      config,
      split: "latest",
      where: `"model_name"='${modelName}'`,
      offset: "0",
      length: "50",
    });
    return `https://datasets-server.huggingface.co/filter?${params.toString()}`;
  }

  function getModelById(id) {
    return state.models.find((m) => m.id === id);
  }

  function getCategoryBadgeClass(cat) {
    if (cat === "榜单与评测") return "badge-primary";
    if (cat === "开源生态") return "badge-live";
    if (cat === "API与价格") return "badge-warn";
    return "";
  }

  function initTheme() {
    if (localStorage.getItem("radar-theme") === "dark") {
      document.body.classList.add("theme-dark");
      $("#btnThemeToggle").textContent = "☀️";
    }
    $("#btnThemeToggle").addEventListener("click", () => {
      const dark = document.body.classList.toggle("theme-dark");
      $("#btnThemeToggle").textContent = dark ? "☀️" : "🌙";
      localStorage.setItem("radar-theme", dark ? "dark" : "light");
    });
  }

  async function fetchBootstrapPayload() {
    if (isKnownStaticHost()) {
      const resp = await fetch(`./data/bootstrap.json?t=${Date.now()}`, { cache: "no-store" });
      if (!resp.ok) throw new Error("云端快照加载失败");
      const data = await resp.json();
      return { data, isStatic: true };
    }
    try {
      const resp = await fetch("./api/bootstrap", { cache: "no-store" });
      if (resp.ok) {
        const ct = resp.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const data = await resp.json();
          return { data, isStatic: Boolean(data.static_mode) };
        }
      }
    } catch {
      // 回退至静态快照模式
    }
    const resp = await fetch(`./data/bootstrap.json?t=${Date.now()}`, { cache: "no-store" });
    if (!resp.ok) throw new Error("接口与静态快照均加载失败");
    const data = await resp.json();
    return { data, isStatic: true };
  }

  function applyBootstrapData(data, isStatic, preserveWeights = false) {
    state.isStaticPublic = isStatic;
    state.exportedAt = data.exported_at || state.exportedAt;
    state.publicInfo = data.public_info || state.publicInfo;
    state.models = data.models || [];
    state.dimensions = data.dimensions || [];
    state.features = data.features || [];
    state.presets = data.presets || [];
    state.boardsMeta = data.boards_meta || [];
    state.defaultWeights = { ...data.default_weights };
    if (!preserveWeights || !Object.keys(state.weights).length) {
      state.weights = { ...data.default_weights };
    }
    state.categories = data.categories || [];
    state.vendorTags = data.vendor_tags || [];
    state.news = data.news || [];
    state.sources = data.sources || [];
    state.logs = data.logs || [];
    state.settings = data.settings || { auto_interval_minutes: isStatic ? 30 : 15 };
    state.syncState = data.sync_state || state.syncState;
    state.summaryStats = data.summary_stats || {};
    state.accessInfo = data.access_info || state.accessInfo;

    const validIds = new Set(state.models.map((m) => m.id));
    state.compareIds = state.compareIds.filter((id) => validIds.has(id));
    if (state.compareIds.length < 2) {
      state.compareIds = state.models.slice(0, 3).map((m) => m.id);
    }

    const shareBtn = $("#btnMobileAccess");
    if (shareBtn) {
      shareBtn.textContent = state.isStaticPublic ? "🌐 分享网址" : "📱 手机/公网";
    }
    const footerMode = $("#footerModeText");
    if (footerMode) {
      footerMode.textContent = state.isStaticPublic
        ? "AI大模型雷达 · 免费公开网站（GitHub Pages + Actions 云端自动更新）"
        : "AI大模型雷达 · 本地多端共享 + 免费公网双模式";
    }
  }

  async function loadBootstrap() {
    try {
      const { data, isStatic } = await fetchBootstrapPayload();
      applyBootstrapData(data, isStatic, false);
      renderAll();
      startStatusPolling();
    } catch (err) {
      showToast(`加载数据失败：${err.message}`, "error");
    }
  }

  async function fetchJsonWithTimeout(url, timeoutMs = 6000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const resp = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function mergeNewsItems(newItems) {
    const seen = new Set(state.news.map((n) => `${(n.url || "").toLowerCase()}|${(n.title || "").toLowerCase()}`));
    let added = 0;
    for (const item of newItems) {
      const key = `${(item.url || "").toLowerCase()}|${(item.title || "").toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      state.news.unshift(item);
      added += 1;
    }
    state.news.sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")));
    if (state.news.length > 140) state.news.length = 140;
    state.summaryStats.news_count = Math.max(state.summaryStats.news_count || 0, state.news.length);
    return added;
  }

  async function refreshPublicLiveFeedsInBrowser() {
    let priceUpdated = 0;
    let addedNews = 0;

    const tasks = await Promise.allSettled([
      fetchJsonWithTimeout("https://openrouter.ai/api/v1/models", 6500),
      fetchJsonWithTimeout(
        "https://hn.algolia.com/api/v1/search_by_date?query=LLM%20OR%20GPT%20OR%20Claude%20OR%20Gemini%20OR%20DeepSeek%20OR%20Qwen&tags=story&hitsPerPage=10",
        6000
      ),
    ]);

    if (tasks[0].status === "fulfilled" && Array.isArray(tasks[0].value?.data)) {
      const remoteList = tasks[0].value.data;
      const standardMap = new Map();
      for (const rm of remoteList) {
        const rid = String(rm.id || "").trim().toLowerCase();
        if (!rid || rid.includes(":") || rid.startsWith("~")) continue;
        standardMap.set(rid, rm);
      }

      for (const lm of state.models) {
        const cands = Array.isArray(lm.openrouter_ids) ? lm.openrouter_ids : [];
        let matched = null;
        for (const c of cands) {
          const hit = standardMap.get(String(c || "").trim().toLowerCase());
          if (hit) { matched = hit; break; }
        }
        if (!matched) continue;
        const inP = Number(matched.pricing?.prompt || 0) * 1e6;
        const outP = Number(matched.pricing?.completion || 0) * 1e6;
        if ((Number.isFinite(inP) && inP > 0) || (Number.isFinite(outP) && outP > 0)) {
          lm.input_price = Math.round(inP * 10000) / 10000;
          lm.output_price = Math.round(outP * 10000) / 10000;
          lm.openrouter_matched_id = matched.id;
          lm.price_source = "OpenRouter 标准定价";
          if (matched.context_length >= 4000) lm.context_k = Math.round(matched.context_length / 1000);
          const cs = computeCostScoreJs(lm.input_price, lm.output_price);
          lm.dimensions.efficiency = cs;
          lm.features.speed_cost = cs;
          priceUpdated += 1;
        }
      }

      const focusPrefixes = ["openai/", "google/", "anthropic/", "deepseek/", "qwen/", "z-ai/", "moonshotai/", "xiaomi/", "minimax/", "meta/", "x-ai/"];
      const latestOr = Array.from(standardMap.values())
        .filter((rm) => focusPrefixes.some((p) => String(rm.id || "").toLowerCase().startsWith(p)))
        .sort((a, b) => (b.created || 0) - (a.created || 0))
        .slice(0, 5)
        .map((rm) => {
          const inP = (Number(rm.pricing?.prompt || 0) * 1e6).toFixed(2);
          const outP = (Number(rm.pricing?.completion || 0) * 1e6).toFixed(2);
          const ctxTxt = rm.context_length ? `${Math.round(rm.context_length / 1000)}K` : "未知";
          const pubIso = rm.created ? new Date(rm.created * 1000).toISOString() : new Date().toISOString();
          const title = `OpenRouter 正式上架：${rm.name || rm.id}`;
          const summary = `标准 API 单价：输入 $${inP} / 百万，输出 $${outP} / 百万；上下文 ${ctxTxt} tokens。`;
          return {
            title,
            summary,
            url: `https://openrouter.ai/models/${rm.id}`,
            source_name: "OpenRouter 实时模型库",
            category: "API与价格",
            tags: detectTagsJs(`${rm.id} ${title}`),
            published_at: pubIso,
          };
        });
      addedNews += mergeNewsItems(latestOr);
    }

    if (tasks[1].status === "fulfilled" && Array.isArray(tasks[1].value?.hits)) {
      const hnItems = tasks[1].value.hits
        .filter((h) => h && h.title)
        .slice(0, 8)
        .map((h) => {
          const title = String(h.title).trim();
          const summary = `Hacker News 社区热议（${h.points || 0} 赞 / ${h.num_comments || 0} 条讨论）。`;
          return {
            title,
            summary,
            url: h.url || `https://news.ycombinator.com/item?id=${h.objectID || ""}`,
            source_name: "Hacker News AI 社区热议",
            category: "行业动态",
            tags: detectTagsJs(title),
            published_at: h.created_at || new Date().toISOString(),
          };
        });
      addedNews += mergeNewsItems(hnItems);
    }

    return { priceUpdated, addedNews };
  }

  async function refreshStatus() {
    if (state.isStaticPublic) {
      try {
        const resp = await fetch(`./data/bootstrap.json?t=${Date.now()}`, { cache: "no-store" });
        if (!resp.ok) return;
        const bd = await resp.json();
        applyBootstrapData(bd, true, true);
        renderSyncBanner();
        renderSummaryStrip();
        renderRankingTable();
        renderNewsTab();
        if (state.activeTab === "compare") renderCompareTab();
        if (state.activeTab === "sources") renderSourcesTab();
      } catch {
        // 忽略偶发网络波动
      }
      return;
    }

    try {
      const resp = await fetch("./api/status", { cache: "no-store" });
      if (!resp.ok) return;
      const data = await resp.json();
      const wasCollecting = state.syncState.is_collecting;
      state.syncState = data.sync_state || state.syncState;
      state.sources = data.sources || state.sources;
      state.logs = data.logs || state.logs;
      state.summaryStats = data.summary_stats || state.summaryStats;
      state.settings = data.settings || state.settings;

      renderSyncBanner();
      if (state.activeTab === "sources") renderSourcesTab();

      if (wasCollecting && !state.syncState.is_collecting) {
        const bootResp = await fetch("./api/bootstrap", { cache: "no-store" });
        if (bootResp.ok) {
          const bd = await bootResp.json();
          applyBootstrapData(bd, false, true);
        }
        renderSummaryStrip();
        renderRankingTable();
        renderNewsTab();
        renderMobileAccessModal();
        if (state.activeTab === "compare") renderCompareTab();
        showToast(state.syncState.last_summary || "同步完成", "ok");
      }
    } catch {
      // 忽略偶发波动
    }
  }

  function startStatusPolling() {
    if (state.pollTimer) clearInterval(state.pollTimer);
    // 公网静态模式每 5 分钟静默拉取最新云端快照；本地后端模式每 3.2 秒轮询采集进度
    const intervalMs = state.isStaticPublic ? 300000 : 3200;
    state.pollTimer = setInterval(refreshStatus, intervalMs);
  }

  async function triggerCollectNow() {
    if (state.isStaticPublic) {
      state.syncState.is_collecting = true;
      renderSyncBanner();
      try {
        const resp = await fetch(`./data/bootstrap.json?t=${Date.now()}`, { cache: "no-store" });
        if (resp.ok) {
          const bd = await resp.json();
          applyBootstrapData(bd, true, true);
          state.syncState.is_collecting = true;
        }
        const liveRes = await refreshPublicLiveFeedsInBrowser();
        const nowIso = new Date().toISOString();
        state.syncState.is_collecting = false;
        state.syncState.last_sync_at = nowIso;
        state.syncState.last_summary = `已拉取云端最新快照，并实时核验 ${liveRes.priceUpdated} 款模型定价${liveRes.addedNews ? `、新增 ${liveRes.addedNews} 条最新动向` : ""}`;
        renderAll();
        showToast(state.syncState.last_summary, "ok");
      } catch (err) {
        state.syncState.is_collecting = false;
        renderSyncBanner();
        showToast(`刷新失败：${err.message}`, "error");
      }
      return;
    }

    try {
      const resp = await fetch("./api/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await resp.json();
      state.syncState = data.sync_state || state.syncState;
      renderSyncBanner();
      showToast(data.message || "已开始同步", "ok");
    } catch (err) {
      showToast(`同步失败：${err.message}`, "error");
    }
  }

  function renderAll() {
    renderSyncBanner();
    renderSummaryStrip();
    renderPresetsAndSliders();
    renderRankingTable();
    renderNewsFilters();
    renderNewsTab();
    renderCompareTab();
    renderSourcesTab();
    renderCompareDock();
    renderMethodologyModal();
    renderMobileAccessModal();
  }

  function renderSyncBanner() {
    const collecting = Boolean(state.syncState.is_collecting);
    $("#syncDot").classList.toggle("syncing", collecting);
    const okCount = state.summaryStats.source_ok ?? 0;
    const totalCount = state.summaryStats.source_total ?? state.sources.length;
    $("#syncText").textContent = collecting
      ? "正在同步..."
      : state.isStaticPublic
        ? `云端自动同步 (${okCount}/${totalCount})`
        : `已同步 (${okCount}/${totalCount})`;
    [$("#btnCollectNow"), $("#btnCollectInNews"), $("#btnCollectInSources")].forEach((b) => {
      if (b) b.disabled = collecting;
    });
    if ($("#btnCollectNow")) $("#btnCollectNow").textContent = collecting ? "同步中" : "同步";
    if ($("#detailLastSync")) {
      $("#detailLastSync").textContent = formatClockTime(state.syncState.last_sync_at);
      $("#detailNextSync").textContent = state.isStaticPublic
        ? `GitHub Actions 云端每 ${state.settings.auto_interval_minutes || 30} 分钟自动抓取发布`
        : state.syncState.next_sync_at
          ? `${formatClockTime(state.syncState.next_sync_at)}（每 ${state.settings.auto_interval_minutes} 分钟）`
          : "等待调度";
      $("#detailLastSummary").textContent = state.syncState.last_summary || "等待首次采集";
    }
  }

  function renderSummaryStrip() {
    const fullLive = state.models.filter((m) => m.verified_count === 10).length;
    const latestDate = state.models.map((m) => m.arena_publish_date).filter(Boolean).sort().pop() || "同步中";
    $("#summaryLine").textContent = `${state.models.length} 款模型完整参评 · ${fullLive} 款全项盲测 / ${state.models.length - fullLive} 款含标注补充评测（快照 ${latestDate}）`;
    const latest = state.news[0];
    if (latest) {
      $("#latestHeadlineText").textContent = latest.title;
      $("#headlineMoreCount").textContent = `全部 ${state.news.length} 条 →`;
    }
  }

  function renderPresetsAndSliders() {
    const presetBar = $("#presetBar");
    presetBar.innerHTML = state.presets
      .map((p) => `<button class="preset-btn ${state.activePresetId === p.id ? "active" : ""}" data-preset="${esc(p.id)}" title="${esc(p.desc)}">${esc(p.name)}</button>`)
      .join("");
    presetBar.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = state.presets.find((x) => x.id === btn.dataset.preset);
        if (!p) return;
        state.activePresetId = p.id;
        state.weights = { ...p.weights };
        renderPresetsAndSliders();
        renderRankingTable();
        if (state.activeTab === "compare") renderCompareTab();
      });
    });

    const norm = normalizeWeights(state.weights);
    const pctMap = computeIntPercents(norm);
    const slidersGrid = $("#slidersGrid");
    slidersGrid.innerHTML = state.dimensions
      .map(
        (d) => `
        <div class="slider-box">
          <div class="slider-head">
            <span>${esc(d.name)}</span>
            <span id="pct-${esc(d.key)}" style="color:${esc(d.color)}">${pctMap[d.key] ?? 0}%</span>
          </div>
          <input class="slider-input" type="range" min="0" max="60" step="1" value="${Number(state.weights[d.key] ?? 0)}" data-dim="${esc(d.key)}" />
          <div class="slider-tip">${esc(d.board_hint)}</div>
        </div>`
      )
      .join("");
    slidersGrid.querySelectorAll(".slider-input").forEach((input) => {
      input.addEventListener("input", () => {
        state.activePresetId = "custom";
        state.weights[input.dataset.dim] = Number(input.value);
        presetBar.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
        updateWeightStackOnly();
        renderRankingTable();
        if (state.activeTab === "compare") renderCompareTab();
      });
    });
    updateWeightStackOnly();
  }

  function updateWeightStackOnly() {
    const norm = normalizeWeights(state.weights);
    const pctMap = computeIntPercents(norm);
    state.dimensions.forEach((d) => {
      const el = $(`#pct-${d.key}`);
      if (el) el.textContent = `${pctMap[d.key] ?? 0}%`;
    });
    $("#weightStackBar").innerHTML = state.dimensions
      .map((d) => `<div class="weight-stack-seg" style="width:${(norm[d.key] || 0).toFixed(2)}%;background:${esc(d.color)}"></div>`)
      .join("");
    $("#weightStackLegend").innerHTML = state.dimensions
      .map((d) => `<span class="legend-item"><span class="legend-dot" style="background:${esc(d.color)}"></span>${esc(d.short)} ${pctMap[d.key] ?? 0}%</span>`)
      .join("");
  }

  function renderRankingTable() {
    const norm = normalizeWeights(state.weights);
    const q = state.modelSearch.trim().toLowerCase();

    let rows = state.models.map((m) => ({
      ...m,
      weighted: computeWeightedScore(m, norm),
      avgP: avgPrice(m),
    }));

    if (state.modelFilter === "open") rows = rows.filter((m) => m.license_type === "开源权重");
    else if (state.modelFilter === "closed") rows = rows.filter((m) => m.license_type === "闭源商业");
    else if (state.modelFilter === "domestic") rows = rows.filter((m) => m.region === "国内");
    else if (state.modelFilter === "global") rows = rows.filter((m) => m.region === "海外");

    if (q) {
      rows = rows.filter(
        (m) => m.name.toLowerCase().includes(q) || m.vendor.toLowerCase().includes(q) || m.tagline.toLowerCase().includes(q)
      );
    }

    const cmpNullableDesc = (a, b) => (isNum(b) ? Number(b) : -Infinity) - (isNum(a) ? Number(a) : -Infinity);

    if (state.modelSort === "elo") rows.sort((a, b) => cmpNullableDesc(a.arena_elo, b.arena_elo));
    else if (state.modelSort === "coding") rows.sort((a, b) => cmpNullableDesc(a.dimensions.coding, b.dimensions.coding));
    else if (state.modelSort === "chinese") rows.sort((a, b) => cmpNullableDesc(a.dimensions.language, b.dimensions.language));
    else if (state.modelSort === "price_asc") {
      rows.sort((a, b) => (isNum(a.avgP) ? Number(a.avgP) : Infinity) - (isNum(b.avgP) ? Number(b.avgP) : Infinity));
    } else {
      rows.sort((a, b) => cmpNullableDesc(a.weighted, b.weighted));
    }

    const tbody = $("#rankingTableBody");
    const empty = $("#rankingEmpty");
    if (!rows.length) {
      tbody.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");

    tbody.innerHTML = rows
      .map((m, idx) => {
        const rank = idx + 1;
        const badgeCls = rank === 1 ? "top1" : rank === 2 ? "top2" : rank === 3 ? "top3" : "";
        const inDock = state.dockCompareIds.includes(m.id);
        const ev = m.evidence || {};
        const highlights = Array.isArray(ev._highlights) ? ev._highlights : [];
        const extSources = Array.isArray(ev._ext_sources) ? ev._ext_sources : [];

        const eloTitle = isNum(m.arena_elo)
          ? `${m.arena_elo} Elo${isNum(m.arena_rank) ? ` (#${m.arena_rank})` : ""}`
          : `<span class="ext-source-note">无总榜官方盲测</span>`;

        let sourceNote = "";
        if (extSources.length > 0) {
          sourceNote = `<div class="sub-text"><span class="ext-source-note">无完整盲测</span> · 补充 ${esc(extSources.slice(0, 2).join(" / "))}</div>`;
        } else if (highlights.length > 0) {
          sourceNote = `<div class="sub-text"><span class="highlight-tags">${esc(highlights.join(" · "))}</span></div>`;
        } else {
          sourceNote = `<div class="sub-text">${m.arena_votes ? `${m.arena_votes.toLocaleString()} 票` : "同步中"} · 10/10 全盲测</div>`;
        }

        const scoreCell = isNum(m.weighted)
          ? `<div class="score-wrap">
              <span class="score-num">${m.weighted.toFixed(1)}</span>
              <div class="progress-track"><div class="progress-fill" style="width:${Math.max(8, Math.min(100, m.weighted)).toFixed(1)}%"></div></div>
            </div>`
          : `<span class="muted-sm">同步中</span>`;

        let priceLine = "";
        if (hasAnyPrice(m)) {
          const priceOrigin = m.openrouter_matched_id
            ? `$${m.input_price} / $${m.output_price} · ${formatContext(m.context_k)}`
            : `<span class="ext-source-note">无OpenRouter</span> · ${esc(m.price_source || "官方定价")} ($${m.input_price}/$${m.output_price})`;
          priceLine = `<div class="primary-metric">${priceToCnyHint(m)}</div><div class="sub-text">${priceOrigin}</div>`;
        } else {
          priceLine = `<div class="primary-metric muted-sm">暂无公开标准价</div><div class="sub-text">${formatContext(m.context_k)} 上下文</div>`;
        }

        return `
        <tr>
          <td><span class="rank-badge ${badgeCls}">${rank}</span></td>
          <td>
            <button class="model-name-btn" data-detail="${esc(m.id)}">${esc(m.name)}</button>
            <div class="model-sub">
              <span>${esc(m.vendor)} · ${esc(m.region)}</span>
              ${m.license_type === "开源权重" ? `<span class="tag-open">开源</span>` : ""}
              ${highlights.length && extSources.length ? `<span class="highlight-tags" style="font-size:11px;">${esc(highlights[0])}</span>` : ""}
            </div>
          </td>
          <td>${scoreCell}</td>
          <td>
            <div class="primary-metric">${eloTitle}</div>
            ${sourceNote}
          </td>
          <td>${priceLine}</td>
          <td>
            <div class="row-actions">
              <button class="btn btn-xs" data-detail="${esc(m.id)}">详情</button>
              <button class="btn btn-xs ${inDock ? "btn-compare-added" : ""}" data-toggle-dock="${esc(m.id)}">${inDock ? "已选" : "对比"}</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("[data-detail]").forEach((el) => {
      el.addEventListener("click", () => openModelDrawer(el.dataset.detail));
    });
    tbody.querySelectorAll("[data-toggle-dock]").forEach((el) => {
      el.addEventListener("click", () => toggleDockCompare(el.dataset.toggleDock));
    });
  }

  function renderEvidenceBadge(ev) {
    if (!ev) return `<span class="badge badge-est">等待同步</span>`;
    if (ev.source === "live") {
      const variantTxt = ev.matched_variant ? ` [${ev.matched_variant}]` : "";
      return `<span class="badge badge-live">官方盲测 · ${esc(ev.board)} ${esc(ev.detail)}${esc(variantTxt)}</span>`;
    }
    if (ev.source === "unsupported") {
      return `<span class="badge badge-est">无官方视觉盲测 · ${esc(ev.board)}：${esc(ev.detail)}</span>`;
    }
    return `<span class="badge badge-warn">无官方盲测数据 · 采用 ${esc(ev.board)}（${esc(ev.detail)}）</span>`;
  }

  function openModelDrawer(modelId) {
    const m = getModelById(modelId);
    if (!m) return;
    const norm = normalizeWeights(state.weights);
    const weighted = computeWeightedScore(m, norm);
    const ev = m.evidence || {};
    const validDimSum = state.dimensions.reduce((a, d) => a + (isNum(m.dimensions[d.key]) ? Number(m.dimensions[d.key]) : 0), 0) || 1;

    const verifyCfg = ev._verify_config || "text_style_control";
    const verifyModel = ev._verify_model || m.arena_matched_name || m.name;
    const hfJsonUrl = buildHfVerifyUrl(verifyCfg, verifyModel);
    const orUrl = m.openrouter_matched_id ? `https://openrouter.ai/models/${encodeURI(m.openrouter_matched_id)}` : "";

    $("#drawerHeaderContent").innerHTML = `
      <h2 class="drawer-title">${esc(m.name)}</h2>
      <div class="model-sub" style="margin-top:6px;">
        <span>${esc(m.vendor)} · ${esc(m.region)} · ${esc(m.license_name)}</span>
        ${isNum(weighted) ? `<span class="badge badge-primary">综合 ${weighted.toFixed(1)}</span>` : ""}
        <span class="badge ${m.verified_count === 10 ? "badge-live" : "badge-warn"}">${m.verified_count}/10 项官方盲测 · ${10 - m.verified_count} 项补充测试</span>
      </div>`;

    const dimsHtml = state.dimensions
      .map((d) => {
        const val = m.dimensions[d.key];
        const share = isNum(val) ? ((Number(val) / validDimSum) * 100).toFixed(1) : null;
        return `
        <div class="dna-row">
          <div class="dna-row-head">
            <span><strong>${esc(d.name)}</strong> ${share ? `<span class="muted-sm">（自身重心 ${share}%）</span>` : ""}</span>
            <span><strong>${isNum(val) ? Number(val).toFixed(1) : "—"}</strong></span>
          </div>
          ${isNum(val) ? `<div class="progress-track"><div class="progress-fill" style="width:${val}%;background:${esc(d.color)}"></div></div>` : ""}
          <div>${renderEvidenceBadge(ev[`dim_${d.key}`])}</div>
        </div>`;
      })
      .join("");

    const featsHtml = state.features
      .map((f) => {
        const val = m.features[f.key];
        return `
        <div class="dna-row">
          <div class="dna-row-head">
            <span><strong>${esc(f.name)}</strong></span>
            <span><strong>${isNum(val) ? Number(val).toFixed(1) : "—"}</strong></span>
          </div>
          ${isNum(val) ? `<div class="progress-track"><div class="progress-fill" style="width:${val}%"></div></div>` : ""}
          <div>${renderEvidenceBadge(ev[f.key])}</div>
        </div>`;
      })
      .join("");

    $("#drawerBody").innerHTML = `
      <div class="evidence-box">
        <div><strong>盲测溯源：</strong>${isNum(m.arena_elo) ? `LMArena 去水分总榜 #${m.arena_rank}（<code>${esc(m.arena_matched_name)}</code> · ${m.arena_votes.toLocaleString()} 票 · 快照 ${esc(m.arena_publish_date)}）` : `无 LMArena 文本总榜官方数据（已按已上榜专项盲测 + 下方标注的公开基准评测参与排名）`}</div>
        <div><strong>定价溯源：</strong>${m.openrouter_matched_id ? `OpenRouter 正式 ID <code>${esc(m.openrouter_matched_id)}</code>（已排除 batch/free 变体）` : (hasAnyPrice(m) ? `无 OpenRouter 官方数据 · 采用 <strong>${esc(m.price_source)}</strong>（$${m.input_price}/$${m.output_price}/M）` : "暂无公开 API 标准价")}</div>
        <div class="verify-links">
          <a class="verify-link" href="https://arena.ai/leaderboard" target="_blank" rel="noopener noreferrer">LMArena 官网榜单 ↗</a>
          <a class="verify-link" href="${esc(hfJsonUrl)}" target="_blank" rel="noopener noreferrer">该模型 HF 原始 JSON ↗</a>
          <a class="verify-link" href="https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset" target="_blank" rel="noopener noreferrer">HF 官方数据集 ↗</a>
          ${orUrl ? `<a class="verify-link" href="${esc(orUrl)}" target="_blank" rel="noopener noreferrer">OpenRouter 实时定价 ↗</a>` : ""}
        </div>
      </div>

      <div class="drawer-spec-grid">
        <div class="spec-tile">
          <div class="spec-tile-label">LMArena 主榜 (去水分)</div>
          <div class="spec-tile-val">${isNum(m.arena_elo) ? `${m.arena_elo} Elo` : "无总榜数据"}</div>
          <div class="spec-tile-sub">${isNum(m.arena_rank) ? `全球 #${m.arena_rank} · ${m.arena_votes.toLocaleString()} 票` : "按专项与公开基准参评"}</div>
        </div>
        <div class="spec-tile">
          <div class="spec-tile-label">上下文窗口</div>
          <div class="spec-tile-val">${formatContext(m.context_k)}</div>
          <div class="spec-tile-sub">约读 ${Math.max(1, Math.round((m.context_k || 128) * 0.075))} 万汉字</div>
        </div>
        <div class="spec-tile">
          <div class="spec-tile-label">API 单价</div>
          <div class="spec-tile-val">${hasAnyPrice(m) ? `$${m.input_price} / $${m.output_price}` : "暂无公开价"}</div>
          <div class="spec-tile-sub">${hasAnyPrice(m) ? priceToCnyHint(m) : "未公开"}</div>
        </div>
      </div>

      <section>
        <h3 class="drawer-section-title"><span>6 大核心能力与数据测试来源</span></h3>
        <div class="dna-bar-list">${dimsHtml}</div>
      </section>

      <section>
        <h3 class="drawer-section-title"><span>10 项具体功能表现与测试来源</span></h3>
        <div class="feature-bar-list">${featsHtml}</div>
      </section>

      <section class="pros-cons-grid">
        <div class="pc-box">
          <strong>优势特点</strong>
          <ul>${(m.pros || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
        </div>
        <div class="pc-box">
          <strong>注意事项</strong>
          <ul>${(m.cons || []).map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
        </div>
      </section>

      <div class="evidence-box"><strong>适用场景：</strong>${esc(m.best_for)}</div>
    `;

    $("#drawerBackdrop").classList.remove("hidden");
    $("#modelDrawer").classList.remove("hidden");
  }

  function closeModelDrawer() {
    $("#drawerBackdrop").classList.add("hidden");
    $("#modelDrawer").classList.add("hidden");
  }

  function renderMethodologyModal() {
    const boardsHtml = state.boardsMeta
      .map((b) => `<div class="board-mini-item"><strong>${esc(b.name)}</strong><div class="muted-sm">${esc(b.id)}</div></div>`)
      .join("");
    $("#methodologyBody").innerHTML = `
      <div class="evidence-box">
        <p style="margin:0 0 6px;"><strong>1. 第一优先级：LMArena 官方去水分盲测主榜（绿色标签）</strong></p>
        <p style="margin:0;">同步 <code>arena.ai/leaderboard</code> 默认开启的 Style Control 去格式水分主榜、WebDev 榜与 Agent 榜，同型号取最高已放榜思考档位并注明精确官方条目名。</p>
      </div>
      <div class="evidence-box">
        <p style="margin:0 0 6px;"><strong>2. 第二优先级：无官方盲测项同样正常参评，但明确标注补充评测集（琥珀色标签）</strong></p>
        <p style="margin:0;">若某模型刚发布或未进入某 LMArena 子榜 Top 100，系统采用权威公开基准测试（如 <code>GPQA Diamond</code>、<code>MMMU-Pro</code>、<code>DocVQA</code>、<code>Terminal-Bench</code>、<code>DeepSWE</code>、<code>SWE-bench Verified</code>、<code>LiveBench 2.0</code>、<code>SuperCLUE</code>、<code>火山引擎/百度千帆官方定价</code>）折算参与排名，并在该项旁醒目标注 <strong>“无官方盲测数据 · 采用 XX 测试”</strong>。</p>
      </div>
      <section>
        <h3 class="drawer-section-title"><span>已接入的 14 个 LMArena 官方盲测子榜</span></h3>
        <div class="board-grid-mini">${boardsHtml}</div>
      </section>
    `;
  }

  function renderMobileAccessModal() {
    const pubUrl = state.isStaticPublic
      ? window.location.href.split("#")[0].split("?")[0]
      : (state.publicInfo?.public_url || "https://jack-520l.github.io/ai-model-radar/");
    const repoUrl = state.publicInfo?.repo_url || "https://github.com/jack-520l/ai-model-radar";
    const actionsUrl = state.publicInfo?.actions_url || `${repoUrl}/actions`;

    if (state.isStaticPublic) {
      if ($("#mobileModalTitle")) $("#mobileModalTitle").textContent = "🌐 免费公开网站 · 手机与多人直接访问";
      if ($("#mobileModalSubtitle")) $("#mobileModalSubtitle").textContent = "永久免费 HTTPS 公网托管 · 无需同一 Wi-Fi · 无需本地电脑开机";

      $("#mobileAccessBody").innerHTML = `
        <div class="evidence-box">
          <p style="margin:0 0 4px;"><strong>1. 永久免费公开网址（任何人、任何手机浏览器或微信均可直接打开）</strong></p>
          <p style="margin:0;">复制下方 HTTPS 链接发给朋友、同事或在手机 Safari / Chrome / 微信中打开，无需安装任何软件，即使你的个人电脑关机也 24 小时在线：</p>
          <div class="lan-url-box">
            <span id="primaryPublicUrlText">${esc(pubUrl)}</span>
            <button type="button" class="btn btn-primary btn-xs" id="btnCopyPublicUrl">复制公开网址</button>
          </div>
        </div>

        <div class="evidence-box">
          <p style="margin:0 0 4px;"><strong>2. 公开网站的自动收集信息是怎么运行的？</strong></p>
          <ul style="margin:6px 0 0;padding-left:18px;">
            <li><strong>云端定时抓取（免费）：</strong>由 GitHub Actions 云端任务每 30 分钟自动执行 Python 采集引擎，并行抓取 LMArena 14 个官方盲测子榜、OpenRouter 标准定价与国内外 8 大 AI 资讯源并自动部署到全球 CDN。</li>
            <li><strong>浏览器实时直连：</strong>访客点击右上角 <strong>「同步」</strong> 按钮时，浏览器还会直接拉取最新云端快照与 OpenRouter / Hacker News 实时公开接口数据。</li>
          </ul>
          <div class="verify-links" style="margin-top:8px;">
            <a class="verify-link" href="${esc(actionsUrl)}" target="_blank" rel="noopener noreferrer">查看云端自动采集日志 (GitHub Actions) ↗</a>
            <a class="verify-link" href="${esc(repoUrl)}" target="_blank" rel="noopener noreferrer">查看开源项目仓库 ↗</a>
          </div>
        </div>
      `;

      const copyPub = $("#btnCopyPublicUrl");
      if (copyPub) copyPub.addEventListener("click", () => copyText(pubUrl, `已复制公开网址：${pubUrl}`));
      return;
    }

    // 本地服务模式：同时展示已部署的免费公开网址 + 局域网直连地址
    if ($("#mobileModalTitle")) $("#mobileModalTitle").textContent = "📱 免费公开网址与手机局域网访问";
    if ($("#mobileModalSubtitle")) $("#mobileModalSubtitle").textContent = "支持公网 HTTPS 全网分享 + 本地 Wi-Fi 零延迟管理";

    const lanUrl = state.accessInfo.primary_lan_url || "http://127.0.0.1:8765";
    const otherUrls = (state.accessInfo.lan_urls || []).filter((u) => u !== lanUrl);
    const fwCmd = `New-NetFirewallRule -DisplayName "AIModelRadar" -Direction Inbound -LocalPort ${state.accessInfo.port || 8765} -Protocol TCP -Action Allow`;

    $("#mobileAccessBody").innerHTML = `
      <div class="evidence-box">
        <p style="margin:0 0 4px;"><strong>1. 永久免费公开网站（外网异地朋友 / 手机 4G·5G 随时打开）</strong></p>
        <p style="margin:0;">已部署在 GitHub Pages 免费全球 CDN，无需连接同一 Wi-Fi、电脑关机也能看，云端每 30 分钟自动更新榜单与资讯：</p>
        <div class="lan-url-box">
          <span id="primaryPublicUrlText">${esc(pubUrl)}</span>
          <button type="button" class="btn btn-primary btn-xs" id="btnCopyPublicUrl">复制公网网址</button>
        </div>
      </div>

      <div class="evidence-box">
        <p style="margin:0 0 4px;"><strong>2. 本机局域网直连（同一 Wi-Fi 手机实时控制本地服务）</strong></p>
        <p style="margin:0;">手机与当前电脑连接同一 Wi-Fi 时，也可访问下方局域网地址直接操作本地数据库与自定义订阅源：</p>
        <div class="lan-url-box">
          <span id="primaryLanUrlText">${esc(lanUrl)}</span>
          <button type="button" class="btn btn-ghost btn-xs" id="btnCopyLanUrl">复制局域网链接</button>
        </div>
        ${otherUrls.length ? `<div class="muted-sm" style="margin-top:6px;">备用网卡地址：${otherUrls.map(esc).join(" 、 ")}</div>` : ""}
      </div>

      <div class="evidence-box">
        <p style="margin:0 0 4px;"><strong>3. 局域网直连若被 Windows 防火墙拦截：</strong></p>
        <div class="cmd-box">${esc(fwCmd)}</div>
        <button type="button" class="btn btn-ghost btn-xs" style="margin-top:6px;" id="btnCopyFwCmd">复制防火墙放行命令</button>
      </div>
    `;

    const copyPub = $("#btnCopyPublicUrl");
    if (copyPub) copyPub.addEventListener("click", () => copyText(pubUrl, `已复制公网网址：${pubUrl}`));
    const copyBtn = $("#btnCopyLanUrl");
    if (copyBtn) copyBtn.addEventListener("click", () => copyText(lanUrl, `已复制局域网地址：${lanUrl}`));
    const fwBtn = $("#btnCopyFwCmd");
    if (fwBtn) fwBtn.addEventListener("click", () => copyText(fwCmd, "已复制防火墙放行命令"));
  }

  /* 对比逻辑 */
  function toggleDockCompare(modelId) {
    const idx = state.dockCompareIds.indexOf(modelId);
    if (idx >= 0) state.dockCompareIds.splice(idx, 1);
    else {
      if (state.dockCompareIds.length >= 4) { showToast("最多选择 4 款模型对比", "error"); return; }
      state.dockCompareIds.push(modelId);
    }
    if (state.dockCompareIds.length >= 2) state.compareIds = [...state.dockCompareIds];
    renderRankingTable();
    renderCompareDock();
  }

  function renderCompareDock() {
    const dock = $("#compareDock");
    if (!state.dockCompareIds.length || state.activeTab === "compare") {
      dock.classList.add("hidden");
      return;
    }
    dock.classList.remove("hidden");
    $("#dockCount").textContent = String(state.dockCompareIds.length);
    $("#dockChips").innerHTML = state.dockCompareIds
      .map((id, i) => {
        const m = getModelById(id);
        return m ? `<span class="badge" style="color:${COMPARE_COLORS[i % 4]}">${esc(m.name)}</span>` : "";
      })
      .join("");
  }

  function toggleCompareId(modelId) {
    const idx = state.compareIds.indexOf(modelId);
    if (idx >= 0) {
      if (state.compareIds.length <= 2) { showToast("对比至少保留 2 款模型", "error"); return; }
      state.compareIds.splice(idx, 1);
    } else {
      if (state.compareIds.length >= 4) { showToast("最多同时对比 4 款模型", "error"); return; }
      state.compareIds.push(modelId);
    }
    renderCompareTab();
  }

  function renderCompareTab() {
    const selectedModels = state.compareIds.map(getModelById).filter(Boolean);
    const chipsBox = $("#compareSelectedChips");
    chipsBox.innerHTML = selectedModels
      .map(
        (m, i) => `<span class="compare-chip" style="border-color:${COMPARE_COLORS[i % 4]}">
          <span class="legend-dot" style="background:${COMPARE_COLORS[i % 4]}"></span>
          <span>${esc(m.name)}</span>
          <button type="button" data-rm="${esc(m.id)}">✕</button>
        </span>`
      )
      .join("");
    chipsBox.querySelectorAll("[data-rm]").forEach((btn) => btn.addEventListener("click", () => toggleCompareId(btn.dataset.rm)));

    const addSelect = $("#compareAddSelect");
    const avail = state.models.filter((m) => !state.compareIds.includes(m.id));
    addSelect.innerHTML = `<option value="">＋ 添加模型...</option>` + avail.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}（${esc(m.vendor)}）</option>`).join("");
    addSelect.disabled = state.compareIds.length >= 4;

    if (selectedModels.length < 2) return;
    renderVerdicts(selectedModels);
    renderRadarChart(selectedModels);
    renderQuadrantChart(selectedModels);
    renderCompareMatrix(selectedModels);
  }

  function renderVerdicts(models) {
    const norm = normalizeWeights(state.weights);
    const arr = models.map((m) => ({ ...m, weighted: computeWeightedScore(m, norm), avgP: avgPrice(m) }));
    const best = [...arr].filter((x) => isNum(x.weighted)).sort((a, b) => b.weighted - a.weighted)[0];
    const code = [...arr].filter((x) => isNum(x.dimensions.coding)).sort((a, b) => b.dimensions.coding - a.dimensions.coding)[0];
    const cheap = [...arr].filter((x) => isNum(x.avgP)).sort((a, b) => a.avgP - b.avgP)[0];

    $("#compareVerdicts").innerHTML = `
      <div class="verdict-card">
        <div class="verdict-title">综合实力领先</div>
        <div class="verdict-model">${esc(best ? best.name : "待同步")}</div>
        <div class="verdict-reason">${best ? `加权 ${best.weighted.toFixed(1)} · ${isNum(best.arena_elo) ? `盲测 ${best.arena_elo} Elo` : "含标注补充基准"}` : "—"}</div>
      </div>
      <div class="verdict-card">
        <div class="verdict-title">编程与前端领先</div>
        <div class="verdict-model">${esc(code ? code.name : "—")}</div>
        <div class="verdict-reason">${code ? `编程维度 ${code.dimensions.coding.toFixed(1)} 分` : "—"}</div>
      </div>
      <div class="verdict-card">
        <div class="verdict-title">API 单价最省钱</div>
        <div class="verdict-model">${esc(cheap ? cheap.name : "暂无公开定价")}</div>
        <div class="verdict-reason">${cheap ? `${priceToCnyHint(cheap)}（$${cheap.input_price}/$${cheap.output_price}）` : "—"}</div>
      </div>`;
  }

  function renderRadarChart(models) {
    const size = 400, cx = size / 2, cy = size / 2, maxR = 132, n = state.dimensions.length;
    const minVal = 48, maxVal = 100;
    const pt = (idx, val) => {
      const a = (Math.PI * 2 * idx) / n - Math.PI / 2;
      const r = Math.max(0.08, Math.min(1, (val - minVal) / (maxVal - minVal)));
      return [cx + Math.cos(a) * maxR * r, cy + Math.sin(a) * maxR * r];
    };
    let grid = "";
    [60, 70, 80, 90, 100].forEach((lvl) => {
      grid += `<polygon points="${state.dimensions.map((_, i) => pt(i, lvl).join(",")).join(" ")}" fill="none" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="${lvl === 100 ? "none" : "3 3"}" opacity="0.7"/>`;
    });
    let axes = "";
    state.dimensions.forEach((d, i) => {
      const [x2, y2] = pt(i, 100);
      const [lx, ly] = pt(i, 111);
      axes += `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="var(--border-strong)" stroke-width="1" opacity="0.55"/>`;
      axes += `<text x="${lx}" y="${ly + 4}" text-anchor="${lx < cx - 10 ? "end" : lx > cx + 10 ? "start" : "middle"}" fill="var(--text)" font-size="12" font-weight="600">${esc(d.short)}</text>`;
    });
    const polys = models
      .map((m, mi) => {
        const color = COMPARE_COLORS[mi % 4];
        const op = state.radarHighlightId && state.radarHighlightId !== m.id ? 0.14 : 1;
        const coords = state.dimensions.map((d, i) => {
          const v = m.dimensions[d.key];
          const ev = (m.evidence || {})[`dim_${d.key}`];
          const isLive = ev?.source === "live";
          return { p: pt(i, isNum(v) ? Number(v) : 50), isLive, v, label: d.name, srcName: ev?.board || "" };
        });
        return `<g opacity="${op}" style="transition:opacity 0.16s">
          <polygon points="${coords.map((c) => c.p.join(",")).join(" ")}" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="2.2"/>
          ${coords.map((c) => `<circle cx="${c.p[0]}" cy="${c.p[1]}" r="3.5" fill="${c.isLive ? color : "var(--surface)"}" stroke="${color}" stroke-width="1.8"><title>${esc(m.name)} · ${esc(c.label)}: ${c.v} (${c.isLive ? "官方盲测" : `补充: ${c.srcName}`})</title></circle>`).join("")}
        </g>`;
      })
      .join("");
    $("#radarChartContainer").innerHTML = `<svg viewBox="0 0 ${size} ${size}">${grid}${axes}${polys}</svg>`;
    const legend = $("#radarChartLegend");
    legend.innerHTML = models
      .map((m, mi) => `<button type="button" class="radar-legend-btn" data-hl="${esc(m.id)}"><span class="legend-dot" style="background:${COMPARE_COLORS[mi % 4]}"></span>${esc(m.name)}</button>`)
      .join("");
    legend.querySelectorAll(".radar-legend-btn").forEach((b) => {
      b.addEventListener("mouseenter", () => { state.radarHighlightId = b.dataset.hl; renderRadarChart(models); });
      b.addEventListener("mouseleave", () => { state.radarHighlightId = null; renderRadarChart(models); });
    });
  }

  function renderQuadrantChart(models) {
    const w = 440, h = 300, padL = 46, padR = 24, padT = 22, padB = 42;
    const innerW = w - padL - padR, innerH = h - padT - padB;
    const norm = normalizeWeights(state.weights);
    const allPts = state.models
      .map((m) => ({ ...m, score: computeWeightedScore(m, norm), ap: avgPrice(m) }))
      .filter((p) => isNum(p.score) && isNum(p.ap))
      .map((p) => ({ ...p, logP: Math.log10(Math.max(0.1, p.ap)) }));

    if (!allPts.length) {
      $("#quadrantChartContainer").innerHTML = `<div class="empty-state">正在同步价格与评分数据...</div>`;
      return;
    }

    const minLogP = Math.min(...allPts.map((p) => p.logP)) - 0.15;
    const maxLogP = Math.max(...allPts.map((p) => p.logP)) + 0.15;
    const minScore = Math.max(55, Math.min(...allPts.map((p) => p.score)) - 3);
    const maxScore = Math.min(100, Math.max(...allPts.map((p) => p.score)) + 2.5);
    const sx = (lp) => padL + ((lp - minLogP) / (maxLogP - minLogP)) * innerW;
    const sy = (sc) => padT + innerH - ((sc - minScore) / (maxScore - minScore)) * innerH;
    const sel = new Map(models.map((m, i) => [m.id, COMPARE_COLORS[i % 4]]));

    const fgPoints = allPts
      .filter((p) => sel.has(p.id))
      .map((p) => ({ ...p, color: sel.get(p.id), x: sx(p.logP), y: sy(p.score), shortName: p.name.length > 16 ? p.name.slice(0, 15) + "…" : p.name }))
      .sort((a, b) => a.y - b.y);

    const placed = [];
    fgPoints.forEach((pt) => {
      const anchor = pt.x > padL + innerW * 0.6 ? "end" : "start";
      const dx = anchor === "end" ? -10 : 10;
      let labelY = pt.y + 4;
      for (const prev of placed) {
        if (Math.abs(prev.x - (pt.x + dx)) < 115 && Math.abs(prev.y - labelY) < 15) labelY = prev.y + 16;
      }
      if (labelY > padT + innerH - 4) labelY = Math.max(padT + 12, pt.y - 11);
      pt.anchor = anchor; pt.labelX = pt.x + dx; pt.labelY = labelY;
      placed.push({ x: pt.labelX, y: pt.labelY });
    });

    const gold = `<rect x="${padL}" y="${padT}" width="${innerW * 0.48}" height="${innerH * 0.48}" fill="var(--success)" opacity="0.07" rx="5"/><text x="${padL + 8}" y="${padT + 15}" fill="var(--success)" font-size="11" font-weight="600">高能低价区</text>`;
    const grid = `<rect x="${padL}" y="${padT}" width="${innerW}" height="${innerH}" fill="none" stroke="var(--border-strong)" stroke-width="1"/>
      <line x1="${padL + innerW / 2}" y1="${padT}" x2="${padL + innerW / 2}" y2="${padT + innerH}" stroke="var(--border)" stroke-dasharray="4 4"/>
      <line x1="${padL}" y1="${padT + innerH / 2}" x2="${padL + innerW}" y2="${padT + innerH / 2}" stroke="var(--border)" stroke-dasharray="4 4"/>
      <text x="${padL + innerW / 2}" y="${h - 8}" text-anchor="middle" fill="var(--text-muted)" font-size="11">← 更便宜 · API 单价 · 更贵 →</text>
      <text x="14" y="${padT + innerH / 2}" text-anchor="middle" transform="rotate(-90 14 ${padT + innerH / 2})" fill="var(--text-muted)" font-size="11">综合得分</text>`;

    const bgDots = allPts
      .filter((p) => !sel.has(p.id))
      .map((p) => `<circle cx="${sx(p.logP)}" cy="${sy(p.score)}" r="3.6" fill="var(--text-muted)" opacity="0.25"><title>${esc(p.name)}（${p.score.toFixed(1)}）</title></circle>`)
      .join("");
    const fgDots = fgPoints
      .map((p) => `<g>
        ${Math.abs(p.labelY - (p.y + 4)) > 6 ? `<line x1="${p.x}" y1="${p.y}" x2="${p.labelX}" y2="${p.labelY - 3}" stroke="${p.color}" stroke-width="1" opacity="0.5"/>` : ""}
        <circle cx="${p.x}" cy="${p.y}" r="6.5" fill="${p.color}" stroke="var(--surface)" stroke-width="2"><title>${esc(p.name)}（${p.score.toFixed(1)}，${priceToCnyHint(p)}）</title></circle>
        <text x="${p.labelX}" y="${p.labelY}" text-anchor="${p.anchor}" fill="var(--text)" font-size="11" font-weight="600" paint-order="stroke" stroke="var(--surface)" stroke-width="3">${esc(p.shortName)}</text>
      </g>`)
      .join("");
    $("#quadrantChartContainer").innerHTML = `<svg viewBox="0 0 ${w} ${h}">${gold}${grid}${bgDots}${fgDots}</svg>`;
  }

  function renderCompareMatrix(models) {
    const norm = normalizeWeights(state.weights);
    const cols = models.length + 1;
    const head = `<thead><tr><th style="min-width:190px;">对比项目</th>${models.map((m, i) => `<th><span class="legend-dot" style="background:${COMPARE_COLORS[i % 4]};margin-right:6px;"></span>${esc(m.name)}</th>`).join("")}</tr></thead>`;

    const row = (label, vals, mode = "none", badge = "领先") => {
      let best = -1;
      if (mode === "max" || mode === "min") {
        let bv = mode === "max" ? -Infinity : Infinity;
        vals.forEach((v, idx) => {
          if (!isNum(v.raw)) return;
          const n = Number(v.raw);
          if ((mode === "max" && n > bv) || (mode === "min" && n < bv)) { bv = n; best = idx; }
        });
      }
      return `<tr><td><strong>${esc(label)}</strong></td>${vals.map((v, i) => `<td class="${i === best ? "winner-cell" : ""}">${v.html}${i === best ? `<span class="winner-badge-inline">${badge}</span>` : ""}</td>`).join("")}</tr>`;
    };

    const fmtScoreWithSource = (val, ev) => {
      if (!isNum(val)) return `<span class="muted-sm">同步中</span>`;
      if (ev?.source === "live") {
        return `<strong>${Number(val).toFixed(1)}</strong> <span class="badge badge-live" style="margin-left:4px;">官方盲测</span>`;
      }
      if (ev?.source === "unsupported") {
        return `${Number(val).toFixed(1)} <span class="badge badge-est" style="margin-left:4px;">纯文本基线</span>`;
      }
      return `<strong>${Number(val).toFixed(1)}</strong><div class="sub-text"><span class="ext-source-note">无盲测</span> · ${esc(ev?.board || "补充基准")}</div>`;
    };

    const body = [
      `<tr class="section-row"><td colspan="${cols}">基础规格与成本</td></tr>`,
      row("厂商与地区", models.map((m) => ({ html: `${esc(m.vendor)} · ${esc(m.region)}` }))),
      row("协议类型", models.map((m) => ({ html: esc(m.license_name) }))),
      row("官方盲测覆盖项", models.map((m) => ({ raw: m.verified_count, html: `${m.verified_count}/10 项盲测 · ${10 - m.verified_count} 项补充` })), "max"),
      row("当前综合得分", models.map((m) => { const s = computeWeightedScore(m, norm); return { raw: s, html: isNum(s) ? `<strong>${s.toFixed(1)}</strong>` : "—" }; }), "max"),
      row("LMArena 总榜 (去水分)", models.map((m) => ({ raw: m.arena_elo, html: isNum(m.arena_elo) ? `<strong>${m.arena_elo} Elo</strong> (#${m.arena_rank})<div class="sub-text">${m.arena_votes.toLocaleString()} 票</div>` : `<span class="ext-source-note">无总榜官方盲测</span>` })), "max"),
      row("上下文窗口", models.map((m) => ({ raw: m.context_k, html: formatContext(m.context_k) })), "max"),
      row("API 单价", models.map((m) => {
        const ap = avgPrice(m);
        const srcTag = m.openrouter_matched_id ? priceToCnyHint(m) : `${priceToCnyHint(m)}（${esc(m.price_source || "官方价")}）`;
        return { raw: ap, html: isNum(ap) ? `$${m.input_price} / $${m.output_price}<div class="sub-text">${srcTag}</div>` : `<span class="muted-sm">暂无公开标准价</span>` };
      }), "min", "最省钱"),
      `<tr class="section-row"><td colspan="${cols}">6 大核心维度（无盲测项已注明补充评测源）</td></tr>`,
      ...state.dimensions.map((d) => row(d.name, models.map((m) => ({ raw: m.dimensions[d.key], html: fmtScoreWithSource(m.dimensions[d.key], (m.evidence || {})[`dim_${d.key}`]) })), "max")),
      `<tr class="section-row"><td colspan="${cols}">10 项具体功能表现与测试集来源</td></tr>`,
      ...state.features.map((f) => row(f.name, models.map((m) => ({ raw: m.features[f.key], html: fmtScoreWithSource(m.features[f.key], (m.evidence || {})[f.key]) })), "max")),
    ];
    $("#compareMatrixTable").innerHTML = `${head}<tbody>${body.join("")}</tbody>`;
  }

  /* 全网动向与采集中心 */
  function renderNewsFilters() {
    $("#newsCategoryPills").innerHTML = ["全部", ...state.categories]
      .map((c) => `<button class="pill ${state.newsCategory === c ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`)
      .join("");
    $("#newsCategoryPills").querySelectorAll(".pill").forEach((b) => {
      b.addEventListener("click", () => { state.newsCategory = b.dataset.cat; renderNewsFilters(); renderNewsTab(); });
    });
    $("#newsTagPills").innerHTML = ["全部", ...state.vendorTags]
      .map((t) => `<button class="pill ${state.newsTag === t ? "active" : ""}" data-tag="${esc(t)}">${esc(t)}</button>`)
      .join("");
    $("#newsTagPills").querySelectorAll(".pill").forEach((b) => {
      b.addEventListener("click", () => { state.newsTag = b.dataset.tag; renderNewsFilters(); renderNewsTab(); });
    });
    $("#srcCatSelect").innerHTML = state.categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  }

  function renderNewsTab() {
    const q = state.newsSearch.trim().toLowerCase();
    let list = [...state.news];
    if (state.newsCategory !== "全部") list = list.filter((n) => n.category === state.newsCategory);
    if (state.newsTag !== "全部") list = list.filter((n) => (n.tags || []).includes(state.newsTag));
    if (q) list = list.filter((n) => n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q) || n.source_name.toLowerCase().includes(q));
    $("#newsResultCount").textContent = `共 ${list.length} 条`;
    const grid = $("#newsFeedGrid");
    const empty = $("#newsEmpty");
    if (!list.length) { grid.innerHTML = ""; empty.classList.remove("hidden"); return; }
    empty.classList.add("hidden");
    grid.innerHTML = list
      .map(
        (n) => `<a class="news-card" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">
          <div class="news-card-top">
            <span class="badge ${getCategoryBadgeClass(n.category)}">${esc(n.category)}</span>
            <span>${esc(n.source_name)} · ${formatRelativeTime(n.published_at)}</span>
          </div>
          <h3 class="news-card-title">${esc(n.title)}</h3>
          <p class="news-card-summary">${esc(n.summary)}</p>
          <div class="news-card-foot">
            <div class="tag-list">${(n.tags || []).map((t) => `<span class="badge">${esc(t)}</span>`).join("")}</div>
            <span style="color:var(--primary);font-weight:600;">原文 ↗</span>
          </div>
        </a>`
      )
      .join("");
  }

  function renderSourcesTab() {
    if (state.isStaticPublic) {
      if ($("#intervalCardTitle")) $("#intervalCardTitle").textContent = "云端 24 小时自动同步";
      if ($("#intervalCardDesc")) $("#intervalCardDesc").textContent = "由 GitHub Actions 云端每 30 分钟自动抓取 8 大数据源并更新公开网站。";
      if ($("#addSourceCardTitle")) $("#addSourceCardTitle").textContent = "公开站数据源安全说明";
      if ($("#addSourceCardDesc")) $("#addSourceCardDesc").textContent = "公网公开版统一由云端安全维护，点击右上角「同步」可实时拉取最新价格与动向。";
      const form = $("#addSourceForm");
      if (form) {
        form.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
        const fb = $("#addSourceFeedback");
        if (fb) {
          const actionsUrl = state.publicInfo?.actions_url || "https://github.com/jack-520l/ai-model-radar/actions";
          fb.innerHTML = `公网版已禁用匿名写入以保护站点安全 · <a class="verify-link" href="${esc(actionsUrl)}" target="_blank" rel="noopener noreferrer">查看 GitHub Actions 云端采集状态 ↗</a>`;
        }
      }
    }

    $$("#intervalOptions .interval-btn").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.minutes) === Number(state.settings.auto_interval_minutes));
    });
    const labels = { rss: "RSS / Atom", openrouter: "官方定价 API", lmarena_hf: "14 子榜 API", hf_trending: "开源趋势 API", hn_algolia: "社区热议 API" };
    const tbody = $("#sourcesTableBody");
    tbody.innerHTML = state.sources
      .map((s) => {
        const st = s.last_status === "ok" ? `<span class="badge badge-live">正常</span>` : s.last_status === "error" ? `<span class="badge badge-danger">异常</span>` : `<span class="badge">待同步</span>`;
        const toggleCol = state.isStaticPublic
          ? (s.enabled ? `<span class="badge badge-live">云端启用</span>` : `<span class="badge">已停用</span>`)
          : `<label class="switch"><input type="checkbox" ${s.enabled ? "checked" : ""} data-toggle-src="${esc(s.id)}" /><span class="switch-slider"></span></label>`;
        return `<tr>
          <td><strong>${esc(s.name)}</strong><div class="src-url-sub">${esc(s.url)}</div></td>
          <td><span class="badge">${esc(labels[s.source_type] || s.source_type)}</span></td>
          <td>${st}</td>
          <td class="muted-sm">${esc(s.last_message)}</td>
          <td>${s.last_duration_ms ? `${s.last_duration_ms} ms` : "—"}</td>
          <td>${s.total_collected} 条</td>
          <td>${toggleCol}</td>
        </tr>`;
      })
      .join("");
    if (!state.isStaticPublic) {
      tbody.querySelectorAll("[data-toggle-src]").forEach((chk) => {
        chk.addEventListener("change", async () => {
          try {
            const resp = await fetch("./api/sources/toggle", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: chk.dataset.toggleSrc, enabled: chk.checked }),
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.error || "操作失败");
            state.sources = data.sources;
            renderSourcesTab();
            showToast(chk.checked ? "已启用数据源" : "已停用数据源", "ok");
          } catch (err) {
            showToast(err.message, "error");
            chk.checked = !chk.checked;
          }
        });
      });
    }
    $("#logsList").innerHTML = state.logs.length
      ? state.logs.map((l) => `<div class="log-item"><div><span class="badge ${l.status === "ok" ? "badge-live" : "badge-danger"}">${l.status === "ok" ? "成功" : "异常"}</span> <strong style="margin-left:6px;">${esc(l.source_name)}</strong> <span class="muted-sm" style="margin-left:6px;">${esc(l.message)}</span></div><span class="muted-sm">${formatClockTime(l.created_at)} · ${l.duration_ms} ms</span></div>`).join("")
      : `<div class="muted-sm">暂无记录</div>`;
  }

  function switchTab(tab) {
    state.activeTab = tab;
    $$(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    $$(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${tab}`));
    renderCompareDock();
    if (tab === "compare") renderCompareTab();
    if (tab === "news") renderNewsTab();
    if (tab === "sources") renderSourcesTab();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bindEvents() {
    $$(".nav-tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
    $("#latestHeadlineLink").addEventListener("click", (e) => { e.preventDefault(); switchTab("news"); });
    $("#btnCollectNow").addEventListener("click", triggerCollectNow);
    $("#btnCollectInNews").addEventListener("click", triggerCollectNow);
    $("#btnCollectInSources").addEventListener("click", triggerCollectNow);
    $("#btnToggleWeights").addEventListener("click", () => {
      state.weightsExpanded = !state.weightsExpanded;
      $("#weightDrawer").classList.toggle("hidden", !state.weightsExpanded);
      $("#weightChevron").textContent = state.weightsExpanded ? "▴" : "▾";
    });
    $("#btnResetWeights").addEventListener("click", () => {
      state.activePresetId = "balanced";
      state.weights = { ...state.defaultWeights };
      renderPresetsAndSliders();
      renderRankingTable();
      if (state.activeTab === "compare") renderCompareTab();
      showToast("已恢复默认权重", "ok");
    });
    $$("#modelFilterPills .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.modelFilter = btn.dataset.filter;
        $$("#modelFilterPills .seg-btn").forEach((x) => x.classList.toggle("active", x === btn));
        renderRankingTable();
      });
    });
    $("#modelSearchInput").addEventListener("input", (e) => { state.modelSearch = e.target.value; renderRankingTable(); });
    $("#modelSortSelect").addEventListener("change", (e) => { state.modelSort = e.target.value; renderRankingTable(); });
    $("#newsSearchInput").addEventListener("input", (e) => { state.newsSearch = e.target.value; renderNewsTab(); });
    $("#compareAddSelect").addEventListener("change", (e) => { if (e.target.value) toggleCompareId(e.target.value); e.target.value = ""; });
    $$("#quickCompareBar .pill").forEach((b) => {
      b.addEventListener("click", () => {
        const c = b.dataset.combo;
        if (c === "top3") state.compareIds = ["gpt-6-3-astra-max", "gemini-4-carbon", "claude-opus-5-6"];
        else if (c === "domestic3") state.compareIds = ["mimo-v2-6-pro", "qwen-3-8-max", "glm-5-4"];
        else if (c === "open3") state.compareIds = ["mimo-v2-6-pro", "glm-5-4", "deepseek-v4-1-flash"];
        renderCompareTab();
      });
    });
    $("#btnGoCompare").addEventListener("click", () => {
      if (state.dockCompareIds.length >= 2) state.compareIds = [...state.dockCompareIds];
      switchTab("compare");
    });
    $("#btnClearCompare").addEventListener("click", () => { state.dockCompareIds = []; renderRankingTable(); renderCompareDock(); });
    $("#btnCloseDrawer").addEventListener("click", closeModelDrawer);
    $("#drawerBackdrop").addEventListener("click", closeModelDrawer);

    $("#btnOpenMethodology").addEventListener("click", () => {
      $("#methodologyBackdrop").classList.remove("hidden");
      $("#methodologyModal").classList.remove("hidden");
    });
    const closeMethodology = () => {
      $("#methodologyBackdrop").classList.add("hidden");
      $("#methodologyModal").classList.add("hidden");
    };
    $("#btnCloseMethodology").addEventListener("click", closeMethodology);
    $("#methodologyBackdrop").addEventListener("click", closeMethodology);

    $("#btnMobileAccess").addEventListener("click", () => {
      renderMobileAccessModal();
      $("#mobileAccessBackdrop").classList.remove("hidden");
      $("#mobileAccessModal").classList.remove("hidden");
    });
    const closeMobileAccess = () => {
      $("#mobileAccessBackdrop").classList.add("hidden");
      $("#mobileAccessModal").classList.add("hidden");
    };
    $("#btnCloseMobileAccess").addEventListener("click", closeMobileAccess);
    $("#mobileAccessBackdrop").addEventListener("click", closeMobileAccess);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModelDrawer();
        closeMethodology();
        closeMobileAccess();
      }
    });

    $$("#intervalOptions .interval-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (state.isStaticPublic) {
          showToast("公网公开版由 GitHub Actions 云端每 30 分钟自动更新；点击右上角「同步」可立即刷新", "ok");
          return;
        }
        try {
          const resp = await fetch("./api/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ auto_interval_minutes: Number(btn.dataset.minutes) }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || "保存失败");
          state.settings = data.settings;
          renderSourcesTab();
          renderSyncBanner();
          showToast(data.message, "ok");
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
    $("#addSourceForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (state.isStaticPublic) return;
      const fb = $("#addSourceFeedback");
      fb.textContent = "正在添加...";
      fb.className = "form-feedback";
      try {
        const resp = await fetch("./api/sources", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: $("#srcNameInput").value.trim(),
            url: $("#srcUrlInput").value.trim(),
            category_hint: $("#srcCatSelect").value,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || "添加失败");
        state.sources = data.sources;
        renderSourcesTab();
        $("#srcNameInput").value = "";
        $("#srcUrlInput").value = "";
        fb.textContent = `✓ ${data.message}`;
        fb.className = "form-feedback ok";
      } catch (err) {
        fb.textContent = `✕ ${err.message}`;
        fb.className = "form-feedback error";
      }
    });
  }

  initTheme();
  bindEvents();
  loadBootstrap();
})();
