/* AI大模型雷达 V5.1 — 9 项盲测精准溯源、双价 10 万字换算、三态加载与公网/本地双模式 */
(() => {
  const COMPARE_COLORS = ["#2563eb", "#0d9488", "#d97706", "#db2777"];
  const USD_TO_CNY = 7.2;
  const TOKENS_PER_100K_CHARS_M = 0.1; // 1 汉字 ≈ 1 Token，即 10 万字 ≈ 0.1M Token
  const MIN_BLIND_FOR_RANK = 5; // 正式名次最低盲测覆盖门槛：少于 5/9 项标记“数据不足”并排在榜单下方
  const PRICE_ASSUMPTION_NOTE = "按 1 汉字 ≈ 1 Token（0.1M Token）、1 USD = 7.2 CNY 换算（估算值，实际因模型分词和汇率而异）";

  const BLIND_FEATURE_KEYS = [
    "code_debug",
    "frontend_ui",
    "math_science",
    "long_context",
    "vision_pdf",
    "agent_tools",
    "zh_writing",
    "translation",
    "json_instruct",
  ];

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

  const AI_LLM_KEYWORDS = [
    "大模型", "人工智能", "多模态", "智能体", "推理模型", "开源模型", "基座模型", "提示词", "微调", "算力", "芯片",
    "llm", "large language model", "foundation model", "ai ", " ai", "agi", "vlm", "mllm", "rag", "mcp",
    "openai", "chatgpt", "gpt-", "gpt ", "sora", "codex",
    "anthropic", "claude", "opus", "sonnet", "haiku", "fable",
    "google ai", "deepmind", "gemini", "gemma", "veo", "imagen",
    "deepseek", "深度求索", "qwen", "通义", "千问", "glm-", "glm ", "智谱",
    "kimi", "moonshot", "月之暗面", "豆包", "doubao", "dola seed", "seed-2", "seed2",
    "混元", "hunyuan", "hy4", "文心", "ernie", "mimo", "minimax", "阶跃星辰", "stepfun", "step-5", "step 5",
    "grok", "xai", "llama", "muse wonder", "muse spark", "muse glimmer", "mistral", "mixtral", "mai-code",
    "huggingface", "hugging face", "openrouter", "lmarena", "chatbot arena", "swe-bench", "gpqa", "benchmark",
    "transformer", "diffusion", "token", "agentic", "coding agent", "vllm", "ollama", "lora", "rlhf", "grpo", "moe",
  ];

  const DEDICATED_AI_SOURCES = ["lmarena", "openrouter", "hugging face", "openai", "站内公告"];
  const t = (key, vars = {}) => (window.RADAR_I18N ? window.RADAR_I18N.t(key, vars) : key);

  const state = {
    loadStatus: "loading", // "loading" | "ready" | "error"
    loadError: "",
    isStaticPublic: false,
    exportedAt: "",
    dataTimestamps: { score_date: "", live_updated_at: "" },
    rankChanges: { status: "no_history", compared_score_date: "", presets: {} },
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
    rankingSubtab: "all", // "all" | "flagship" | "domestic-bench"
    pickerOpen: false,
    pickerUse: "overall", // "overall" | "coding" | "writing" | "vision" | "reasoning" | "agent"
    pickerBudget: "any", // "any" | "mid" | "cheap"
    pickerRegion: "any", // "any" | "domestic"
    pickerIncludeInsuff: false,
    expandedBenchIds: new Set(),
    modelFilter: "all",
    onlyQualified: false,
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

  function isMobileViewport() {
    return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
  }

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

  function isInsufficientData(m) {
    return Number(m?.verified_count || 0) < MIN_BLIND_FOR_RANK;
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

  function cleanSummaryJs(text) {
    let cleaned = String(text || "").trim();
    cleaned = cleaned.replace(/(?:点击查看原文|查看原文|阅读原文|查看详情|read\s+more|continue\s+reading)\s*[>»→…\.]*$/i, "").trim();
    cleaned = cleaned.replace(/^[\s\-—|·:：]+|[\s\-—|·:：]+$/g, "");
    if (/^(?:点击查看原文|查看原文|阅读原文)\s*[>»→]*$/i.test(cleaned)) return "";
    if (/^来自 .+ 的最新资讯更新[。.]?$/.test(cleaned)) return "";
    return cleaned;
  }

  function normalizeNewsItem(item) {
    const title = String(item?.title || "").trim();
    let src = String(item?.source_name || "").trim();
    let cat = String(item?.category || "行业动态").trim();
    if (title.startsWith("榜单已支持双层权威溯源") || src.includes("站内公告")) {
      cat = "站内公告";
      src = "AI大模型雷达 · 站内公告";
    }
    const summary = cleanSummaryJs(item?.summary || "");
    return { ...item, title, summary, source_name: src, category: cat };
  }

  function isAiLlmRelevantJs(item) {
    if (!item || !item.title) return false;
    if (item.category === "站内公告") return true;
    const srcLow = String(item.source_name || "").toLowerCase();
    if (DEDICATED_AI_SOURCES.some((ds) => srcLow.includes(ds))) return true;
    const blob = ` ${item.title} ${item.summary || ""} `.toLowerCase();
    return AI_LLM_KEYWORDS.some((kw) => blob.includes(kw));
  }

  function normalizeModelEvidence(m) {
    const ev = m.evidence ? { ...m.evidence } : {};
    for (const pk of ["speed_cost", "dim_efficiency"]) {
      if (ev[pk] && ev[pk].source === "live") {
        ev[pk] = { ...ev[pk], source: "api_price" };
      }
    }
    const hasEv = Object.keys(ev).length > 0;
    const blindCount = hasEv
      ? BLIND_FEATURE_KEYS.filter((k) => ev[k]?.source === "live").length
      : Math.min(9, Number(m.verified_count || 0));
    return { ...m, evidence: ev, verified_count: blindCount };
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

  function priceToCnyParts(m) {
    if (!hasAnyPrice(m)) return null;
    const inCny = Number(m.input_price) * TOKENS_PER_100K_CHARS_M * USD_TO_CNY;
    const outCny = Number(m.output_price) * TOKENS_PER_100K_CHARS_M * USD_TO_CNY;
    return { inCny, outCny };
  }

  function priceToCnyHint(m) {
    const p = priceToCnyParts(m);
    if (!p) return "暂无公开标准价";
    return `输入 ¥${p.inCny.toFixed(2)} / 输出 ¥${p.outCny.toFixed(2)}（每10万字）`;
  }

  function getActivePresetName() {
    if (state.activePresetId === "custom") return "自定义权重";
    const p = state.presets.find((x) => x.id === state.activePresetId);
    return p ? p.name : "综合总榜";
  }

  function getActiveScoreLabel() {
    return `当前得分（${getActivePresetName()}）`;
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

  function formatDateTime(iso) {
    if (!iso) return "等待同步";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")} ${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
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
    if (cat === "站内公告") return "badge-notice";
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
      if (!resp.ok) throw new Error(`云端快照加载失败 (HTTP ${resp.status})`);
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
    if (!resp.ok) throw new Error(`接口与静态快照均加载失败 (HTTP ${resp.status})`);
    const data = await resp.json();
    return { data, isStatic: true };
  }

  function applyBootstrapData(data, isStatic, preserveWeights = false) {
    state.loadStatus = "ready";
    state.loadError = "";
    state.isStaticPublic = isStatic;
    state.exportedAt = data.exported_at || state.exportedAt;
    state.publicInfo = data.public_info || state.publicInfo;
    state.models = (data.models || []).map(normalizeModelEvidence);
    state.dimensions = data.dimensions || [];
    state.features = data.features || [];
    state.presets = data.presets || [];
    state.boardsMeta = data.boards_meta || [];
    state.defaultWeights = { ...data.default_weights };
    if (!preserveWeights || !Object.keys(state.weights).length) {
      state.weights = { ...data.default_weights };
    }
    state.categories = data.categories || [];
    if (!state.categories.includes("站内公告")) {
      state.categories = ["站内公告", ...state.categories];
    }
    state.vendorTags = data.vendor_tags || [];
    state.news = (data.news || []).map(normalizeNewsItem).filter(isAiLlmRelevantJs);
    state.sources = data.sources || [];
    state.logs = data.logs || [];
    state.settings = data.settings || { auto_interval_minutes: isStatic ? 30 : 15 };
    state.syncState = data.sync_state || state.syncState;
    state.summaryStats = data.summary_stats || {};
    state.accessInfo = data.access_info || state.accessInfo;

    const latestScoreDate = data.data_timestamps?.score_date
      || state.models.map((m) => m.arena_publish_date).filter(Boolean).sort().pop()
      || "";
    const liveUpdatedAt = data.data_timestamps?.live_updated_at
      || state.syncState.last_sync_at
      || state.exportedAt
      || "";
    state.dataTimestamps = { score_date: latestScoreDate, live_updated_at: liveUpdatedAt };
    state.rankChanges = data.rank_changes || { status: "no_history", compared_score_date: "", presets: {} };

    const validIds = new Set(state.models.map((m) => m.id));
    state.compareIds = state.compareIds.filter((id) => validIds.has(id));
    if (state.compareIds.length < 2) {
      state.compareIds = state.models.slice(0, 3).map((m) => m.id);
    }

    const shareBtn = $("#btnMobileAccess");
    if (shareBtn) {
      shareBtn.textContent = state.isStaticPublic ? t("nav.share") : t("nav.shareLocal");
    }
    const footerMode = $("#footerModeText");
    if (footerMode) {
      footerMode.textContent = state.isStaticPublic ? t("footer.modePublic") : t("footer.modeLocal");
    }
  }

  async function loadBootstrap() {
    state.loadStatus = "loading";
    state.loadError = "";
    renderRankingTable();
    renderNewsTab();
    try {
      const { data, isStatic } = await fetchBootstrapPayload();
      applyBootstrapData(data, isStatic, false);
      renderAll();
      applyRouteFromUrl();
      startStatusPolling();
    } catch (err) {
      state.loadStatus = "error";
      state.loadError = err.message || "网络或接口异常";
      renderRankingTable();
      renderNewsTab();
      $("#summaryLine").textContent = "数据加载失败，请检查网络后点击下方重试。";
      showToast(`加载数据失败：${state.loadError}`, "error");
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
    for (const raw of newItems) {
      const item = normalizeNewsItem(raw);
      if (!isAiLlmRelevantJs(item)) continue;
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
        "https://hn.algolia.com/api/v1/search_by_date?query=LLM%20OR%20GPT%20OR%20Claude%20OR%20Gemini%20OR%20DeepSeek%20OR%20Qwen&tags=story&hitsPerPage=12",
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
          const evEntry = {
            source: "api_price",
            board: "OpenRouter 标准定价",
            matched_variant: matched.id,
            detail: `输入 $${lm.input_price.toFixed(2)}/M · 输出 $${lm.output_price.toFixed(2)}/M`,
          };
          lm.evidence.dim_efficiency = evEntry;
          lm.evidence.speed_cost = evEntry;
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
        .slice(0, 10)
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
      if (state.syncState.last_sync_at) {
        state.dataTimestamps.live_updated_at = state.syncState.last_sync_at;
      }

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
        state.dataTimestamps.live_updated_at = nowIso;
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

  const CAPABILITY_WEIGHTS = {
    reasoning: 25,
    coding: 25,
    agent: 15,
    multimodal: 15,
    language: 10,
  };
  const CAPABILITY_DIMS = [
    { key: "reasoning", short: "推理" },
    { key: "coding", short: "编程" },
    { key: "agent", short: "Agent" },
    { key: "multimodal", short: "多模态" },
    { key: "language", short: "语言" },
  ];

  function computeCapabilityScore(model) {
    let total = 0;
    let wSum = 0;
    for (const [k, w] of Object.entries(CAPABILITY_WEIGHTS)) {
      const v = model?.dimensions?.[k];
      if (isNum(v)) {
        total += Number(v) * w;
        wSum += w;
      }
    }
    return wSum > 0 ? total / wSum : null;
  }

  function renderFlagshipTab() {
    const fTbody = $("#flagshipTableBody");
    const fCards = $("#flagshipMobileCards");
    const bCards = $("#domesticBenchCards");
    if (!fTbody || !bCards) return;

    if (state.loadStatus !== "ready" || !state.models.length) {
      const msg = state.loadStatus === "error" ? `加载失败：${esc(state.loadError)}` : "正在加载旗舰对比数据...";
      fTbody.innerHTML = `<tr><td colspan="7" class="empty-state">${msg}</td></tr>`;
      if (fCards) fCards.innerHTML = `<div class="empty-state">${msg}</div>`;
      bCards.innerHTML = `<div class="empty-state">${msg}</div>`;
      return;
    }

    const defaultNorm = normalizeWeights(state.defaultWeights);
    const enriched = state.models.map((m) => ({
      ...m,
      defaultScore: computeWeightedScore(m, defaultNorm),
      capScore: computeCapabilityScore(m),
    }));

    const byVendor = new Map();
    enriched.forEach((m) => {
      if (!byVendor.has(m.vendor)) byVendor.set(m.vendor, []);
      byVendor.get(m.vendor).push(m);
    });

    const vendorFlagships = [];
    const insuffVendors = [];
    byVendor.forEach((list, vendor) => {
      const ok = list.filter((m) => !isInsufficientData(m)).sort((a, b) => (b.defaultScore ?? -1) - (a.defaultScore ?? -1));
      const bad = list.filter((m) => isInsufficientData(m)).sort((a, b) => (b.defaultScore ?? -1) - (a.defaultScore ?? -1));
      if (ok.length) {
        const best = ok[0];
        const newerBad = bad.filter((b) => String(b.release_date || "") >= String(best.release_date || "") || (b.defaultScore ?? 0) > (best.defaultScore ?? 0));
        vendorFlagships.push({ vendor, best, newerBad });
      } else if (bad.length) {
        insuffVendors.push({ vendor, best: bad[0], allBad: bad });
      }
    });

    vendorFlagships.sort((a, b) => (b.best.defaultScore ?? -1) - (a.best.defaultScore ?? -1));
    insuffVendors.sort((a, b) => (b.best.defaultScore ?? -1) - (a.best.defaultScore ?? -1));

    const fmtPriceCell = (m) => {
      const p = priceToCnyParts(m);
      if (!p) return `<span class="muted-sm">暂无公开价</span>`;
      return `<strong>入 ¥${p.inCny.toFixed(2)} / 出 ¥${p.outCny.toFixed(2)}</strong><div class="sub-text">$${m.input_price}/$${m.output_price} /M</div>`;
    };

    const fmtNewerNote = (newerBad) => {
      if (!newerBad.length) return `<span class="muted-sm">—</span>`;
      return newerBad
        .map((b) => `<span class="ext-source-note">${esc(b.name)}</span><span class="muted-sm">（${b.verified_count}/9 盲测，数据不足）</span>`)
        .join("<br/>");
    };

    const fDesktopRows = vendorFlagships.map(({ vendor, best, newerBad }, idx) => {
      const rank = idx + 1;
      const badgeCls = rank === 1 ? "top1" : rank === 2 ? "top2" : rank === 3 ? "top3" : "";
      const blindTxt = best.verified_count === 9 ? "9/9 全盲测" : `${best.verified_count}/9 盲测`;
      return `<tr>
        <td><span class="rank-badge ${badgeCls}">${rank}</span></td>
        <td><strong>${esc(vendor)}</strong><div class="sub-text">${esc(best.region)}</div></td>
        <td><button class="model-name-btn" data-detail="${esc(best.id)}">${esc(best.name)}</button><div class="sub-text">${esc(best.license_name)}</div></td>
        <td><strong class="score-num">${isNum(best.defaultScore) ? best.defaultScore.toFixed(1) : "—"}</strong></td>
        <td><span class="badge ${best.verified_count === 9 ? "badge-live" : "badge-primary"}">${blindTxt}</span></td>
        <td>${fmtPriceCell(best)}</td>
        <td>${fmtNewerNote(newerBad)}</td>
      </tr>`;
    });

    if (insuffVendors.length) {
      fDesktopRows.push(
        `<tr class="insufficient-divider-row"><td colspan="7"><strong>${esc(t("flagship.insufficientVendorTitle", { count: insuffVendors.length }))}</strong><div class="muted-sm" style="margin-top:2px;">${esc(t("ranking.insufficientNote", { min: MIN_BLIND_FOR_RANK }))}</div></td></tr>`
      );
      insuffVendors.forEach(({ vendor, best, allBad }) => {
        const others = allBad.slice(1).map((x) => `${x.name} (${x.verified_count}/9)`).join("、");
        fDesktopRows.push(`<tr>
          <td><span class="rank-na-badge">${esc(t("ranking.insufficientBadge"))}</span></td>
          <td><strong>${esc(vendor)}</strong><div class="sub-text">${esc(best.region)}</div></td>
          <td><button class="model-name-btn" data-detail="${esc(best.id)}">${esc(best.name)}</button><div class="sub-text">${others ? `另含 ${esc(others)}` : esc(best.license_name)}</div></td>
          <td><strong class="score-num">${isNum(best.defaultScore) ? best.defaultScore.toFixed(1) : "—"}</strong><div class="sub-text">参考分</div></td>
          <td><span class="badge badge-warn">${best.verified_count}/9 盲测</span></td>
          <td>${fmtPriceCell(best)}</td>
          <td><span class="muted-sm">无 ≥${MIN_BLIND_FOR_RANK}/9 达标型号</span></td>
        </tr>`);
      });
    }
    fTbody.innerHTML = fDesktopRows.join("");

    if (fCards) {
      const fMobileParts = vendorFlagships.map(({ vendor, best, newerBad }, idx) => {
        const rank = idx + 1;
        const badgeCls = rank === 1 ? "top1" : rank === 2 ? "top2" : rank === 3 ? "top3" : "";
        const p = priceToCnyParts(best);
        const priceTxt = p ? `入 ¥${p.inCny.toFixed(2)} / 出 ¥${p.outCny.toFixed(2)}` : "暂无公开价";
        return `<article class="m-rank-card">
          <div class="m-rank-head">
            <div class="m-rank-title-wrap">
              <span class="rank-badge ${badgeCls}">${rank}</span>
              <div class="m-rank-name-box">
                <button class="model-name-btn" data-detail="${esc(best.id)}">${esc(best.name)}</button>
                <div class="model-sub"><span>${esc(vendor)} · ${esc(best.region)}</span></div>
              </div>
            </div>
            <div class="m-rank-score-box">
              <div class="m-rank-score-val">${isNum(best.defaultScore) ? best.defaultScore.toFixed(1) : "—"}</div>
              <div class="m-rank-score-lbl">综合得分</div>
            </div>
          </div>
          <div class="m-rank-metrics">
            <div class="m-metric-item"><div class="m-metric-label">输入 / 输出（每10万字）</div><div class="m-metric-val">${esc(priceTxt)}</div></div>
            <div class="m-metric-item"><div class="m-metric-label">官方盲测覆盖</div><div class="m-metric-val">${best.verified_count}/9 项盲测</div></div>
          </div>
          ${newerBad.length ? `<div class="sub-text">更新但数据不足：${fmtNewerNote(newerBad)}</div>` : ""}
        </article>`;
      });

      if (insuffVendors.length) {
        fMobileParts.push(
          `<div class="m-insufficient-divider"><strong>${esc(t("flagship.insufficientVendorTitle", { count: insuffVendors.length }))}</strong><div class="muted-sm">${esc(t("ranking.insufficientNote", { min: MIN_BLIND_FOR_RANK }))}</div></div>`
        );
        insuffVendors.forEach(({ vendor, best }) => {
          const p = priceToCnyParts(best);
          const priceTxt = p ? `入 ¥${p.inCny.toFixed(2)} / 出 ¥${p.outCny.toFixed(2)}` : "暂无公开价";
          fMobileParts.push(`<article class="m-rank-card">
            <div class="m-rank-head">
              <div class="m-rank-title-wrap">
                <span class="rank-na-badge">${esc(t("ranking.insufficientBadge"))}</span>
                <div class="m-rank-name-box">
                  <button class="model-name-btn" data-detail="${esc(best.id)}">${esc(best.name)}</button>
                  <div class="model-sub"><span>${esc(vendor)} · ${esc(best.region)}</span></div>
                </div>
              </div>
              <div class="m-rank-score-box">
                <div class="m-rank-score-val">${isNum(best.defaultScore) ? best.defaultScore.toFixed(1) : "—"}</div>
                <div class="m-rank-score-lbl">参考分</div>
              </div>
            </div>
            <div class="m-rank-metrics">
              <div class="m-metric-item"><div class="m-metric-label">输入 / 输出（每10万字）</div><div class="m-metric-val">${esc(priceTxt)}</div></div>
              <div class="m-metric-item"><div class="m-metric-label">官方盲测覆盖</div><div class="m-metric-val">${best.verified_count}/9 项盲测</div></div>
            </div>
          </article>`);
        });
      }
      fCards.innerHTML = fMobileParts.join("");
    }

    // 2. 国内对标：卡片默认只显示国内模型、对标型号、总分差和标签（含“数据不足，仅供参考”），维度分差与价格点击“展开”查看
    const globalOfficial = enriched.filter((m) => m.region === "海外" && !isInsufficientData(m) && isNum(m.capScore));
    const domesticTargets = vendorFlagships
      .filter((x) => x.best.region === "国内")
      .map((x) => ({ model: x.best, isRefOnly: false }));

    const dsFlash = enriched.find((m) => m.id === "deepseek-v4-1-flash");
    if (dsFlash && !domesticTargets.some((x) => x.model.id === dsFlash.id)) {
      domesticTargets.push({ model: dsFlash, isRefOnly: true });
    }

    const featNameMap = Object.fromEntries(state.features.map((f) => [f.key, f.name]));
    const buildBreakdownHtml = (m) => {
      const ev = m.evidence || {};
      const liveItems = [];
      const extItems = [];
      BLIND_FEATURE_KEYS.forEach((k) => {
        const fname = featNameMap[k] || k;
        const e = ev[k];
        if (e?.source === "live") liveItems.push(`${fname}（${e.board}）`);
        else extItems.push(`${fname}（${e?.board || "补充基准"}）`);
      });
      return `<div class="bench-breakdown-box">
        <div><strong>官方盲测（${liveItems.length}项）：</strong>${esc(liveItems.join("、") || "无")}</div>
        <div><strong>补充评测（${extItems.length}项）：</strong>${esc(extItems.join("、") || "无")}</div>
      </div>`;
    };

    const isTextOnly = (m) => !m.supports_vision || m.evidence?.dim_multimodal?.source === "unsupported";

    const fmtDiffChips = (dm, gm) => {
      const chips = CAPABILITY_DIMS.map((d) => {
        const diff = Number(dm.dimensions[d.key] || 0) - Number(gm.dimensions[d.key] || 0);
        const cls = diff > 0.05 ? "pos" : diff < -0.05 ? "neg" : "";
        const isMajor = Math.abs(diff) > 8.0;
        const sign = diff > 0 ? "+" : "";
        return `<span class="dim-diff-chip ${cls} ${isMajor ? "major" : ""}" ${isMajor ? `title="该维度分差绝对值超过 8 分，能力结构不同"` : ""}>${esc(d.short)} ${sign}${diff.toFixed(1)}${isMajor ? " !" : ""}</span>`;
      }).join("");
      const textOnlyNote = isTextOnly(dm)
        ? `<div class="sub-text" style="margin-top:4px;">${esc(t("bench.textOnlyNote"))}</div>`
        : "";
      return `<div class="dim-diff-list">${chips}</div>${textOnlyNote}`;
    };

    const benchEntries = domesticTargets.map(({ model: dm, isRefOnly }) => {
      let bestG = null;
      let minAbsDiff = Infinity;
      globalOfficial.forEach((g) => {
        const absD = Math.abs(dm.capScore - g.capScore);
        if (absD < minAbsDiff) {
          minAbsDiff = absD;
          bestG = g;
        }
      });
      const hasClose = Boolean(bestG && minAbsDiff <= 2.0);
      const capDiff = bestG ? dm.capScore - bestG.capScore : null;
      let maxDimDiffItem = null;
      if (bestG) {
        CAPABILITY_DIMS.forEach((d) => {
          const diff = Number(dm.dimensions[d.key] || 0) - Number(bestG.dimensions[d.key] || 0);
          if (!maxDimDiffItem || Math.abs(diff) > Math.abs(maxDimDiffItem.diff)) {
            maxDimDiffItem = { key: d.key, short: d.short, diff };
          }
        });
      }
      const hasMajorDimDiff = Boolean(maxDimDiffItem && Math.abs(maxDimDiffItem.diff) > 8.0);
      return { dm, isRefOnly, bestG, hasClose, capDiff, maxDimDiffItem, hasMajorDimDiff };
    });

    const fmtGapDelta = (val) => {
      if (!isNum(val)) return "";
      if (Math.abs(val) < 0.05) return t("bench.tieText");
      const dir = val > 0 ? t("bench.higherPrefix") : t("bench.behindPrefix");
      return `${dir} ${Math.abs(val).toFixed(1)} ${t("bench.pointUnit")}`;
    };

    bCards.innerHTML = benchEntries
      .map(({ dm, isRefOnly, bestG, hasClose, capDiff, maxDimDiffItem, hasMajorDimDiff }) => {
        const expanded = state.expandedBenchIds.has(dm.id);
        const pD = priceToCnyParts(dm);
        const dPriceTxt = pD ? `入 ¥${pD.inCny.toFixed(2)} / 出 ¥${pD.outCny.toFixed(2)}` : "暂无公开价";
        const pG = bestG ? priceToCnyParts(bestG) : null;
        const gPriceTxt = pG ? `入 ¥${pG.inCny.toFixed(2)} / 出 ¥${pG.outCny.toFixed(2)}` : "暂无公开价";

        const tags = [];
        if (bestG && capDiff !== null) {
          const deltaTxt = fmtGapDelta(capDiff);
          if (hasClose) {
            tags.push(`<span class="badge badge-live">${esc(t("bench.closeBadge"))} · ${esc(deltaTxt)}</span>`);
          } else {
            tags.push(`<span class="badge badge-warn">${esc(t("bench.gapBadge"))} · ${esc(deltaTxt)}</span>`);
          }
        }
        if (hasMajorDimDiff && maxDimDiffItem) {
          const dimDir = maxDimDiffItem.diff >= 0 ? t("bench.higherPrefix") : t("bench.behindPrefix");
          const dimTxt = `${maxDimDiffItem.short}${dimDir} ${Math.abs(maxDimDiffItem.diff).toFixed(1)} ${t("bench.pointUnit")}`;
          tags.push(`<span class="badge badge-est">${esc(dimTxt)}</span>`);
        }
        if (isRefOnly) {
          tags.push(`<span class="badge badge-warn">${esc(t("bench.refOnlyBadge"))}</span>`);
        }

        const dmCapTxt = isNum(dm.capScore) ? dm.capScore.toFixed(1) : "—";
        const gCapTxt = bestG && isNum(bestG.capScore) ? bestG.capScore.toFixed(1) : "—";

        return `<article class="bench-card">
          <div class="bench-matchup">
            <div class="bench-side left">
              <button class="model-name-btn bench-side-name" data-detail="${esc(dm.id)}">${esc(dm.name)}</button>
              <div class="bench-side-meta">${esc(dm.vendor)} · ${esc(t("bench.capScoreShort"))} ${dmCapTxt}</div>
            </div>
            <div class="bench-vs-mid">${esc(t("bench.vsLabel"))}</div>
            <div class="bench-side right">
              ${bestG
                ? `<button class="model-name-btn bench-side-name" data-detail="${esc(bestG.id)}">${esc(bestG.name)}</button>
                   <div class="bench-side-meta">${esc(bestG.vendor)} · ${esc(t("bench.capScoreShort"))} ${gCapTxt}</div>`
                : `<span class="bench-side-name">—</span>`}
            </div>
          </div>
          <div class="bench-footer-row">
            <div class="bench-tags-line">${tags.join("")}</div>
            <button type="button" class="btn btn-xs btn-ghost bench-toggle-btn" data-toggle-bench="${esc(dm.id)}" aria-expanded="${expanded ? "true" : "false"}">${esc(expanded ? t("bench.collapse") : t("bench.expand"))}</button>
          </div>
          <div class="bench-expand-body ${expanded ? "" : "hidden"}">
            ${bestG ? `<div><div class="m-metric-label" style="margin-bottom:4px;">${esc(t("bench.dimDiffLabel"))}</div>${fmtDiffChips(dm, bestG)}</div>` : ""}
            <div class="bench-price-row">
              <span><strong>国内价格：</strong>${esc(dPriceTxt)}</span>
              ${bestG ? `<span><strong>国外价格：</strong>${esc(gPriceTxt)}</span>` : ""}
            </div>
            ${isRefOnly ? buildBreakdownHtml(dm) : ""}
          </div>
        </article>`;
      })
      .join("");

    bCards.querySelectorAll("[data-toggle-bench]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.toggleBench;
        if (state.expandedBenchIds.has(id)) state.expandedBenchIds.delete(id);
        else state.expandedBenchIds.add(id);
        renderFlagshipTab();
      });
    });

    [fTbody, fCards, bCards].forEach((container) => {
      if (!container) return;
      container.querySelectorAll("[data-detail]").forEach((el) => {
        el.addEventListener("click", () => openModelDrawer(el.dataset.detail));
      });
    });
  }

  function renderAll() {
    renderSyncBanner();
    renderSummaryStrip();
    renderHeroCards();
    renderPickerPanel();
    renderPresetsAndSliders();
    renderRankingTable();
    renderFlagshipTab();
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
    if ($("#detailScoreDate")) {
      $("#detailScoreDate").textContent = state.dataTimestamps.score_date || "等待同步";
    }
    if ($("#detailLastSync")) {
      $("#detailLastSync").textContent = formatDateTime(state.dataTimestamps.live_updated_at || state.syncState.last_sync_at);
      $("#detailNextSync").textContent = state.isStaticPublic
        ? `GitHub Actions 云端每 ${state.settings.auto_interval_minutes || 30} 分钟自动抓取发布`
        : state.syncState.next_sync_at
          ? `${formatClockTime(state.syncState.next_sync_at)}（每 ${state.settings.auto_interval_minutes} 分钟）`
          : "等待调度";
      $("#detailLastSummary").textContent = state.syncState.last_summary || "等待首次采集";
    }
  }

  function renderSummaryStrip() {
    const qualifiedCount = state.models.filter((m) => !isInsufficientData(m)).length;
    const insuffCount = state.models.length - qualifiedCount;
    const scoreDate = state.dataTimestamps.score_date || "同步中";
    const liveUpdated = formatDateTime(state.dataTimestamps.live_updated_at || state.syncState.last_sync_at);
    $("#summaryLine").textContent = t("summary.line", {
      total: state.models.length,
      qualified: qualifiedCount,
      insufficient: insuffCount,
      scoreDate,
      liveUpdated,
    });
    const latest = state.news.find((n) => n.category !== "站内公告") || state.news[0];
    if (latest) {
      $("#latestHeadlineText").textContent = latest.title;
      $("#headlineMoreCount").textContent = t("summary.allNewsArrow", { count: state.news.length });
    }
  }

  function renderHeroCards() {
    const box = $("#heroSummaryCards");
    if (!box) return;
    if (state.loadStatus !== "ready" || !state.models.length) {
      box.innerHTML = "";
      return;
    }

    const official = state.models.filter((m) => !isInsufficientData(m));
    if (!official.length) {
      box.innerHTML = "";
      return;
    }

    const defaultNorm = normalizeWeights(state.defaultWeights);

    const overallWinner = official
      .map((m) => ({ m, sc: computeWeightedScore(m, defaultNorm) }))
      .sort((a, b) => (b.sc ?? -1) - (a.sc ?? -1))[0];

    const budgetWinner = state.models
      .map((m) => ({ m, cap: computeCapabilityScore(m), ap: avgPrice(m) }))
      .filter((x) => isNum(x.cap) && x.cap >= 85 && isNum(x.ap))
      .sort((a, b) => (a.ap - b.ap) || (b.cap - a.cap))[0];

    const domesticWinner = official
      .filter((m) => m.region === "国内")
      .map((m) => ({ m, sc: computeWeightedScore(m, defaultNorm) }))
      .sort((a, b) => (b.sc ?? -1) - (a.sc ?? -1))[0];

    const cards = [
      overallWinner && {
        label: t("hero.overallTop"),
        model: overallWinner.m,
        scoreTxt: `${overallWinner.sc.toFixed(1)} ${t("hero.scoreSuffix")}`,
        metaHtml: `<span>${esc(overallWinner.m.vendor)} · ${overallWinner.m.verified_count}/9 盲测</span>`,
      },
      budgetWinner && {
        label: t("hero.valueTop"),
        model: budgetWinner.m,
        scoreTxt: `${t("hero.capScorePrefix")} ${budgetWinner.cap.toFixed(1)} ${t("hero.scoreSuffix")}`,
        refBadge: isInsufficientData(budgetWinner.m) ? t("bench.refOnlyBadge") : "",
        metaHtml: (() => {
          const p = priceToCnyParts(budgetWinner.m);
          const priceStr = p ? `入¥${p.inCny.toFixed(2)} / 出¥${p.outCny.toFixed(2)}` : budgetWinner.m.vendor;
          return `<span>${esc(priceStr)}</span><span class="hero-meta-sep"> · </span><span class="hero-meta-note">${esc(t("hero.cap85Note"))}</span>`;
        })(),
      },
      domesticWinner && {
        label: t("hero.domesticTop"),
        model: domesticWinner.m,
        scoreTxt: `${domesticWinner.sc.toFixed(1)} ${t("hero.scoreSuffix")}`,
        metaHtml: `<span>${esc(domesticWinner.m.vendor)} · ${domesticWinner.m.verified_count}/9 盲测</span>`,
      },
    ].filter(Boolean);

    box.innerHTML = cards
      .map(
        (c) => `<button type="button" class="hero-card" data-hero-id="${esc(c.model.id)}">
          <div class="hero-card-top">
            <span class="hero-card-label">${esc(c.label)}</span>
            <span class="hero-card-score">${esc(c.scoreTxt)}</span>
          </div>
          <div class="hero-card-model">${esc(c.model.name)}</div>
          <div class="hero-card-meta">${c.metaHtml}</div>
          ${c.refBadge ? `<div class="hero-ref-row"><span class="hero-ref-badge">${esc(c.refBadge)}</span></div>` : ""}
        </button>`
      )
      .join("");

    box.querySelectorAll("[data-hero-id]").forEach((btn) => {
      btn.addEventListener("click", () => openModelDrawer(btn.dataset.heroId));
    });
  }

  const PICKER_USE_META = {
    overall: { label: "日常综合", dimKey: null, scoreLabel: "综合得分", requireVision: false },
    coding: { label: "写代码", dimKey: "coding", scoreLabel: "编程分", requireVision: false },
    writing: { label: "中文写作", dimKey: "language", scoreLabel: "语言分", requireVision: false },
    vision: { label: "图片与文档", dimKey: "multimodal", scoreLabel: "多模态分", requireVision: true },
    reasoning: { label: "数理推理", dimKey: "reasoning", scoreLabel: "推理分", requireVision: false },
    agent: { label: "Agent", dimKey: "agent", scoreLabel: "Agent分", requireVision: false },
  };
  const PICKER_BUDGET_LIMITS = { any: Infinity, mid: 4.0, cheap: 1.5 };
  const PICKER_DIM_NAMES = {
    reasoning: "数理推理",
    coding: "编程与前端",
    agent: "Agent执行",
    multimodal: "图片与文档",
    language: "中文与写作",
    efficiency: "价格与性价比",
  };

  function renderPickerPanel() {
    const panel = $("#pickerPanel");
    const btn = $("#btnTogglePicker");
    if (!panel) return;
    panel.classList.toggle("hidden", !state.pickerOpen);
    if (btn) btn.setAttribute("aria-expanded", state.pickerOpen ? "true" : "false");
    if (!state.pickerOpen) return;

    const metaEl = $("#pickerResultMeta");
    const cardsEl = $("#pickerResultCards");
    if (!metaEl || !cardsEl) return;

    if (state.loadStatus !== "ready" || !state.models.length) {
      metaEl.textContent = "正在加载模型数据...";
      cardsEl.innerHTML = "";
      return;
    }

    const useCfg = PICKER_USE_META[state.pickerUse] || PICKER_USE_META.overall;
    const budgetMax = PICKER_BUDGET_LIMITS[state.pickerBudget] ?? Infinity;
    const defaultNorm = normalizeWeights(state.defaultWeights);

    let pool = state.models.map((m) => {
      const overallScore = computeWeightedScore(m, defaultNorm);
      const targetScore = useCfg.dimKey ? Number(m.dimensions?.[useCfg.dimKey]) : overallScore;
      const ap = avgPrice(m);
      return { m, overallScore, targetScore, ap };
    });

    if (!state.pickerIncludeInsuff) {
      pool = pool.filter((x) => !isInsufficientData(x.m));
    }
    if (useCfg.requireVision) {
      pool = pool.filter((x) => Boolean(x.m.supports_vision) && x.m.evidence?.dim_multimodal?.source !== "unsupported");
    }
    if (Number.isFinite(budgetMax)) {
      pool = pool.filter((x) => isNum(x.ap) && x.ap <= budgetMax);
    }
    if (state.pickerRegion === "domestic") {
      pool = pool.filter((x) => x.m.region === "国内");
    }
    pool = pool.filter((x) => isNum(x.targetScore));
    pool.sort((a, b) => (b.targetScore - a.targetScore) || ((a.ap ?? Infinity) - (b.ap ?? Infinity)));

    const top3 = pool.slice(0, 3);
    const budgetLabel = state.pickerBudget === "cheap"
      ? "省钱（约≤¥1.08/10万字，综合价按输入75%、输出25%计算）"
      : state.pickerBudget === "mid"
        ? "适中（约≤¥2.88/10万字，综合价按输入75%、输出25%计算）"
        : "不限预算";
    const regionLabel = state.pickerRegion === "domestic" ? "仅国内" : "不限地区";
    const scopeLabel = state.pickerIncludeInsuff ? "含数据不足模型" : "仅盲测达标（≥5/9）";
    const visionNote = useCfg.requireVision ? " · 已排除不支持图片的模型" : "";

    if (!top3.length) {
      metaEl.textContent = `当前条件（${useCfg.label} · ${budgetLabel} · ${regionLabel} · ${scopeLabel}${visionNote}）下暂无匹配模型。`;
      cardsEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;padding:20px 12px;">暂无符合条件的模型，可尝试放宽预算或开启「包含数据不足模型」。</div>`;
      return;
    }

    const countNote = pool.length < 3 ? `符合条件的模型共 ${pool.length} 款（不足 3 款，已全部展示）` : `共筛选出 ${pool.length} 款符合条件的模型，按「${useCfg.scoreLabel}」推荐前 3 款`;
    metaEl.textContent = `${countNote} · ${budgetLabel} · ${regionLabel} · ${scopeLabel}${visionNote}`;

    const calcMedian = (vals) => {
      const sorted = vals.filter(isNum).map(Number).sort((a, b) => a - b);
      if (!sorted.length) return null;
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    };

    const ABILITY_KEYS = ["reasoning", "coding", "agent", "multimodal", "language"];
    const ABILITY_SHORT = {
      reasoning: "推理",
      coding: "编程",
      agent: "Agent",
      multimodal: "多模态",
      language: "中文写作",
    };

    const poolMedians = {};
    ABILITY_KEYS.forEach((k) => {
      poolMedians[k] = calcMedian(pool.map((x) => x.m.dimensions?.[k]));
    });
    const poolMedianPrice = calcMedian(pool.map((x) => x.ap));

    const topN = top3.length;
    const pricedTop = top3.map((x) => x.ap).filter(isNum);
    const minTopPrice = pricedTop.length ? Math.min(...pricedTop) : Infinity;
    const maxTopPrice = pricedTop.length ? Math.max(...pricedTop) : -Infinity;
    const maxTopOverall = Math.max(...top3.map((x) => (isNum(x.overallScore) ? x.overallScore : -Infinity)));

    const buildReason = (item, idx) => {
      const m = item.m;
      const advantages = [];

      if (idx === 0) {
        advantages.push(topN > 1 ? `${topN} 款中${useCfg.scoreLabel}最高` : `当前条件下${useCfg.scoreLabel}领先`);
      }

      if (topN > 1 && isNum(item.ap) && Math.abs(item.ap - minTopPrice) < 1e-6 && maxTopPrice > minTopPrice + 0.01) {
        const sameMinCount = top3.filter((x) => isNum(x.ap) && Math.abs(x.ap - minTopPrice) < 1e-6).length;
        advantages.push(sameMinCount === 1 ? `${topN} 款中价格最低` : "价格并列最低");
      }

      if (useCfg.dimKey && topN > 1 && isNum(item.overallScore) && Math.abs(item.overallScore - maxTopOverall) < 0.05) {
        const sameMaxCount = top3.filter((x) => isNum(x.overallScore) && Math.abs(x.overallScore - maxTopOverall) < 0.05).length;
        if (sameMaxCount === 1) advantages.push("综合得分最高");
      }

      // 找出该模型在推荐组中领先幅度最大的非主目标能力项
      if (topN > 1 && advantages.length < 2) {
        let bestLead = null;
        ABILITY_KEYS.forEach((k) => {
          if (k === useCfg.dimKey) return;
          const myVal = Number(m.dimensions?.[k]);
          if (!isNum(myVal)) return;
          const others = top3.filter((x) => x.m.id !== m.id).map((x) => Number(x.m.dimensions?.[k])).filter(isNum);
          if (!others.length) return;
          const maxOther = Math.max(...others);
          const lead = myVal - maxOther;
          if (lead > 0.05 && (!bestLead || lead > bestLead.lead)) {
            bestLead = { k, lead };
          }
        });
        if (bestLead) {
          advantages.push(`${ABILITY_SHORT[bestLead.k]}分最高`);
        }
      }

      if (advantages.length < 2 && m.verified_count === 9) {
        const allNine = top3.every((x) => x.m.verified_count === 9);
        if (!allNine) advantages.push("全 9 项盲测覆盖最完整");
      }

      if (advantages.length < 2 && m.region === "国内" && state.pickerRegion !== "domestic") {
        const domCount = top3.filter((x) => x.m.region === "国内").length;
        if (domCount === 1) advantages.push("唯一国内模型");
      }

      if (advantages.length < 2) {
        const bestOwn = ABILITY_KEYS
          .filter((k) => k !== useCfg.dimKey)
          .map((k) => ({ k, diff: Number(m.dimensions?.[k] || 0) - Number(poolMedians[k] || 0) }))
          .sort((a, b) => b.diff - a.diff)[0];
        if (bestOwn && bestOwn.diff > 3.0) {
          advantages.push(`${ABILITY_SHORT[bestOwn.k]}明显高于同类均线`);
        }
      }

      const finalAdv = advantages.slice(0, 2);
      if (finalAdv.length && topN > 1 && !finalAdv[0].includes(`${topN} 款`) && !finalAdv[0].includes("均线")) {
        finalAdv[0] = `${topN} 款中${finalAdv[0]}`;
      }
      return `${finalAdv.join("，")}。`;
    };

    const buildWeakness = (item) => {
      const m = item.m;
      const isPriceClearlyHigh = state.pickerBudget === "any" && isNum(item.ap) && (
        (isNum(poolMedianPrice) && item.ap >= poolMedianPrice * 2.5) || item.ap >= 12.0
      );

      let worst = null;
      ABILITY_KEYS.forEach((k) => {
        const v = Number(m.dimensions?.[k]);
        const med = poolMedians[k];
        if (!isNum(v) || !isNum(med)) return;
        const diff = v - med;
        if (diff < -0.05 && (!worst || diff < worst.diff)) {
          worst = { k, v, med, diff };
        }
      });

      if (!worst) {
        return isPriceClearlyHigh
          ? "没有明显能力短板，但 API 价格明显偏高。"
          : "没有明显短板。";
      }

      const baseWeak = (!m.supports_vision || m.evidence?.dim_multimodal?.source === "unsupported") && worst.k === "multimodal"
        ? "不支持图像输入（多模态按基线 50 分计）"
        : `${ABILITY_SHORT[worst.k]}相对偏弱（低于同类模型中位数 ${Math.abs(worst.diff).toFixed(1)} 分）`;

      return isPriceClearlyHigh ? `${baseWeak}，且 API 价格明显偏高。` : `${baseWeak}。`;
    };

    cardsEl.innerHTML = top3
      .map((item, idx) => {
        const m = item.m;
        const rank = idx + 1;
        const badgeCls = rank === 1 ? "top1" : rank === 2 ? "top2" : "top3";
        const p = priceToCnyParts(m);
        const blendedCny = isNum(item.ap) ? item.ap * TOKENS_PER_100K_CHARS_M * USD_TO_CNY : null;
        const priceTxt = p
          ? `入 ¥${p.inCny.toFixed(2)} / 出 ¥${p.outCny.toFixed(2)}（每10万字）· 综合约 ¥${blendedCny.toFixed(2)}（按输入75%、输出25%计算）`
          : "暂无公开标准价";
        const inDock = state.dockCompareIds.includes(m.id);
        const isInsuff = isInsufficientData(m);
        return `<article class="picker-card">
          <div class="picker-card-top">
            <div class="picker-card-title">
              <span class="rank-badge ${badgeCls}">${rank}</span>
              <div class="picker-card-name-wrap">
                <button class="model-name-btn" data-detail="${esc(m.id)}">${esc(m.name)}</button>
                <div class="model-sub">
                  <span>${esc(m.vendor)} · ${esc(m.region)} · ${m.verified_count}/9 盲测</span>
                  ${isInsuff ? `<span class="badge badge-warn" style="font-size:10px;padding:1px 5px;">${esc(t("bench.refOnlyBadge"))}</span>` : ""}
                </div>
              </div>
            </div>
            <div class="picker-card-score">
              <div class="picker-score-num">${item.targetScore.toFixed(1)}</div>
              <div class="picker-score-lbl">${esc(useCfg.scoreLabel)}</div>
            </div>
          </div>
          <div class="picker-card-price">${esc(priceTxt)}</div>
          <div class="picker-card-notes">
            <div class="picker-note-item picker-note-pro"><strong>${esc(t("picker.reasonLabel"))}：</strong>${esc(buildReason(item, idx))}</div>
            <div class="picker-note-item picker-note-con"><strong>${esc(t("picker.weaknessLabel"))}：</strong>${esc(buildWeakness(item))}</div>
          </div>
          <div class="picker-card-foot">
            <span class="muted-sm">${isNum(item.overallScore) ? `综合 ${item.overallScore.toFixed(1)} 分` : ""}</span>
            <div class="m-rank-actions">
              <button class="btn btn-xs" data-detail="${esc(m.id)}">详情</button>
              <button class="btn btn-xs ${inDock ? "btn-compare-added" : ""}" data-toggle-dock="${esc(m.id)}">${inDock ? "已选" : "对比"}</button>
            </div>
          </div>
        </article>`;
      })
      .join("");

    cardsEl.querySelectorAll("[data-detail]").forEach((el) => {
      el.addEventListener("click", () => openModelDrawer(el.dataset.detail));
    });
    cardsEl.querySelectorAll("[data-toggle-dock]").forEach((el) => {
      el.addEventListener("click", () => {
        toggleDockCompare(el.dataset.toggleDock);
        renderPickerPanel();
      });
    });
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

  function renderStatePlaceholder(el, kind, retryFn) {
    el.classList.remove("hidden", "is-error");
    if (kind === "loading") {
      el.innerHTML = "正在加载实时榜单与评测数据，请稍候...";
    } else if (kind === "error") {
      el.classList.add("is-error");
      el.innerHTML = `<div>数据加载失败：${esc(state.loadError || "请检查网络连接")}</div><div class="retry-btn-wrap"><button type="button" class="btn btn-primary btn-xs" data-retry-load="1">重新加载</button></div>`;
      const btn = el.querySelector("[data-retry-load]");
      if (btn && retryFn) btn.addEventListener("click", retryFn);
    }
  }

  function renderRankingTable() {
    const tbody = $("#rankingTableBody");
    const mobileCards = $("#rankingMobileCards");
    const empty = $("#rankingEmpty");

    if (state.loadStatus === "loading") {
      tbody.innerHTML = "";
      if (mobileCards) mobileCards.innerHTML = "";
      renderStatePlaceholder(empty, "loading");
      return;
    }
    if (state.loadStatus === "error") {
      tbody.innerHTML = "";
      if (mobileCards) mobileCards.innerHTML = "";
      renderStatePlaceholder(empty, "error", loadBootstrap);
      return;
    }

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

    if (state.onlyQualified) {
      rows = rows.filter((m) => !isInsufficientData(m));
    }

    if (q) {
      rows = rows.filter(
        (m) => m.name.toLowerCase().includes(q) || m.vendor.toLowerCase().includes(q) || m.tagline.toLowerCase().includes(q)
      );
    }

    const cmpNullableDesc = (a, b) => (isNum(b) ? Number(b) : -Infinity) - (isNum(a) ? Number(a) : -Infinity);
    const sortFn = (a, b) => {
      if (state.modelSort === "elo") return cmpNullableDesc(a.arena_elo, b.arena_elo);
      if (state.modelSort === "coding") return cmpNullableDesc(a.dimensions.coding, b.dimensions.coding);
      if (state.modelSort === "chinese") return cmpNullableDesc(a.dimensions.language, b.dimensions.language);
      if (state.modelSort === "price_asc") {
        return (isNum(a.avgP) ? Number(a.avgP) : Infinity) - (isNum(b.avgP) ? Number(b.avgP) : Infinity);
      }
      return cmpNullableDesc(a.weighted, b.weighted);
    };

    const rankedRows = rows.slice().sort(sortFn);
    const insufficientRows = [];

    if (!rows.length) {
      tbody.innerHTML = "";
      if (mobileCards) mobileCards.innerHTML = "";
      empty.classList.remove("hidden", "is-error");
      empty.textContent = "没有匹配当前筛选条件的模型。";
      return;
    }
    empty.classList.add("hidden");

    const canShowRankChanges = () => (
      state.activePresetId !== "custom" &&
      state.modelFilter === "all" &&
      !state.onlyQualified &&
      !state.modelSearch.trim() &&
      state.modelSort === "weighted"
    );

    const showChanges = canShowRankChanges();
    const rc = state.rankChanges || { status: "no_history" };
    const rcBar = $("#rankChangeBar");
    if (rcBar) {
      if (!showChanges || rc.status === "no_history") {
        rcBar.classList.add("hidden");
        rcBar.innerHTML = "";
      } else if (rc.status === "rule_updated") {
        rcBar.classList.remove("hidden");
        rcBar.innerHTML = `<span class="badge badge-warn">${esc(t("ranking.ruleUpdatedBadge"))}</span><span>${esc(t("ranking.ruleUpdatedNote"))}</span>`;
      } else if (rc.status === "ok" && rc.compared_score_date) {
        rcBar.classList.remove("hidden");
        rcBar.innerHTML = `<span>${esc(t("ranking.changeCompared", { date: rc.compared_score_date }))}</span>`;
      } else {
        rcBar.classList.add("hidden");
        rcBar.innerHTML = "";
      }
    }

    const renderRankDeltaHtml = (modelId) => {
      if (!showChanges || rc.status !== "ok") return "";
      const info = rc.presets?.[state.activePresetId]?.[modelId];
      if (!info) return "";
      if (info.status === "up" && info.delta > 0) {
        return `<span class="rank-delta up" title="较 ${esc(rc.compared_score_date)} 上升 ${info.delta} 位">↑${info.delta}</span>`;
      }
      if (info.status === "down" && info.delta < 0) {
        return `<span class="rank-delta down" title="较 ${esc(rc.compared_score_date)} 下降 ${Math.abs(info.delta)} 位">↓${Math.abs(info.delta)}</span>`;
      }
      if (info.status === "new") {
        return `<span class="rank-delta new" title="较 ${esc(rc.compared_score_date)} 为新上榜模型">${esc(t("ranking.newEntry"))}</span>`;
      }
      return "";
    };

    const renderDesktopRow = (m, rank) => {
      const badgeCls = rank === 1 ? "top1" : rank === 2 ? "top2" : rank === 3 ? "top3" : "";
      const deltaHtml = renderRankDeltaHtml(m.id);
      const rankCellHtml = rank !== null
        ? `<div class="rank-cell-stack"><span class="rank-badge ${badgeCls}">${rank}</span>${deltaHtml}</div>`
        : `<span class="rank-na-badge" title="官方盲测少于 ${MIN_BLIND_FOR_RANK}/9 项，数据不足，仅供参考">数据不足</span>`;
      const inDock = state.dockCompareIds.includes(m.id);
      const ev = m.evidence || {};
      const highlights = Array.isArray(ev._highlights) ? ev._highlights : [];
      const extSources = Array.isArray(ev._ext_sources) ? ev._ext_sources : [];
      const blindLabel = m.verified_count === 9 ? "9/9 全盲测" : `${m.verified_count}/9 盲测`;

      const eloTitle = isNum(m.arena_elo)
        ? `${m.arena_elo} Elo${isNum(m.arena_rank) ? ` (#${m.arena_rank})` : ""}`
        : `<span class="ext-source-note">无总榜官方盲测</span>`;

      let sourceNote = "";
      if (extSources.length > 0) {
        sourceNote = `<div class="sub-text"><span class="ext-source-note">${blindLabel}</span> · 补充 ${esc(extSources.slice(0, 2).join(" / "))}</div>`;
      } else if (highlights.length > 0) {
        sourceNote = `<div class="sub-text"><span class="highlight-tags">${esc(highlights.join(" · "))}</span> · ${blindLabel}</div>`;
      } else {
        sourceNote = `<div class="sub-text">${m.arena_votes ? `${m.arena_votes.toLocaleString()} 票` : "同步中"} · ${blindLabel}</div>`;
      }

      const scoreCell = isNum(m.weighted)
        ? `<div class="score-wrap">
            <span class="score-num">${m.weighted.toFixed(1)}</span>
            <div class="progress-track"><div class="progress-fill" style="width:${Math.max(8, Math.min(100, m.weighted)).toFixed(1)}%"></div></div>
          </div>`
        : `<span class="muted-sm">同步中</span>`;

      let priceLine = "";
      const pParts = priceToCnyParts(m);
      if (pParts) {
        const priceOrigin = m.openrouter_matched_id
          ? `API 定价 $${m.input_price}/$${m.output_price} · ${formatContext(m.context_k)}`
          : `API 定价 · ${esc(m.price_source || "官方定价")} ($${m.input_price}/$${m.output_price})`;
        priceLine = `<div class="primary-metric" title="${esc(PRICE_ASSUMPTION_NOTE)}">入 ¥${pParts.inCny.toFixed(2)} / 出 ¥${pParts.outCny.toFixed(2)}</div><div class="sub-text">${priceOrigin}</div>`;
      } else {
        priceLine = `<div class="primary-metric muted-sm">暂无公开标准价</div><div class="sub-text">${formatContext(m.context_k)} 上下文</div>`;
      }

      return `
      <tr>
        <td>${rankCellHtml}</td>
        <td>
          <button class="model-name-btn" data-detail="${esc(m.id)}">${esc(m.name)}</button>
          <div class="model-sub">
            <span>${esc(m.vendor)} · ${esc(m.region)}</span>
            ${m.license_type === "开源权重" ? `<span class="tag-open">开源</span>` : ""}
            ${rank !== null && isInsufficientData(m) ? `<span class="badge badge-warn" style="font-size:10.5px;padding:1px 6px;">${esc(t("bench.refOnlyBadge"))}</span>` : ""}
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
    };

    const desktopParts = rankedRows.map((m, idx) => renderDesktopRow(m, idx + 1));
    if (insufficientRows.length) {
      desktopParts.push(
        `<tr class="insufficient-divider-row"><td colspan="6"><strong>${esc(t("ranking.insufficientTitle", { count: insufficientRows.length }))}</strong><div class="muted-sm" style="margin-top:2px;">${esc(t("ranking.insufficientNote", { min: MIN_BLIND_FOR_RANK }))}</div></td></tr>`
      );
      insufficientRows.forEach((m) => desktopParts.push(renderDesktopRow(m, null)));
    }
    tbody.innerHTML = desktopParts.join("");

    tbody.querySelectorAll("[data-detail]").forEach((el) => {
      el.addEventListener("click", () => openModelDrawer(el.dataset.detail));
    });
    tbody.querySelectorAll("[data-toggle-dock]").forEach((el) => {
      el.addEventListener("click", () => toggleDockCompare(el.dataset.toggleDock));
    });

    if (mobileCards) {
      const scoreShortLbl = getActivePresetName();
      const renderMobileCard = (m, rank) => {
        const badgeCls = rank === 1 ? "top1" : rank === 2 ? "top2" : rank === 3 ? "top3" : "";
        const deltaHtml = renderRankDeltaHtml(m.id);
        const rankHtml = rank !== null
          ? `<div class="rank-cell-stack"><span class="rank-badge ${badgeCls}">${rank}</span>${deltaHtml}</div>`
          : `<span class="rank-na-badge">数据不足</span>`;
        const inDock = state.dockCompareIds.includes(m.id);
        const pParts = priceToCnyParts(m);
        const priceTxt = pParts
          ? `入 ¥${pParts.inCny.toFixed(2)} / 出 ¥${pParts.outCny.toFixed(2)}`
          : "暂无公开标准价";
        const blindTxt = m.verified_count === 9
          ? "9/9 项全盲测"
          : `${m.verified_count}/9 项盲测 · ${9 - m.verified_count} 项补充`;
        const eloShort = isNum(m.arena_elo)
          ? `LMArena ${m.arena_elo} Elo (#${m.arena_rank})`
          : "无总榜官方盲测";

        return `<article class="m-rank-card">
          <div class="m-rank-head">
            <div class="m-rank-title-wrap">
              ${rankHtml}
              <div class="m-rank-name-box">
                <button class="model-name-btn" data-detail="${esc(m.id)}">${esc(m.name)}</button>
                <div class="model-sub">
                  <span>${esc(m.vendor)} · ${esc(m.region)}</span>
                  ${m.license_type === "开源权重" ? `<span class="tag-open">开源</span>` : ""}
                  ${rank !== null && isInsufficientData(m) ? `<span class="badge badge-warn" style="font-size:10px;padding:1px 5px;">${esc(t("bench.refOnlyBadge"))}</span>` : ""}
                </div>
              </div>
            </div>
            <div class="m-rank-score-box">
              <div class="m-rank-score-val">${isNum(m.weighted) ? m.weighted.toFixed(1) : "—"}</div>
              <div class="m-rank-score-lbl">${rank !== null ? esc(scoreShortLbl) : `${esc(scoreShortLbl)}参考`}</div>
            </div>
          </div>
          <div class="m-rank-metrics">
            <div class="m-metric-item">
              <div class="m-metric-label">输入 / 输出（每10万字）</div>
              <div class="m-metric-val">${esc(priceTxt)}</div>
            </div>
            <div class="m-metric-item">
              <div class="m-metric-label">盲测覆盖项（不含价格）</div>
              <div class="m-metric-val">${esc(blindTxt)}</div>
            </div>
          </div>
          <div class="m-rank-foot">
            <span class="m-rank-elo">${esc(eloShort)}</span>
            <div class="m-rank-actions">
              <button class="btn btn-xs" data-detail="${esc(m.id)}">详情</button>
              <button class="btn btn-xs ${inDock ? "btn-compare-added" : ""}" data-toggle-dock="${esc(m.id)}">${inDock ? "已选" : "对比"}</button>
            </div>
          </div>
        </article>`;
      };

      const mobileParts = rankedRows.map((m, idx) => renderMobileCard(m, idx + 1));
      if (insufficientRows.length) {
        mobileParts.push(
          `<div class="m-insufficient-divider"><strong>${esc(t("ranking.insufficientTitle", { count: insufficientRows.length }))}</strong><div class="muted-sm">${esc(t("ranking.insufficientNote", { min: MIN_BLIND_FOR_RANK }))}</div></div>`
        );
        insufficientRows.forEach((m) => mobileParts.push(renderMobileCard(m, null)));
      }
      mobileCards.innerHTML = mobileParts.join("");

      mobileCards.querySelectorAll("[data-detail]").forEach((el) => {
        el.addEventListener("click", () => openModelDrawer(el.dataset.detail));
      });
      mobileCards.querySelectorAll("[data-toggle-dock]").forEach((el) => {
        el.addEventListener("click", () => toggleDockCompare(el.dataset.toggleDock));
      });
    }
  }

  function renderEvidenceBadge(ev) {
    if (!ev) return `<span class="badge badge-est">等待同步</span>`;
    if (ev.source === "api_price") {
      const variantTxt = ev.matched_variant ? ` [${ev.matched_variant}]` : "";
      return `<span class="badge badge-primary">API 定价 · ${esc(ev.board)} ${esc(ev.detail)}${esc(variantTxt)}</span>`;
    }
    if (ev.source === "live") {
      const variantTxt = ev.matched_variant ? ` [${ev.matched_variant}]` : "";
      return `<span class="badge badge-live">官方盲测 · ${esc(ev.board)} ${esc(ev.detail)}${esc(variantTxt)}</span>`;
    }
    if (ev.source === "unsupported") {
      return `<span class="badge badge-est">不支持图像输入（按基线50分计）</span>`;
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
    const pParts = priceToCnyParts(m);

    $("#drawerHeaderContent").innerHTML = `
      <h2 class="drawer-title">${esc(m.name)}</h2>
      <div class="model-sub" style="margin-top:6px;">
        <span>${esc(m.vendor)} · ${esc(m.region)} · ${esc(m.license_name)}</span>
        ${isNum(weighted) ? `<span class="badge badge-primary">${esc(getActiveScoreLabel())} ${weighted.toFixed(1)}</span>` : ""}
        <span class="badge ${m.verified_count === 9 ? "badge-live" : "badge-warn"}">${m.verified_count}/9 项官方盲测 · ${9 - m.verified_count} 项补充测试</span>
        ${isInsufficientData(m) ? `<span class="badge badge-warn">${esc(t("bench.refOnlyBadge"))}（${m.verified_count}/9 盲测）</span>` : ""}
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
        <div><strong>盲测溯源：</strong>${isNum(m.arena_elo) ? `LMArena 去水分总榜 #${m.arena_rank}（<code>${esc(m.arena_matched_name)}</code> · ${m.arena_votes.toLocaleString()} 票 · 评分日期 ${esc(m.arena_publish_date)}）` : `无 LMArena 文本总榜官方数据（已按已上榜专项盲测 + 下方标注的公开基准评测参与排名）`}</div>
        <div><strong>API 定价溯源：</strong>${m.openrouter_matched_id ? `OpenRouter 正式 ID <code>${esc(m.openrouter_matched_id)}</code>（已排除 batch/free 变体）` : (hasAnyPrice(m) ? `采用 <strong>${esc(m.price_source)}</strong>（$${m.input_price}/$${m.output_price}/M）` : "暂无公开 API 标准价")}</div>
        <div class="muted-sm" style="margin-top:4px;">${esc(PRICE_ASSUMPTION_NOTE)}</div>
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
          <div class="spec-tile-sub">约 ${Math.max(1, Math.round((m.context_k || 128) * 0.1))} 万汉字（按 1 字≈1 Token）</div>
        </div>
        <div class="spec-tile">
          <div class="spec-tile-label">API 单价（每10万字估算）</div>
          <div class="spec-tile-val">${pParts ? `入 ¥${pParts.inCny.toFixed(2)} / 出 ¥${pParts.outCny.toFixed(2)}` : "暂无公开价"}</div>
          <div class="spec-tile-sub">${hasAnyPrice(m) ? `原价 $${m.input_price} / $${m.output_price} /M` : "未公开"}</div>
        </div>
      </div>

      <section>
        <h3 class="drawer-section-title"><span>6 大核心能力与数据来源（价格项独立标为 API 定价）</span></h3>
        <div class="dna-bar-list">${dimsHtml}</div>
      </section>

      <section>
        <h3 class="drawer-section-title"><span>9 项能力评测 + 1 项 API 定价明细</span></h3>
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
        <p style="margin:0 0 6px;"><strong>1. 第一优先级：LMArena 官方去水分盲测主榜（绿色标签，共 9 项能力评测）</strong></p>
        <p style="margin:0;">同步 <code>arena.ai/leaderboard</code> 默认开启的 Style Control 去格式水分主榜、WebDev 榜与 Agent 榜，同型号取最高已放榜思考档位并注明精确官方条目名。盲测覆盖项数仅统计 9 项能力评测（<code>x/9</code>），不含价格项。</p>
      </div>
      <div class="evidence-box">
        <p style="margin:0 0 6px;"><strong>2. 第二优先级：无官方盲测项正常参评并标注补充评测集（琥珀色标签）</strong></p>
        <p style="margin:0;">若某模型刚发布或未进入某 LMArena 子榜 Top 100，系统采用权威公开基准测试（如 <code>GPQA Diamond</code>、<code>MMMU-Pro</code>、<code>DocVQA</code>、<code>Terminal-Bench</code>、<code>DeepSWE</code>、<code>SWE-bench Verified</code>、<code>LiveBench 2.0</code>、<code>SuperCLUE</code>）折算参与排名，并在该项旁醒目标注具体测试集名称。</p>
      </div>
      <div class="evidence-box">
        <p style="margin:0 0 6px;"><strong>3. 价格与性价比维度（蓝色「API 定价」标签）与 10 万字换算假设</strong></p>
        <p style="margin:0;">价格维度独立标记为「<strong>API 定价</strong>」（优先采用 OpenRouter 标准非折扣价，未上架国产模型采用火山引擎/百度千帆等官方定价）。页面分别展示<strong>输入 10 万字</strong>和<strong>输出 10 万字</strong>费用，${esc(PRICE_ASSUMPTION_NOTE)}。</p>
      </div>
      <div class="evidence-box">
        <p style="margin:0 0 6px;"><strong>4. 统一排名规则与盲测达标标注（≥ ${MIN_BLIND_FOR_RANK}/9 项）</strong></p>
        <p style="margin:0;">综合总榜、编程与前端、数理与推理、视觉与文档、高性价比及自定义权重均纳入全部 43 款模型统一排名，总分公式与权重不变。官方盲测覆盖少于 <strong>${MIN_BLIND_FOR_RANK}/9</strong> 的模型在电脑端与手机端均醒目标注「<strong>数据不足，仅供参考</strong>」（不代表模型能力较弱）；打开工具栏「<strong>只看盲测达标模型</strong>」开关可隐藏此类模型并重新编号，切换分类时保持开关状态。首屏「综合第一」「国内第一」及「旗舰对比」仍严格仅取盲测 ≥ ${MIN_BLIND_FOR_RANK}/9 的达标模型；首屏「高能力中最省钱」覆盖全部能力分 ≥ 85 的模型，若入选模型盲测不足则同步标注「数据不足，仅供参考」。</p>
      </div>
      <div class="evidence-box">
        <p style="margin:0 0 6px;"><strong>5. 旗舰对比与国内对标规则</strong></p>
        <p style="margin:0;">各家旗舰榜取每个厂商正式榜（盲测 ≥ ${MIN_BLIND_FOR_RANK}/9）中综合得分最高的一款（无达标型号者列入数据不足）。国内对标表按不含价格的五维能力分（推理 25、编程 25、Agent 15、多模态 15、语言 10 归一化至 100）匹配国外正式榜最接近模型：总分差超过 2 分标为「有一定差距」，任一维度分差超过 8 分时突出显示并标注「能力结构不同」。对标结果按本站评分估算，不代表实际体验等同。</p>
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
    const scoreLabel = getActiveScoreLabel();
    const arr = models.map((m) => ({ ...m, weighted: computeWeightedScore(m, norm), avgP: avgPrice(m) }));
    const best = [...arr].filter((x) => isNum(x.weighted)).sort((a, b) => b.weighted - a.weighted)[0];
    const code = [...arr].filter((x) => isNum(x.dimensions.coding)).sort((a, b) => b.dimensions.coding - a.dimensions.coding)[0];
    const cheap = [...arr].filter((x) => isNum(x.avgP)).sort((a, b) => a.avgP - b.avgP)[0];

    $("#compareVerdicts").innerHTML = `
      <div class="verdict-card">
        <div class="verdict-title">${esc(scoreLabel)}领先</div>
        <div class="verdict-model">${esc(best ? best.name : "待同步")}</div>
        <div class="verdict-reason">${best ? `得分 ${best.weighted.toFixed(1)} · ${isNum(best.arena_elo) ? `盲测 ${best.arena_elo} Elo` : "含标注补充基准"}` : "—"}</div>
      </div>
      <div class="verdict-card">
        <div class="verdict-title">编程与前端领先</div>
        <div class="verdict-model">${esc(code ? code.name : "—")}</div>
        <div class="verdict-reason">${code ? `编程维度 ${code.dimensions.coding.toFixed(1)} 分` : "—"}</div>
      </div>
      <div class="verdict-card">
        <div class="verdict-title">API 单价最省钱</div>
        <div class="verdict-model">${esc(cheap ? cheap.name : "暂无公开定价")}</div>
        <div class="verdict-reason">${cheap ? `${priceToCnyHint(cheap)}` : "—"}</div>
      </div>`;
  }

  function renderRadarChart(models) {
    const size = 440, cx = size / 2, cy = size / 2, maxR = 122, labelR = 152, n = state.dimensions.length;
    const minVal = 48, maxVal = 100;
    const pt = (idx, val) => {
      const a = (Math.PI * 2 * idx) / n - Math.PI / 2;
      const r = Math.max(0.08, Math.min(1, (val - minVal) / (maxVal - minVal)));
      return [cx + Math.cos(a) * maxR * r, cy + Math.sin(a) * maxR * r];
    };
    const labelPt = (idx) => {
      const a = (Math.PI * 2 * idx) / n - Math.PI / 2;
      return [cx + Math.cos(a) * labelR, cy + Math.sin(a) * labelR];
    };
    let grid = "";
    [60, 70, 80, 90, 100].forEach((lvl) => {
      grid += `<polygon points="${state.dimensions.map((_, i) => pt(i, lvl).join(",")).join(" ")}" fill="none" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="${lvl === 100 ? "none" : "3 3"}" opacity="0.7"/>`;
    });
    let axes = "";
    state.dimensions.forEach((d, i) => {
      const [x2, y2] = pt(i, 100);
      const [lx, ly] = labelPt(i);
      const anchor = lx < cx - 14 ? "end" : lx > cx + 14 ? "start" : "middle";
      const dy = ly < cy - 10 ? 0 : ly > cy + 10 ? 10 : 4;
      axes += `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="var(--border-strong)" stroke-width="1" opacity="0.55"/>`;
      axes += `<text x="${lx}" y="${ly + dy}" text-anchor="${anchor}" fill="var(--text)" font-size="12.5" font-weight="600">${esc(d.short)}</text>`;
    });
    const polys = models
      .map((m, mi) => {
        const color = COMPARE_COLORS[mi % 4];
        const op = state.radarHighlightId && state.radarHighlightId !== m.id ? 0.14 : 1;
        const coords = state.dimensions.map((d, i) => {
          const v = m.dimensions[d.key];
          const ev = (m.evidence || {})[`dim_${d.key}`];
          const isSolid = ev?.source === "live" || ev?.source === "api_price";
          const srcLabel = ev?.source === "api_price" ? `API 定价: ${ev.board}` : ev?.source === "live" ? "官方盲测" : `补充: ${ev?.board || ""}`;
          return { p: pt(i, isNum(v) ? Number(v) : 50), isSolid, v, label: d.name, srcLabel };
        });
        return `<g opacity="${op}" style="transition:opacity 0.16s">
          <polygon points="${coords.map((c) => c.p.join(",")).join(" ")}" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="2.2"/>
          ${coords.map((c) => `<circle cx="${c.p[0]}" cy="${c.p[1]}" r="3.5" fill="${c.isSolid ? color : "var(--surface)"}" stroke="${color}" stroke-width="1.8"><title>${esc(m.name)} · ${esc(c.label)}: ${c.v} (${esc(c.srcLabel)})</title></circle>`).join("")}
        </g>`;
      })
      .join("");
    $("#radarChartContainer").innerHTML = `<svg viewBox="0 0 ${size} ${size}">${grid}${axes}${polys}</svg>`;
    if ($("#radarChartHint")) {
      $("#radarChartHint").textContent = isMobileViewport()
        ? t("compare.radarHintMobile")
        : t("compare.radarHintDesktop");
    }
    const legend = $("#radarChartLegend");
    legend.innerHTML = models
      .map((m, mi) => `<button type="button" class="radar-legend-btn ${state.radarHighlightId === m.id ? "active" : ""}" data-hl="${esc(m.id)}"><span class="legend-dot" style="background:${COMPARE_COLORS[mi % 4]}"></span>${esc(m.name)}</button>`)
      .join("");
    legend.querySelectorAll(".radar-legend-btn").forEach((b) => {
      b.addEventListener("mouseenter", () => {
        if (isMobileViewport()) return;
        state.radarHighlightId = b.dataset.hl;
        renderRadarChart(models);
      });
      b.addEventListener("mouseleave", () => {
        if (isMobileViewport()) return;
        state.radarHighlightId = null;
        renderRadarChart(models);
      });
      b.addEventListener("click", () => {
        state.radarHighlightId = state.radarHighlightId === b.dataset.hl ? null : b.dataset.hl;
        renderRadarChart(models);
      });
    });
  }

  function renderQuadrantChart(models) {
    const w = 480, h = 330, padL = 62, padR = 24, padT = 22, padB = 50;
    const innerW = w - padL - padR, innerH = h - padT - padB;
    const norm = normalizeWeights(state.weights);
    const yAxisLabel = getActiveScoreLabel();
    const interactionVerb = isMobileViewport() ? "点击" : "悬停";
    if ($("#quadrantNote")) {
      $("#quadrantNote").textContent = t("compare.quadrantNote", { axis: yAxisLabel, verb: interactionVerb });
    }

    const allPts = state.models
      .map((m) => ({ ...m, score: computeWeightedScore(m, norm), ap: avgPrice(m) }))
      .filter((p) => isNum(p.score) && isNum(p.ap))
      .map((p) => ({ ...p, logP: Math.log10(Math.max(0.03, p.ap)) }));

    if (!allPts.length) {
      $("#quadrantChartContainer").innerHTML = `<div class="empty-state">正在同步价格与评分数据...</div>`;
      return;
    }

    const minLogP = Math.min(...allPts.map((p) => p.logP)) - 0.15;
    const maxLogP = Math.max(...allPts.map((p) => p.logP)) + 0.15;
    const minScore = Math.max(50, Math.floor((Math.min(...allPts.map((p) => p.score)) - 3) / 5) * 5);
    const maxScore = Math.min(100, Math.ceil((Math.max(...allPts.map((p) => p.score)) + 2) / 5) * 5);
    const sx = (lp) => padL + ((lp - minLogP) / (maxLogP - minLogP)) * innerW;
    const sy = (sc) => padT + innerH - ((sc - minScore) / (maxScore - minScore)) * innerH;
    const sel = new Map(models.map((m, i) => [m.id, COMPARE_COLORS[i % 4]]));

    const xTickCandidates = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20];
    const xTicks = xTickCandidates
      .filter((v) => Math.log10(v) >= minLogP && Math.log10(v) <= maxLogP)
      .map((v) => {
        const tx = sx(Math.log10(v));
        const lbl = v < 1 ? `$${v}` : `$${v}`;
        return `<line x1="${tx}" y1="${padT}" x2="${tx}" y2="${padT + innerH}" stroke="var(--border)" stroke-dasharray="3 3" opacity="0.65"/>
          <line x1="${tx}" y1="${padT + innerH}" x2="${tx}" y2="${padT + innerH + 4}" stroke="var(--border-strong)"/>
          <text x="${tx}" y="${padT + innerH + 16}" text-anchor="middle" fill="var(--text-muted)" font-size="10">${lbl}</text>`;
      })
      .join("");

    const yStep = (maxScore - minScore) > 30 ? 10 : 5;
    const yTickVals = [];
    for (let v = minScore; v <= maxScore; v += yStep) yTickVals.push(v);
    if (yTickVals[yTickVals.length - 1] !== maxScore) yTickVals.push(maxScore);
    const yTicks = yTickVals
      .map((v) => {
        const ty = sy(v);
        return `<line x1="${padL}" y1="${ty}" x2="${padL + innerW}" y2="${ty}" stroke="var(--border)" stroke-dasharray="3 3" opacity="0.65"/>
          <line x1="${padL - 4}" y1="${ty}" x2="${padL}" y2="${ty}" stroke="var(--border-strong)"/>
          <text x="${padL - 8}" y="${ty + 3.5}" text-anchor="end" fill="var(--text-muted)" font-size="10">${v}</text>`;
      })
      .join("");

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
      ${xTicks}${yTicks}
      <text x="${padL + innerW / 2}" y="${h - 8}" text-anchor="middle" fill="var(--text-muted)" font-size="11">← 更便宜 · 综合 API 单价（$/百万 Token，对数刻度） · 更贵 →</text>
      <text x="15" y="${padT + innerH / 2}" text-anchor="middle" transform="rotate(-90 15 ${padT + innerH / 2})" fill="var(--text-muted)" font-size="11">${esc(yAxisLabel)}</text>`;

    const formatPtTip = (p) => `${p.name} · ${yAxisLabel} ${p.score.toFixed(1)} · ${priceToCnyHint(p)} ($${p.input_price}/$${p.output_price}/M)`;

    const bgDots = allPts
      .filter((p) => !sel.has(p.id))
      .map((p) => {
        const cxP = sx(p.logP), cyP = sy(p.score);
        return `<circle class="q-dot" data-mid="${esc(p.id)}" cx="${cxP}" cy="${cyP}" r="4.8" fill="var(--text-muted)" opacity="0.38" stroke="transparent" stroke-width="10" style="cursor:pointer"><title>${esc(formatPtTip(p))}</title></circle>`;
      })
      .join("");

    const fgDots = fgPoints
      .map((p) => `<g>
        ${Math.abs(p.labelY - (p.y + 4)) > 6 ? `<line x1="${p.x}" y1="${p.y}" x2="${p.labelX}" y2="${p.labelY - 3}" stroke="${p.color}" stroke-width="1" opacity="0.5"/>` : ""}
        <circle class="q-dot" data-mid="${esc(p.id)}" cx="${p.x}" cy="${p.y}" r="6.5" fill="${p.color}" stroke="var(--surface)" stroke-width="2" style="cursor:pointer"><title>${esc(formatPtTip(p))}</title></circle>
        <text x="${p.labelX}" y="${p.labelY}" text-anchor="${p.anchor}" fill="var(--text)" font-size="11" font-weight="600" paint-order="stroke" stroke="var(--surface)" stroke-width="3">${esc(p.shortName)}</text>
      </g>`)
      .join("");

    const wrap = $("#quadrantChartContainer");
    wrap.innerHTML = `<svg viewBox="0 0 ${w} ${h}">${gold}${grid}${bgDots}${fgDots}</svg><div class="chart-tooltip hidden" id="quadrantTooltip"></div>`;

    const ptMap = new Map(allPts.map((p) => [p.id, p]));
    const tip = $("#quadrantTooltip");
    const showTipForDot = (dot) => {
      const p = ptMap.get(dot.dataset.mid);
      if (!p || !tip) return;
      const rect = wrap.getBoundingClientRect();
      const dotRect = dot.getBoundingClientRect();
      tip.innerHTML = `<div><strong>${esc(p.name)}</strong> (${esc(p.vendor)})</div><div>${esc(yAxisLabel)}：<strong>${p.score.toFixed(1)}</strong></div><div>${esc(priceToCnyHint(p))}</div><div class="muted-sm">原价 $${p.input_price} / $${p.output_price} /M</div>`;
      const halfPad = Math.min(110, rect.width * 0.34);
      tip.style.left = `${Math.max(halfPad, Math.min(rect.width - halfPad, dotRect.left - rect.left + dotRect.width / 2))}px`;
      tip.style.top = `${Math.max(66, dotRect.top - rect.top)}px`;
      tip.classList.remove("hidden");
    };
    wrap.querySelectorAll(".q-dot").forEach((dot) => {
      dot.addEventListener("mouseenter", () => {
        if (!isMobileViewport()) showTipForDot(dot);
      });
      dot.addEventListener("mouseleave", () => {
        if (!isMobileViewport() && tip) tip.classList.add("hidden");
      });
      dot.addEventListener("click", (e) => {
        e.stopPropagation();
        showTipForDot(dot);
      });
    });
    wrap.onclick = () => {
      if (tip) tip.classList.add("hidden");
    };
  }

  function renderCompareMatrix(models) {
    const norm = normalizeWeights(state.weights);
    const cols = models.length + 1;
    if ($("#comparePriceNote")) {
      $("#comparePriceNote").textContent = t("compare.priceNote");
    }
    const head = `<thead><tr><th>对比项目</th>${models.map((m, i) => `<th><span class="legend-dot" style="background:${COMPARE_COLORS[i % 4]};margin-right:6px;"></span>${esc(m.name)}</th>`).join("")}</tr></thead>`;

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
      if (ev?.source === "api_price") {
        return `<strong>${Number(val).toFixed(1)}</strong> <span class="badge badge-primary" style="margin-left:4px;">API 定价</span><div class="sub-text">${esc(ev.board || "公开 API 定价")}</div>`;
      }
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
      row("官方盲测覆盖项（不含价格）", models.map((m) => ({ raw: m.verified_count, html: `${m.verified_count}/9 项盲测 · ${9 - m.verified_count} 项补充` })), "max"),
      row(getActiveScoreLabel(), models.map((m) => { const s = computeWeightedScore(m, norm); return { raw: s, html: isNum(s) ? `<strong>${s.toFixed(1)}</strong>` : "—" }; }), "max"),
      row("LMArena 总榜 (去水分)", models.map((m) => ({ raw: m.arena_elo, html: isNum(m.arena_elo) ? `<strong>${m.arena_elo} Elo</strong> (#${m.arena_rank})<div class="sub-text">${m.arena_votes.toLocaleString()} 票</div>` : `<span class="ext-source-note">无总榜官方盲测</span>` })), "max"),
      row("上下文窗口", models.map((m) => ({ raw: m.context_k, html: formatContext(m.context_k) })), "max"),
      row("API 单价（每10万字估算）", models.map((m) => {
        const ap = avgPrice(m);
        const pParts = priceToCnyParts(m);
        const srcTag = m.openrouter_matched_id ? "OpenRouter 标准定价" : (m.price_source || "官方定价");
        return {
          raw: ap,
          html: pParts
            ? `<strong>入 ¥${pParts.inCny.toFixed(2)} / 出 ¥${pParts.outCny.toFixed(2)}</strong><div class="sub-text">$${m.input_price} / $${m.output_price} /M · ${esc(srcTag)}</div>`
            : `<span class="muted-sm">暂无公开标准价</span>`,
        };
      }), "min", "最省钱"),
      `<tr class="section-row"><td colspan="${cols}">6 大核心维度（价格维度独立标为 API 定价）</td></tr>`,
      ...state.dimensions.map((d) => row(d.name, models.map((m) => ({ raw: m.dimensions[d.key], html: fmtScoreWithSource(m.dimensions[d.key], (m.evidence || {})[`dim_${d.key}`]) })), "max")),
      `<tr class="section-row"><td colspan="${cols}">9 项能力评测 + 1 项 API 定价明细</td></tr>`,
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
    $("#srcCatSelect").innerHTML = state.categories.filter((c) => c !== "站内公告").map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  }

  function renderNewsTab() {
    const grid = $("#newsFeedGrid");
    const empty = $("#newsEmpty");

    if (state.loadStatus === "loading") {
      grid.innerHTML = "";
      $("#newsResultCount").textContent = "加载中...";
      renderStatePlaceholder(empty, "loading");
      return;
    }
    if (state.loadStatus === "error") {
      grid.innerHTML = "";
      $("#newsResultCount").textContent = "加载失败";
      renderStatePlaceholder(empty, "error", loadBootstrap);
      return;
    }

    const q = state.newsSearch.trim().toLowerCase();
    let list = state.news.filter(isAiLlmRelevantJs);
    if (state.newsCategory !== "全部") list = list.filter((n) => n.category === state.newsCategory);
    if (state.newsTag !== "全部") list = list.filter((n) => (n.tags || []).includes(state.newsTag));
    if (q) list = list.filter((n) => n.title.toLowerCase().includes(q) || (n.summary || "").toLowerCase().includes(q) || n.source_name.toLowerCase().includes(q));
    $("#newsResultCount").textContent = `共 ${list.length} 条`;

    if (!list.length) {
      grid.innerHTML = "";
      empty.classList.remove("hidden", "is-error");
      empty.textContent = "当前筛选条件下暂无动向。";
      return;
    }
    empty.classList.add("hidden");
    grid.innerHTML = list
      .map((n) => {
        const cleanSum = cleanSummaryJs(n.summary);
        const summaryHtml = cleanSum ? `<p class="news-card-summary">${esc(cleanSum)}</p>` : "";
        return `<a class="news-card" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">
          <div class="news-card-top">
            <span class="badge ${getCategoryBadgeClass(n.category)}">${esc(n.category)}</span>
            <span>${esc(n.source_name)} · ${formatRelativeTime(n.published_at)}</span>
          </div>
          <h3 class="news-card-title">${esc(n.title)}</h3>
          ${summaryHtml}
          <div class="news-card-foot">
            <div class="tag-list">${(n.tags || []).map((t) => `<span class="badge">${esc(t)}</span>`).join("")}</div>
            <span style="color:var(--primary);font-weight:600;">原文 ↗</span>
          </div>
        </a>`;
      })
      .join("");
  }

  function renderSourcesTab() {
    if (state.isStaticPublic) {
      if ($("#intervalCardTitle")) $("#intervalCardTitle").textContent = "云端 24 小时自动同步";
      if ($("#intervalCardDesc")) $("#intervalCardDesc").textContent = "公开版由 GitHub Actions 云端每 30 分钟自动抓取 8 大数据源并更新页面，遇到 429 限流会自动延时重试并保留上次成功数据。";
      $("#intervalOptions")?.classList.add("hidden");
      $("#addSourceCard")?.classList.add("hidden");
      $("#sourcesTopGrid")?.classList.add("single-col");
    } else {
      if ($("#intervalCardTitle")) $("#intervalCardTitle").textContent = "自动同步频率";
      if ($("#intervalCardDesc")) $("#intervalCardDesc").textContent = "服务保持运行时后台静默更新榜单、价格与资讯。";
      $("#intervalOptions")?.classList.remove("hidden");
      $("#addSourceCard")?.classList.remove("hidden");
      $("#sourcesTopGrid")?.classList.remove("single-col");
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
    const mobileSources = $("#sourcesMobileCards");
    if (mobileSources) {
      mobileSources.innerHTML = state.sources
        .map((s) => {
          const st = s.last_status === "ok" ? `<span class="badge badge-live">正常</span>` : s.last_status === "error" ? `<span class="badge badge-danger">异常</span>` : `<span class="badge">待同步</span>`;
          const toggleCol = state.isStaticPublic
            ? (s.enabled ? `<span class="badge badge-live">云端启用</span>` : `<span class="badge">已停用</span>`)
            : `<label class="switch"><input type="checkbox" ${s.enabled ? "checked" : ""} data-toggle-src-m="${esc(s.id)}" /><span class="switch-slider"></span></label>`;
          return `<article class="m-source-card">
            <div class="m-source-head">
              <span class="m-source-name">${esc(s.name)}</span>
              ${st}
            </div>
            <div class="m-source-msg">${esc(s.last_message)}</div>
            <div class="m-source-foot">
              <span>耗时：${s.last_duration_ms ? `${s.last_duration_ms} ms` : "—"}</span>
              ${toggleCol}
            </div>
          </article>`;
        })
        .join("");

      if (!state.isStaticPublic) {
        mobileSources.querySelectorAll("[data-toggle-src-m]").forEach((chk) => {
          chk.addEventListener("change", async () => {
            try {
              const resp = await fetch("./api/sources/toggle", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: chk.dataset.toggleSrcM, enabled: chk.checked }),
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
    }
    $("#logsList").innerHTML = state.logs.length
      ? state.logs.map((l) => `<div class="log-item"><div><span class="badge ${l.status === "ok" ? "badge-live" : "badge-danger"}">${l.status === "ok" ? "成功" : "异常"}</span> <strong style="margin-left:6px;">${esc(l.source_name)}</strong> <span class="muted-sm" style="margin-left:6px;">${esc(l.message)}</span></div><span class="muted-sm">${formatClockTime(l.created_at)} · ${l.duration_ms} ms</span></div>`).join("")
      : `<div class="muted-sm">暂无记录</div>`;
  }

  function updateNavFade() {
    const nav = $(".nav-tabs");
    if (!nav) return;
    const atEnd = nav.scrollWidth <= nav.clientWidth + 2 || nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 4;
    nav.classList.toggle("scrolled-end", atEnd);
  }

  function switchSubtab(subtab) {
    state.rankingSubtab = subtab === "flagship" || subtab === "domestic-bench" ? subtab : "all";
    $$("#rankingSubtabs [data-subtab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.subtab === state.rankingSubtab);
    });
    $("#subpanel-all")?.classList.toggle("active", state.rankingSubtab === "all");
    $("#subpanel-flagship")?.classList.toggle("active", state.rankingSubtab === "flagship");
    $("#subpanel-domestic-bench")?.classList.toggle("active", state.rankingSubtab === "domestic-bench");
    $("#flagshipInlineNotice")?.classList.toggle("hidden", state.rankingSubtab === "all");
    if (state.rankingSubtab === "flagship" || state.rankingSubtab === "domestic-bench") renderFlagshipTab();
  }

  function switchTab(tab, subtab = null) {
    if (tab === "flagship") {
      switchTab("ranking", "flagship");
      return;
    }
    if (tab === "domestic-bench" || tab === "bench") {
      switchTab("ranking", "domestic-bench");
      return;
    }
    if (tab === "all") {
      switchTab("ranking", "all");
      return;
    }
    state.activeTab = tab;
    $$(".nav-tab").forEach((b) => {
      const isAct = b.dataset.tab === tab;
      b.classList.toggle("active", isAct);
      if (isAct && isMobileViewport() && b.scrollIntoView) {
        b.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });
    $$(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${tab}`));
    if (tab === "ranking" && subtab) {
      switchSubtab(subtab);
    } else if (tab === "ranking" && (state.rankingSubtab === "flagship" || state.rankingSubtab === "domestic-bench")) {
      renderFlagshipTab();
    }
    renderCompareDock();
    if (tab === "compare") renderCompareTab();
    if (tab === "news") renderNewsTab();
    if (tab === "sources") renderSourcesTab();
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(updateNavFade, 220);
  }

  function applyRouteFromUrl() {
    const hash = (window.location.hash || "").replace(/^#\/?/, "").trim().toLowerCase();
    const params = new URLSearchParams(window.location.search || "");
    const route = hash || (params.get("tab") || "").trim().toLowerCase();
    if (route === "sources" || route === "guide" || route === "compare" || route === "news" || route === "flagship" || route === "domestic-bench" || route === "bench" || route === "all" || route === "ranking") {
      switchTab(route);
    }
  }

  function bindEvents() {
    const navEl = $(".nav-tabs");
    if (navEl) {
      navEl.addEventListener("scroll", updateNavFade, { passive: true });
      window.addEventListener("resize", updateNavFade, { passive: true });
      setTimeout(updateNavFade, 100);
    }
    $$(".nav-tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
    $$("#rankingSubtabs [data-subtab]").forEach((b) => b.addEventListener("click", () => switchSubtab(b.dataset.subtab)));
    $("#btnTogglePicker")?.addEventListener("click", () => {
      state.pickerOpen = !state.pickerOpen;
      renderPickerPanel();
    });
    $("#btnClosePicker")?.addEventListener("click", () => {
      state.pickerOpen = false;
      renderPickerPanel();
    });
    $$("#pickerUsePills [data-use]").forEach((b) => {
      b.addEventListener("click", () => {
        state.pickerUse = b.dataset.use;
        $$("#pickerUsePills [data-use]").forEach((x) => x.classList.toggle("active", x === b));
        renderPickerPanel();
      });
    });
    $$("#pickerBudgetPills [data-budget]").forEach((b) => {
      b.addEventListener("click", () => {
        state.pickerBudget = b.dataset.budget;
        $$("#pickerBudgetPills [data-budget]").forEach((x) => x.classList.toggle("active", x === b));
        renderPickerPanel();
      });
    });
    $$("#pickerRegionPills [data-region]").forEach((b) => {
      b.addEventListener("click", () => {
        state.pickerRegion = b.dataset.region;
        $$("#pickerRegionPills [data-region]").forEach((x) => x.classList.toggle("active", x === b));
        renderPickerPanel();
      });
    });
    $("#chkPickerIncludeInsuff")?.addEventListener("change", (e) => {
      state.pickerIncludeInsuff = Boolean(e.target.checked);
      renderPickerPanel();
    });
    $("#btnFooterSources")?.addEventListener("click", (e) => { e.preventDefault(); switchTab("sources"); });
    $("#btnBackFromSources")?.addEventListener("click", () => switchTab("ranking"));
    const openGuide = (e) => {
      if (e) e.preventDefault();
      switchTab("guide");
    };
    $("#btnFooterGuide")?.addEventListener("click", openGuide);
    $("#btnBannerOpenGuide")?.addEventListener("click", openGuide);
    $("#btnBackFromGuide")?.addEventListener("click", () => switchTab("ranking"));
    if (localStorage.getItem("radar-guide-banner-dismissed") === "1") {
      $("#guideNoticeBanner")?.classList.add("hidden");
    }
    $("#btnCloseGuideBanner")?.addEventListener("click", () => {
      $("#guideNoticeBanner")?.classList.add("hidden");
      localStorage.setItem("radar-guide-banner-dismissed", "1");
    });
    const openMethodology = () => {
      $("#methodologyBackdrop").classList.remove("hidden");
      $("#methodologyModal").classList.remove("hidden");
    };
    $("#btnFooterMethodology")?.addEventListener("click", openMethodology);
    $("#btnFlagshipRules")?.addEventListener("click", openMethodology);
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
    $("#chkOnlyQualified")?.addEventListener("change", (e) => {
      state.onlyQualified = Boolean(e.target.checked);
      renderRankingTable();
    });
    $("#modelSearchInput").addEventListener("input", (e) => { state.modelSearch = e.target.value; renderRankingTable(); });
    $("#modelSortSelect").addEventListener("change", (e) => { state.modelSort = e.target.value; renderRankingTable(); });
    $("#newsSearchInput").addEventListener("input", (e) => { state.newsSearch = e.target.value; renderNewsTab(); });
    $("#compareAddSelect").addEventListener("change", (e) => { if (e.target.value) toggleCompareId(e.target.value); e.target.value = ""; });
    $$("#quickCompareBar .pill").forEach((b) => {
      b.addEventListener("click", () => {
        const c = b.dataset.combo;
        if (c === "top3") state.compareIds = ["gpt-6-3-astra-max", "gemini-4-carbon", "claude-opus-5-6"];
        else if (c === "domestic3") state.compareIds = ["qwen4-max", "doubao-seed-2-2-turbo", "mimo-v2-6-pro"];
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
        if (state.isStaticPublic) return;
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

  if (window.matchMedia) {
    const mq = window.matchMedia("(max-width: 768px)");
    const onMqChange = () => {
      if (state.activeTab === "compare") renderCompareTab();
    };
    if (mq.addEventListener) mq.addEventListener("change", onMqChange);
  }

  window.RADAR_I18N?.applyDom();
  initTheme();
  bindEvents();
  window.addEventListener("hashchange", applyRouteFromUrl);
  applyRouteFromUrl();
  loadBootstrap();
})();
