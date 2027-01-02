/* AI Model Radar — Multi-language i18n Loader (zh-CN / en) */
(() => {
  const LOCALES = window.RADAR_LOCALES || {};

  function normalizeLocale(raw) {
    const s = String(raw || "").trim().toLowerCase();
    if (s === "en" || s.startsWith("en-")) return "en";
    if (s === "zh" || s.startsWith("zh-")) return "zh-CN";
    return null;
  }

  function detectInitialLocale() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      const fromUrl = normalizeLocale(params.get("lang"));
      if (fromUrl) return fromUrl;
    } catch {
      // ignore
    }
    try {
      const saved = normalizeLocale(localStorage.getItem("radar-lang"));
      if (saved) return saved;
    } catch {
      // ignore
    }
    const navLang = (navigator.language || navigator.userLanguage || "zh-CN").toLowerCase();
    return navLang.startsWith("zh") ? "zh-CN" : "en";
  }

  let currentLocale = detectInitialLocale();

  function getDict(loc) {
    return LOCALES[loc] || LOCALES["zh-CN"] || {};
  }

  function t(key, vars = {}) {
    const dict = getDict(currentLocale);
    const fallback = getDict("zh-CN");
    let text = dict[key] ?? fallback[key] ?? key;
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v ?? ""));
    }
    return text;
  }

  function applyDom() {
    document.documentElement.lang = currentLocale === "en" ? "en" : "zh-CN";
    document.title = t("app.title");
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", t("app.metaDesc"));

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (key) el.setAttribute("placeholder", t(key));
    });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const key = el.getAttribute("data-i18n-title");
      if (key) el.setAttribute("title", t(key));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const key = el.getAttribute("data-i18n-aria");
      if (key) el.setAttribute("aria-label", t(key));
    });
    document.querySelectorAll("[data-lang-opt]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lang-opt") === currentLocale);
    });
  }

  function setLocale(nextLocale, persist = true) {
    const norm = normalizeLocale(nextLocale) || "zh-CN";
    currentLocale = norm;
    if (persist) {
      try {
        localStorage.setItem("radar-lang", norm);
      } catch {
        // ignore
      }
    }
    applyDom();
  }

  window.RADAR_I18N = {
    get locale() {
      return currentLocale;
    },
    isEn() {
      return currentLocale === "en";
    },
    t,
    setLocale,
    applyDom,
    locales: LOCALES,
  };
})();
