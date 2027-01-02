# -*- coding: utf-8 -*-
"""多线程自动采集引擎 V4：LMArena 官方盲测优先 + 权威公开评测基准补充标注（全模型完整参与排名）"""

from __future__ import annotations

import html
import ipaddress
import math
import re
import socket
import threading
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from typing import Any
from urllib.parse import urlparse

import requests

from database import BLIND_FEATURE_KEYS, FEATURE_KEYS, RadarDB, utc_now_iso
from seed_data import INITIAL_MODELS, LMARENA_BOARDS_META

HTTP_HEADERS = {
    "User-Agent": "AIModelRadar/4.0 (+http://127.0.0.1:8765; local-aggregator)",
    "Accept": "application/json, application/xml, text/xml, application/rss+xml, */*;q=0.8",
}

AI_LLM_KEYWORDS = (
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
)

DEDICATED_AI_SOURCES = (
    "lmarena",
    "openrouter",
    "hugging face",
    "openai",
    "站内公告",
)

SUMMARY_BOILERPLATE_RE = re.compile(
    r"(?:点击查看原文|查看原文|阅读原文|查看详情|read\s+more|continue\s+reading)\s*[>»→…\.]*$",
    flags=re.I,
)


def is_ai_llm_relevant(title: str, summary: str = "", source_name: str = "", category: str = "") -> bool:
    """过滤与 AI 大模型无关的泛科技/运维资讯，保留专职 AI 源与站内公告。"""
    if category == "站内公告":
        return True
    src_low = (source_name or "").lower()
    if any(ds in src_low for ds in DEDICATED_AI_SOURCES):
        return True
    blob = f" {title} {summary} ".lower()
    return any(kw in blob for kw in AI_LLM_KEYWORDS)


def clean_summary_text(text: str) -> str:
    """清理 HTML 残留与“点击查看原文>”等无意义占位尾巴，无有效摘要时返回空字符串。"""
    cleaned = strip_html(text)
    cleaned = SUMMARY_BOILERPLATE_RE.sub("", cleaned).strip(" \t\r\n-—|·:：")
    if re.fullmatch(r"(?:点击查看原文|查看原文|阅读原文)\s*[>»→]*", cleaned, flags=re.I):
        return ""
    if re.fullmatch(r"来自 .+ 的最新资讯更新[。.]?", cleaned):
        return ""
    return cleaned


def fetch_with_429_retry(
    url: str,
    *,
    params: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
    timeout: tuple[float, float] = (6, 12),
    max_retries: int = 3,
    base_delay: float = 1.5,
) -> requests.Response:
    """带 HTTP 429（及 502/503/504 / 读超时）指数退避重试的请求封装。"""
    last_exc: Exception | None = None
    for attempt in range(max_retries + 1):
        try:
            resp = requests.get(url, params=params, headers=headers or HTTP_HEADERS, timeout=timeout)
            if resp.status_code == 429:
                if attempt < max_retries:
                    retry_after = resp.headers.get("Retry-After")
                    delay = base_delay * (2 ** attempt)
                    if retry_after:
                        try:
                            delay = max(1.0, min(15.0, float(retry_after)))
                        except ValueError:
                            pass
                    time.sleep(delay)
                    continue
                resp.raise_for_status()
            if resp.status_code in (502, 503, 504) and attempt < max_retries:
                time.sleep(base_delay * (attempt + 1))
                continue
            resp.raise_for_status()
            return resp
        except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as exc:
            last_exc = exc
            if attempt < max_retries:
                time.sleep(base_delay * (attempt + 1))
                continue
            raise
    if last_exc:
        raise last_exc
    raise RuntimeError(f"请求失败：{url}")

TAG_RULES: list[tuple[str, list[str]]] = [
    ("OpenAI", ["openai", "chatgpt", "gpt-5", "gpt-6", "o3", "o4", "astra", "sora"]),
    ("Google Gemini", ["gemini", "google ai", "deepmind", "gemma", "carbon", "argon", "neon", "hydrogen", "helium"]),
    ("Anthropic Claude", ["anthropic", "claude", "opus", "sonnet", "fable", "haiku"]),
    ("DeepSeek", ["deepseek", "深度求索"]),
    ("通义千问 Qwen", ["qwen", "通义", "千问", "阿里云"]),
    ("智谱 GLM", ["zhipu", "智谱", "glm-", "glm ", "chatglm", "z.ai"]),
    ("Kimi", ["kimi", "moonshot", "月之暗面"]),
    ("Xiaomi MiMo", ["mimo", "xiaomi", "小米"]),
    ("MiniMax", ["minimax"]),
    ("Meta", ["meta ai", "llama", "muse wonder", "muse spark"]),
    ("xAI Grok", ["xai", "grok"]),
    ("百度文心", ["ernie", "文心", "baidu", "百度"]),
    ("字节豆包", ["doubao", "dola seed", "seed-2.", "seed2.", "豆包", "bytedance", "字节跳动"]),
    ("腾讯混元", ["hunyuan", "hy4", "腾讯混元", "tencent"]),
    ("阶跃星辰", ["stepfun", "step-5", "step 5", "step-3", "阶跃星辰"]),
    ("Mistral", ["mistral", "mixtral"]),
    ("Microsoft AI", ["mai-code", "microsoft ai", "phi-"]),
]

CATEGORY_RULES: list[tuple[str, list[str]]] = [
    ("榜单与评测", ["arena", "lmarena", "leaderboard", "benchmark", "eval", "榜", "评测", "跑分", "elo"]),
    ("开源生态", ["open-source", "open source", "open-weight", "apache", "mit license", "hugging face", "开源", "权重", "github"]),
    ("API与价格", ["api", "pricing", "price", "token", "cost", "discount", "降价", "价格", "定价", "接口", "免费额度"]),
    ("Agent与工具", ["agent", "tool use", "mcp", "coding agent", "workflow", "智能体", "工具调用", "自主"]),
    ("新模型发布", ["release", "launch", "introduce", "announce", "new model", "发布", "上线", "推出", "新一代", "旗舰"]),
]

DISCOVER_IGNORE_PREFIXES = (
    "claude opus 4",
    "claude sonnet 4",
    "claude opus 5 (",
    "claude sonnet 5 (",
    "claude fable 5 (",
    "claude fable 5.0",
    "claude fable 5.1",
    "gemini 3",
    "gemini 2",
    "gpt-5",
    "gpt-4",
    "muse spark 1.1",
    "muse spark 1.2",
    "muse spark 1.3",
)

ORG_DISPLAY = {
    "openai": ("OpenAI", "海外"),
    "google": ("Google", "海外"),
    "anthropic": ("Anthropic", "海外"),
    "meta": ("Meta", "海外"),
    "xai": ("xAI", "海外"),
    "mistral": ("Mistral", "海外"),
    "deepseek": ("DeepSeek", "国内"),
    "alibaba": ("阿里巴巴", "国内"),
    "zai": ("智谱 AI", "国内"),
    "moonshot": ("月之暗面", "国内"),
    "xiaomi": ("小米", "国内"),
    "baidu": ("百度文心", "国内"),
    "bytedance": ("字节跳动", "国内"),
    "tencent": ("腾讯", "国内"),
    "minimax": ("MiniMax", "国内"),
    "stepfun": ("阶跃星辰", "国内"),
}

HIGH_TIER_MARKERS = ("(max)", "(xhigh)", "(high)")


def clamp(val: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, val))


OFFICIAL_REF_PRICE_OVERRIDES: dict[str, tuple[float, float]] = {
    "mistral-5-flash": (0.21, 0.60),
    "glm-5-3": (1.40, 4.40),
}
SEED_OFFICIAL_PRICES: dict[str, tuple[float, float]] = {
    m["id"]: OFFICIAL_REF_PRICE_OVERRIDES.get(m["id"], (float(m["input_price"]), float(m["output_price"])))
    for m in INITIAL_MODELS
    if m.get("input_price") is not None and m.get("output_price") is not None
}


def check_openrouter_price_drift(
    model_id: str,
    model_name: str,
    or_in: float,
    or_out: float,
    ref_prices: dict[str, tuple[float, float]] | None = None,
    *,
    locked: bool = False,
    threshold: float = 0.30,
) -> str | None:
    """检查 OpenRouter 实时报价与厂商官网未缓存标准价的偏差；超过 30% 时返回警告信息（仅记警告，不自动改价）。"""
    refs = ref_prices if ref_prices is not None else SEED_OFFICIAL_PRICES
    ref = refs.get(model_id)
    if not ref:
        return None
    ref_in, ref_out = ref
    in_diff = (abs(or_in - ref_in) / ref_in) if ref_in > 0 else 0.0
    out_diff = (abs(or_out - ref_out) / ref_out) if ref_out > 0 else 0.0
    max_diff = max(in_diff, out_diff)
    if max_diff <= threshold:
        return None
    status_note = "已锁定厂商官网价" if locked else "请核实是否改用官网价（未自动改价）"
    return (
        f"{model_name} ({model_id}): OpenRouter ${or_in:.4g}/${or_out:.4g} "
        f"与官网基准 ${ref_in:.4g}/${ref_out:.4g} 偏差 {max_diff * 100:.0f}% (>30%，{status_note})"
    )


def compute_cost_score(input_price: float, output_price: float) -> float:
    blended = max(0.0, input_price * 0.75 + output_price * 0.25)
    if blended <= 0.06:
        return 99.0
    score = 99.0 - 17.5 * math.log10(blended / 0.06)
    return round(clamp(score, 52.0, 99.0), 1)


def normalize_board_rows(rows: list[dict[str, Any]], *, is_agent: bool = False) -> dict[str, dict[str, Any]]:
    parsed: list[tuple[str, float, int, int, str, str, str]] = []
    for entry in rows:
        r = entry.get("row") if isinstance(entry, dict) and "row" in entry else entry
        if not isinstance(r, dict):
            continue
        mname = str(r.get("model_name") or "").strip()
        raw_val = r.get("score") if is_agent else r.get("rating")
        if not mname or not isinstance(raw_val, (int, float)):
            continue
        rank = int(r.get("rank") or 0)
        votes = int(r.get("session_count") if is_agent else (r.get("vote_count") or 0))
        pub_date = str(r.get("leaderboard_publish_date") or "")
        org = str(r.get("organization") or "").strip().lower()
        lic = str(r.get("license") or "Proprietary").strip()
        parsed.append((mname, float(raw_val), rank, votes, pub_date, org, lic))

    if not parsed:
        return {}

    vals = [p[1] for p in parsed]
    min_v = min(vals)
    max_v = max(vals)
    span = max(1e-6, max_v - min_v)

    out: dict[str, dict[str, Any]] = {}
    for mname, raw_val, rank, votes, pub_date, org, lic in parsed:
        key = mname.lower()
        if key in out:
            continue
        clamped_rank = min(max(rank or 100, 1), 100)
        rank_score = 99.5 - 31.5 * (((clamped_rank - 1) / 99.0) ** 0.75)
        val_score = 68.0 + 31.5 * ((raw_val - min_v) / span)
        norm_score = round(clamp(0.55 * rank_score + 0.45 * val_score, 58.0, 99.5), 1)
        out[key] = {
            "model_name": mname,
            "raw_val": round(raw_val, 3) if is_agent else int(round(raw_val)),
            "score_100": norm_score,
            "rank": rank,
            "votes": votes,
            "publish_date": pub_date,
            "org": org,
            "license": lic,
            "is_agent": is_agent,
        }
    return out


def _find_best_tier_entry(board_map: dict[str, dict[str, Any]], arena_names: list[str]) -> dict[str, Any] | None:
    hits: list[dict[str, Any]] = []
    for candidate in arena_names:
        hit = board_map.get(candidate.strip().lower())
        if hit:
            hits.append(hit)
    if not hits:
        return None
    hits.sort(key=lambda x: x["raw_val"], reverse=True)
    return hits[0]


def _is_high_tier_name(model_name: str) -> bool:
    low = (model_name or "").lower()
    return any(m in low for m in HIGH_TIER_MARKERS)


def _fmt_ev_live(board_label: str, entry: dict[str, Any], hf_config: str) -> dict[str, Any]:
    if entry.get("is_agent"):
        detail = f"#{entry['rank']} · IPS {entry['raw_val']:.3f} · {entry['votes']:,} 场"
    else:
        detail = f"#{entry['rank']} · {entry['raw_val']} Elo · {entry['votes']:,} 票"
    return {
        "source": "live",
        "board": board_label,
        "config": hf_config,
        "rank": entry["rank"],
        "raw": entry["raw_val"],
        "votes": entry["votes"],
        "matched_variant": entry["model_name"],
        "detail": detail,
    }


def _fmt_ev_external(test_name: str, raw_result: str) -> dict[str, Any]:
    return {
        "source": "external_bench",
        "board": test_name,
        "detail": raw_result,
    }


def synthesize_model_scores(
    model: dict[str, Any],
    boards: dict[str, dict[str, dict[str, Any]]],
    arena_names: list[str],
) -> dict[str, Any] | None:
    """LMArena 官方盲测优先；无官方盲测项采用权威公开评测集正常计分排名，并明确标注具体测试源名称。"""
    def pick(board_id: str) -> dict[str, Any] | None:
        return _find_best_tier_entry(boards.get(board_id, {}), arena_names)

    overall = pick("text_style_control:overall")
    coding = pick("text_style_control:coding")
    math_b = pick("text_style_control:math")
    hard = pick("text_style_control:hard_prompts")
    chinese = pick("text_style_control:chinese")
    creative = pick("text_style_control:creative_writing")
    instruct = pick("text_style_control:instruction_following")
    longer = pick("text_style_control:longer_query")
    non_en = pick("text_style_control:non_english")
    webdev = pick("webdev:overall")
    vision = pick("vision_style_control:overall")
    document = pick("document_style_control:overall")
    agent = pick("agent:overall")
    search_b = pick("search_style_control:overall")

    ext_map: dict[str, dict[str, Any]] = model.get("external_benchmarks") or {}
    if not any([overall, coding, math_b, hard, webdev, agent, vision, document, ext_map]):
        return None

    primary = overall or webdev or agent or coding or math_b
    fallback_percentile = primary["score_100"] if primary else 78.0
    fallback_board_desc = (
        f"基于 {primary['model_name']} (#{primary['rank']}) 同分位折算"
        if primary
        else "基于公开技术报告基准折算"
    )

    supports_vision = bool(model.get("supports_vision", True))
    features: dict[str, float] = {}
    evidence: dict[str, Any] = {}

    def apply_fallback(feat_key: str) -> None:
        if feat_key in ext_map:
            ext = ext_map[feat_key]
            features[feat_key] = round(float(ext["score"]), 1)
            evidence[feat_key] = _fmt_ev_external(ext["test_name"], ext["raw_result"])
        else:
            features[feat_key] = round(clamp(fallback_percentile - 1.5, 60.0, 95.0), 1)
            evidence[feat_key] = _fmt_ev_external("LMArena 主榜同分位折算", fallback_board_desc)

    # 1. 代码编写与调试
    if coding:
        features["code_debug"] = coding["score_100"]
        evidence["code_debug"] = _fmt_ev_live("LMArena 代码榜", coding, "text_style_control")
    else:
        apply_fallback("code_debug")

    # 2. 前端网页与UI
    if webdev:
        features["frontend_ui"] = webdev["score_100"]
        evidence["frontend_ui"] = _fmt_ev_live("LMArena WebDev榜", webdev, "webdev")
    else:
        apply_fallback("frontend_ui")

    # 3. 数学推导与理科
    if math_b:
        features["math_science"] = math_b["score_100"]
        evidence["math_science"] = _fmt_ev_live("LMArena 数学榜", math_b, "text_style_control")
    else:
        apply_fallback("math_science")

    # 4. 长问题与长上下文
    if longer:
        features["long_context"] = longer["score_100"]
        evidence["long_context"] = _fmt_ev_live("LMArena 长问题榜", longer, "text_style_control")
    else:
        apply_fallback("long_context")

    # 5. 图片图表与PDF
    if not supports_vision:
        features["vision_pdf"] = 50.0
        evidence["vision_pdf"] = {
            "source": "unsupported",
            "board": "OpenRouter 模态核验",
            "detail": "不支持图像输入（按基线50分计）",
        }
    elif vision and document:
        features["vision_pdf"] = round((vision["score_100"] + document["score_100"]) / 2, 1)
        evidence["vision_pdf"] = {
            "source": "live",
            "board": "LMArena 视觉+文档榜",
            "config": "vision_style_control",
            "matched_variant": vision["model_name"],
            "detail": f"视觉 #{vision['rank']} ({vision['raw_val']}) · 文档 #{document['rank']} ({document['raw_val']})",
        }
    elif vision:
        features["vision_pdf"] = vision["score_100"]
        evidence["vision_pdf"] = _fmt_ev_live("LMArena 视觉榜", vision, "vision_style_control")
    elif document:
        features["vision_pdf"] = document["score_100"]
        evidence["vision_pdf"] = _fmt_ev_live("LMArena 文档榜", document, "document_style_control")
    elif "vision_pdf" in ext_map:
        apply_fallback("vision_pdf")
    else:
        apply_fallback("vision_pdf")

    # 6. 自主 Agent 与工具
    if agent:
        features["agent_tools"] = agent["score_100"]
        evidence["agent_tools"] = _fmt_ev_live("LMArena Agent榜", agent, "agent")
    else:
        apply_fallback("agent_tools")

    # 7. 中文写作与润色
    if chinese and creative:
        features["zh_writing"] = round(0.6 * chinese["score_100"] + 0.4 * creative["score_100"], 1)
        evidence["zh_writing"] = {
            "source": "live",
            "board": "LMArena 中文+写作榜",
            "config": "text_style_control",
            "matched_variant": chinese["model_name"],
            "detail": f"中文 #{chinese['rank']} ({chinese['raw_val']}) · 写作 #{creative['rank']} ({creative['raw_val']})",
        }
    elif chinese:
        features["zh_writing"] = chinese["score_100"]
        evidence["zh_writing"] = _fmt_ev_live("LMArena 中文榜", chinese, "text_style_control")
    elif creative:
        features["zh_writing"] = creative["score_100"]
        evidence["zh_writing"] = _fmt_ev_live("LMArena 创意写作榜", creative, "text_style_control")
    else:
        apply_fallback("zh_writing")

    # 8. 多语言非英语
    if non_en:
        features["translation"] = non_en["score_100"]
        evidence["translation"] = _fmt_ev_live("LMArena 多语言榜", non_en, "text_style_control")
    else:
        apply_fallback("translation")

    # 9. 指令遵循
    if instruct:
        features["json_instruct"] = instruct["score_100"]
        evidence["json_instruct"] = _fmt_ev_live("LMArena 指令遵循榜", instruct, "text_style_control")
    else:
        apply_fallback("json_instruct")

    # 10. API 成本友好度（独立标记为 api_price，不计入官方盲测覆盖项数，分值算法不变）
    in_p = model.get("input_price")
    out_p = model.get("output_price")
    if not model.get("lock_official_price") and model.get("openrouter_matched_id") and in_p is not None and out_p is not None:
        features["speed_cost"] = compute_cost_score(float(in_p), float(out_p))
        evidence["speed_cost"] = {
            "source": "api_price",
            "board": "OpenRouter 标准定价",
            "matched_variant": model["openrouter_matched_id"],
            "detail": f"输入 ${float(in_p):.2f}/M · 输出 ${float(out_p):.2f}/M",
        }
    elif in_p is not None and out_p is not None:
        features["speed_cost"] = compute_cost_score(float(in_p), float(out_p))
        psrc = model.get("price_source") or "厂商官网价"
        evidence["speed_cost"] = {
            "source": "api_price",
            "board": psrc,
            "detail": f"输入 ${float(in_p):.2f}/M · 输出 ${float(out_p):.2f}/M",
        }
    else:
        features["speed_cost"] = 72.0
        evidence["speed_cost"] = _fmt_ev_external("默认基线（价格未公开）", "价格未公开，其他榜单按默认值 72.0 分计，不参与高性价比榜排名")

    # 合成 6 大核心维度（全数非空，且精确传递盲测 vs 补充测试标签）
    dimensions: dict[str, float] = {}

    # 1) 数理与深度推理
    if math_b and hard:
        dimensions["reasoning"] = round((math_b["score_100"] + hard["score_100"]) / 2, 1)
        evidence["dim_reasoning"] = {
            "source": "live",
            "board": "LMArena 数学+高难提示榜",
            "matched_variant": hard["model_name"],
            "detail": f"数学 #{math_b['rank']} · 高难 #{hard['rank']}",
        }
    elif hard and evidence["math_science"]["source"] == "external_bench":
        dimensions["reasoning"] = round(0.5 * hard["score_100"] + 0.5 * features["math_science"], 1)
        evidence["dim_reasoning"] = _fmt_ev_external(
            f"LMArena 高难榜 #{hard['rank']} + {evidence['math_science']['board']}",
            evidence["math_science"]["detail"],
        )
    elif math_b:
        dimensions["reasoning"] = math_b["score_100"]
        evidence["dim_reasoning"] = evidence["math_science"]
    else:
        dimensions["reasoning"] = features["math_science"]
        evidence["dim_reasoning"] = evidence["math_science"]

    # 2) 编程与前端工程
    if webdev and coding:
        if _is_high_tier_name(webdev["model_name"]) and not _is_high_tier_name(coding["model_name"]):
            dimensions["coding"] = round(0.75 * webdev["score_100"] + 0.25 * coding["score_100"], 1)
        else:
            dimensions["coding"] = round(0.55 * webdev["score_100"] + 0.45 * coding["score_100"], 1)
        evidence["dim_coding"] = {
            "source": "live",
            "board": "LMArena WebDev+代码榜",
            "matched_variant": webdev["model_name"],
            "detail": f"WebDev #{webdev['rank']} ({webdev['raw_val']}) · 代码 #{coding['rank']} ({coding['raw_val']})",
        }
    else:
        dimensions["coding"] = round(0.55 * features["frontend_ui"] + 0.45 * features["code_debug"], 1)
        if webdev:
            evidence["dim_coding"] = _fmt_ev_external(
                f"LMArena WebDev #{webdev['rank']} + {evidence['code_debug']['board']}",
                evidence["code_debug"]["detail"],
            )
        elif coding:
            evidence["dim_coding"] = _fmt_ev_external(
                f"LMArena 代码 #{coding['rank']} + {evidence['frontend_ui']['board']}",
                evidence["frontend_ui"]["detail"],
            )
        else:
            evidence["dim_coding"] = evidence["code_debug"]

    # 3) Agent 与工具执行
    dimensions["agent"] = round(0.70 * features["agent_tools"] + 0.30 * features["json_instruct"], 1)
    if agent and instruct:
        evidence["dim_agent"] = {
            "source": "live",
            "board": "LMArena Agent+指令遵循榜",
            "matched_variant": agent["model_name"],
            "detail": f"Agent #{agent['rank']} (IPS {agent['raw_val']:.3f}) · 指令 #{instruct['rank']}",
        }
    elif agent:
        evidence["dim_agent"] = evidence["agent_tools"]
    else:
        evidence["dim_agent"] = evidence["agent_tools"]

    # 4) 视觉与文档理解
    dimensions["multimodal"] = features["vision_pdf"]
    evidence["dim_multimodal"] = evidence["vision_pdf"]

    # 5) 中文与创意写作
    dimensions["language"] = round(0.65 * features["zh_writing"] + 0.35 * features["json_instruct"], 1)
    if (chinese or creative) and instruct:
        evidence["dim_language"] = evidence["zh_writing"]
    elif chinese or creative:
        evidence["dim_language"] = evidence["zh_writing"]
    else:
        evidence["dim_language"] = evidence["zh_writing"]

    # 6) 价格与性价比
    dimensions["efficiency"] = features["speed_cost"]
    evidence["dim_efficiency"] = evidence["speed_cost"]

    # 汇总该模型使用到的所有非 LMArena 补充测试集名称（仅统计 9 项能力评测，供首页一眼看清）
    ext_sources: list[str] = []
    for k in BLIND_FEATURE_KEYS:
        ev_k = evidence.get(k) or {}
        if ev_k.get("source") in ("external_bench", "unsupported"):
            bname = ev_k.get("board") or ""
            short_b = bname.split(" ")[0] if " " in bname and not bname.startswith(("百度", "BytePlus", "OpenRouter")) else bname[:16]
            if short_b and short_b not in ext_sources:
                ext_sources.append(short_b)
    evidence["_ext_sources"] = ext_sources

    highlights: list[str] = []
    if agent and agent["rank"] <= 20:
        highlights.append(f"Agent #{agent['rank']}")
    if webdev and webdev["rank"] <= 20:
        highlights.append(f"WebDev #{webdev['rank']}")
    if vision and vision["rank"] <= 15:
        highlights.append(f"视觉 #{vision['rank']}")
    if search_b and search_b["rank"] <= 15:
        highlights.append(f"搜索 #{search_b['rank']}")
    if chinese and chinese["rank"] <= 10:
        highlights.append(f"中文 #{chinese['rank']}")
    evidence["_highlights"] = highlights[:3]

    if overall:
        evidence["_verify_config"] = "text_style_control"
        evidence["_verify_model"] = overall["model_name"]
    elif webdev:
        evidence["_verify_config"] = "webdev"
        evidence["_verify_model"] = webdev["model_name"]
    elif agent:
        evidence["_verify_config"] = "agent"
        evidence["_verify_model"] = agent["model_name"]
    elif primary:
        evidence["_verify_config"] = "text_style_control"
        evidence["_verify_model"] = primary["model_name"]

    verified_count = sum(1 for k in BLIND_FEATURE_KEYS if evidence.get(k, {}).get("source") == "live")
    return {
        "arena_elo": int(overall["raw_val"]) if overall else None,
        "arena_votes": int(overall["votes"]) if overall else (int(primary["votes"]) if primary else 0),
        "arena_rank": int(overall["rank"]) if overall else None,
        "arena_publish_date": primary["publish_date"] if primary else "",
        "arena_matched_name": overall["model_name"] if overall else (primary["model_name"] if primary else ""),
        "dimensions": dimensions,
        "features": features,
        "evidence": evidence,
        "verified_count": verified_count,
    }


def strip_html(text: str) -> str:
    if not text:
        return ""
    unescaped = html.unescape(text)
    cleaned = re.sub(r"<script[^>]*>.*?</script>", " ", unescaped, flags=re.S | re.I)
    cleaned = re.sub(r"<style[^>]*>.*?</style>", " ", cleaned, flags=re.S | re.I)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def normalize_datetime(raw: str | None) -> str:
    if not raw:
        return utc_now_iso()
    value = raw.strip()
    try:
        dt = parsedate_to_datetime(value)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat(timespec="seconds")
    except (TypeError, ValueError):
        pass
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat(timespec="seconds")
    except ValueError:
        return utc_now_iso()


def classify_and_tag(title: str, summary: str = "", category_hint: str = "行业动态") -> tuple[str, list[str]]:
    blob = f"{title} {summary}".lower()
    tags = [tag_name for tag_name, keywords in TAG_RULES if any(k in blob for k in keywords)]
    category = category_hint or "行业动态"
    for cat_name, keywords in CATEGORY_RULES:
        if any(k in blob for k in keywords):
            category = cat_name
            break
    return category, tags[:4]


def validate_external_url(url: str) -> tuple[bool, str]:
    try:
        parsed = urlparse((url or "").strip())
    except ValueError:
        return False, "URL 格式不正确"
    if parsed.scheme not in ("http", "https"):
        return False, "仅支持 http:// 或 https:// 开头的订阅地址"
    host = (parsed.hostname or "").strip().lower()
    if not host:
        return False, "缺少有效的主机域名"
    if host in ("localhost", "localhost.localdomain") or host.endswith(".local"):
        return False, "出于安全考虑，不允许添加本地回环或局域网地址"
    try:
        ip_obj = ipaddress.ip_address(host)
        if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved:
            return False, "不允许添加内网私有 IP 或回环地址"
        return True, ""
    except ValueError:
        pass
    try:
        for info in socket.getaddrinfo(host, None):
            ip_obj = ipaddress.ip_address(info[4][0])
            if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved:
                return False, "目标域名解析至内网或保留地址，已拒绝"
    except OSError:
        pass
    return True, ""


def _local_tag(tag: str) -> str:
    return tag.split("}", 1)[-1].lower() if "}" in tag else tag.lower()


def parse_rss_bytes(content: bytes, source_name: str, category_hint: str = "行业动态", limit: int = 16) -> list[dict[str, Any]]:
    root = ET.fromstring(content)
    items: list[dict[str, Any]] = []
    root_name = _local_tag(root.tag)
    elements = [el for el in root.iter() if _local_tag(el.tag) in ("item", "entry")]
    if root_name not in ("rss", "feed", "rdf") and not elements:
        return []
    for el in elements[:limit]:
        title = ""
        link = ""
        summary = ""
        pub_raw = ""
        for child in el:
            cname = _local_tag(child.tag)
            if cname == "title" and not title:
                title = strip_html("".join(child.itertext()))
            elif cname == "link" and not link:
                href = child.attrib.get("href")
                link = href.strip() if href else (child.text or "").strip()
            elif cname in ("description", "summary", "content", "encoded") and not summary:
                summary = strip_html("".join(child.itertext()))
            elif cname in ("pubdate", "published", "updated", "date") and not pub_raw:
                pub_raw = (child.text or "").strip()
        if not title:
            continue
        summary = clean_summary_text(summary)
        if len(summary) > 220:
            summary = summary[:217].rstrip() + "..."
        if not is_ai_llm_relevant(title, summary, source_name, category_hint):
            continue
        category, tags = classify_and_tag(title, summary, category_hint)
        items.append(
            {
                "title": title,
                "summary": summary,
                "url": link or "#",
                "source_name": source_name,
                "category": category,
                "tags": tags,
                "published_at": normalize_datetime(pub_raw),
            }
        )
    return items


class AutoCollector:
    def __init__(self, db: RadarDB) -> None:
        self.db = db
        self._lock = threading.Lock()
        self._is_collecting = False
        self._last_sync_at = ""
        self._next_sync_at = ""
        self._last_summary = "等待首次自动采集"
        self._stop_event = threading.Event()
        self._scheduler_thread: threading.Thread | None = None

    def get_sync_state(self) -> dict[str, Any]:
        with self._lock:
            return {
                "is_collecting": self._is_collecting,
                "last_sync_at": self._last_sync_at,
                "next_sync_at": self._next_sync_at,
                "last_summary": self._last_summary,
            }

    def start_scheduler(self) -> None:
        if self._scheduler_thread and self._scheduler_thread.is_alive():
            return
        self._stop_event.clear()
        self._scheduler_thread = threading.Thread(target=self._scheduler_loop, daemon=True, name="radar-scheduler")
        self._scheduler_thread.start()

    def stop_scheduler(self) -> None:
        self._stop_event.set()

    def _scheduler_loop(self) -> None:
        time.sleep(0.3)
        while not self._stop_event.is_set():
            self.run_collection_sync()
            interval_min = self.db.get_settings()["auto_interval_minutes"]
            next_dt = datetime.now(timezone.utc) + timedelta(minutes=interval_min)
            with self._lock:
                self._next_sync_at = next_dt.isoformat(timespec="seconds")
            total_seconds = interval_min * 60
            waited = 0
            while waited < total_seconds and not self._stop_event.is_set():
                time.sleep(min(2, total_seconds - waited))
                waited += 2
                cur_interval = self.db.get_settings()["auto_interval_minutes"]
                if cur_interval != interval_min:
                    interval_min = cur_interval
                    total_seconds = interval_min * 60
                    with self._lock:
                        self._next_sync_at = (
                            datetime.now(timezone.utc) + timedelta(seconds=max(5, total_seconds - waited))
                        ).isoformat(timespec="seconds")

    def trigger_async(self) -> bool:
        with self._lock:
            if self._is_collecting:
                return False
        threading.Thread(target=self.run_collection_sync, daemon=True, name="radar-manual-collect").start()
        return True

    def run_single_source(self, source: dict[str, Any]) -> dict[str, Any]:
        t0 = time.perf_counter()
        sid = source["id"]
        sname = source["name"]
        stype = source["source_type"]
        url = source["url"]
        hint = source.get("category_hint") or "行业动态"
        try:
            if stype == "rss":
                news = self.fetch_rss_source(url, sname, hint)
                metrics_updated = 0
            elif stype == "hn_algolia":
                news = self.fetch_hn_algolia(url, sname)
                metrics_updated = 0
            elif stype == "openrouter":
                news, metrics_updated = self.fetch_openrouter_models(url, sname)
            elif stype == "hf_trending":
                news = self.fetch_hf_trending(url, sname)
                metrics_updated = 0
            elif stype == "lmarena_hf":
                news, metrics_updated = self.fetch_lmarena_hf(source_name=sname)
            else:
                raise ValueError(f"暂不支持的数据源类型: {stype}")

            inserted = self.db.insert_news_items(news)
            ms = int((time.perf_counter() - t0) * 1000)
            parts = [f"抓取 {len(news)} 条，新增 {inserted} 条"]
            if metrics_updated > 0:
                parts.append(f"同步 {metrics_updated} 款模型数据")
            if stype == "openrouter" and getattr(self, "_last_price_warnings", None):
                parts.append(f"价格偏差>30%警告 {len(self._last_price_warnings)} 款（仅记警告未自动改价）")
            msg = "；".join(parts)
            self.db.update_source_status(sid, sname, status="ok", message=msg, duration_ms=ms, new_items=inserted, metrics_updated=metrics_updated)
            return {"id": sid, "status": "ok", "new_items": inserted, "metrics_updated": metrics_updated, "duration_ms": ms}
        except Exception as exc:
            ms = int((time.perf_counter() - t0) * 1000)
            short_err = str(exc).strip().splitlines()[0][:140] or exc.__class__.__name__
            if "429" in short_err:
                err_msg = f"触发 429 限流，延时重试后仍失败（已保留上次成功数据）：{short_err}"
            else:
                err_msg = f"暂不可达或解析失败（已保留上次成功数据）：{short_err}"
            self.db.update_source_status(sid, sname, status="error", message=err_msg, duration_ms=ms)
            return {"id": sid, "status": "error", "new_items": 0, "metrics_updated": 0, "duration_ms": ms}

    def run_collection_sync(self) -> dict[str, Any]:
        with self._lock:
            if self._is_collecting:
                return {"skipped": True}
            self._is_collecting = True

        total_new = 0
        total_metrics = 0
        ok_count = 0
        err_count = 0
        try:
            sources = [s for s in self.db.get_sources() if s["enabled"]]
            openrouter_srcs = [s for s in sources if s["source_type"] == "openrouter"]
            lmarena_srcs = [s for s in sources if s["source_type"] == "lmarena_hf"]
            other_srcs = [s for s in sources if s["source_type"] not in ("openrouter", "lmarena_hf")]

            with ThreadPoolExecutor(max_workers=6) as pool:
                or_futs = [pool.submit(self.run_single_source, s) for s in openrouter_srcs]
                other_futs = [pool.submit(self.run_single_source, s) for s in other_srcs]
                for fut in as_completed(or_futs):
                    res = fut.result()
                    total_new += res["new_items"]
                    total_metrics += res["metrics_updated"]
                    ok_count += 1 if res["status"] == "ok" else 0
                    err_count += 0 if res["status"] == "ok" else 1

                lm_futs = [pool.submit(self.run_single_source, s) for s in lmarena_srcs]
                for fut in as_completed(other_futs + lm_futs):
                    res = fut.result()
                    total_new += res["new_items"]
                    total_metrics += res["metrics_updated"]
                    ok_count += 1 if res["status"] == "ok" else 0
                    err_count += 0 if res["status"] == "ok" else 1
        finally:
            now_iso = utc_now_iso()
            interval_min = self.db.get_settings()["auto_interval_minutes"]
            next_iso = (datetime.now(timezone.utc) + timedelta(minutes=interval_min)).isoformat(timespec="seconds")
            summary = f"成功 {ok_count} 源 / 异常 {err_count} 源，新增动向 {total_new} 条"
            if total_metrics > 0:
                summary += f"，同步模型指标 {total_metrics} 项"
            with self._lock:
                self._is_collecting = False
                self._last_sync_at = now_iso
                self._next_sync_at = next_iso
                self._last_summary = summary

        return {"ok_count": ok_count, "err_count": err_count, "new_items": total_new, "metrics_updated": total_metrics}

    def fetch_rss_source(self, url: str, source_name: str, category_hint: str) -> list[dict[str, Any]]:
        resp = fetch_with_429_retry(url, headers=HTTP_HEADERS, timeout=(6, 12), max_retries=3, base_delay=1.5)
        head_sample = resp.content[:300].lstrip().lower()
        if head_sample.startswith(b"<!doctype html") or head_sample.startswith(b"<html"):
            raise ValueError("目标站点当前返回了 HTML 网页而非 RSS XML（可能已关闭订阅或更换地址）")
        return parse_rss_bytes(resp.content, source_name, category_hint=category_hint, limit=25)

    def fetch_hn_algolia(self, url: str, source_name: str) -> list[dict[str, Any]]:
        resp = fetch_with_429_retry(url, headers=HTTP_HEADERS, timeout=(5, 10), max_retries=3, base_delay=1.5)
        data = resp.json()
        items: list[dict[str, Any]] = []
        for hit in data.get("hits", [])[:20]:
            title = (hit.get("title") or "").strip()
            if not title or not is_ai_llm_relevant(title, "", source_name):
                continue
            story_url = hit.get("url") or f"https://news.ycombinator.com/item?id={hit.get('objectID', '')}"
            summary = f"Hacker News 社区热议（{hit.get('points') or 0} 赞 / {hit.get('num_comments') or 0} 条讨论）。"
            category, tags = classify_and_tag(title, summary, "行业动态")
            items.append(
                {
                    "title": title,
                    "summary": summary,
                    "url": story_url,
                    "source_name": source_name,
                    "category": category,
                    "tags": tags,
                    "published_at": normalize_datetime(hit.get("created_at")),
                }
            )
            if len(items) >= 14:
                break
        return items

    def fetch_openrouter_models(self, url: str, source_name: str) -> tuple[list[dict[str, Any]], int]:
        resp = fetch_with_429_retry(url, headers=HTTP_HEADERS, timeout=(5, 12), max_retries=3, base_delay=1.5)
        remote_models = resp.json().get("data") or []
        if not isinstance(remote_models, list):
            return [], 0

        standard_map: dict[str, dict[str, Any]] = {}
        for rm in remote_models:
            rid = (rm.get("id") or "").strip().lower()
            if not rid or ":" in rid or rid.startswith("~"):
                continue
            standard_map[rid] = rm

        local_models = self.db.get_all_models()
        metrics_updated = 0
        drift_warnings: list[str] = []
        for lm in local_models:
            matched_rm = None
            matched_id = ""
            for cand in lm.get("openrouter_ids", []):
                c_low = cand.strip().lower()
                if c_low in standard_map:
                    matched_rm = standard_map[c_low]
                    matched_id = matched_rm.get("id") or cand
                    break
            if not matched_rm:
                continue

            pricing = matched_rm.get("pricing") or {}
            try:
                in_p = float(pricing.get("prompt", 0)) * 1_000_000
                out_p = float(pricing.get("completion", 0)) * 1_000_000
            except (TypeError, ValueError):
                continue
            if in_p <= 0 and out_p <= 0:
                continue

            is_locked = bool(lm.get("lock_official_price"))
            warn = check_openrouter_price_drift(
                lm["id"],
                lm["name"],
                in_p,
                out_p,
                locked=is_locked,
            )
            if warn:
                drift_warnings.append(warn)
                if not is_locked:
                    print(f"::warning::[价格偏差>30%检查] {warn}", flush=True)

            if is_locked:
                continue

            ctx = matched_rm.get("context_length") or 0
            ctx_k = int(round(ctx / 1000)) if isinstance(ctx, (int, float)) and ctx >= 4000 else None
            arch = matched_rm.get("architecture") or {}
            in_mods = arch.get("input_modalities")
            supports_vision = ("image" in in_mods) if isinstance(in_mods, list) else None
            cost_score = compute_cost_score(in_p, out_p)

            ok = self.db.update_model_pricing(
                lm["id"],
                input_price=in_p,
                output_price=out_p,
                context_k=ctx_k,
                matched_id=matched_id,
                cost_score=cost_score,
                supports_vision=supports_vision,
            )
            if ok:
                metrics_updated += 1
        self._last_price_warnings = [w for w in drift_warnings if "未自动改价" in w]

        sorted_remote = sorted(standard_map.values(), key=lambda x: x.get("created") or 0, reverse=True)
        focus_prefixes = ("openai/", "google/", "anthropic/", "deepseek/", "qwen/", "z-ai/", "moonshotai/", "xiaomi/", "minimax/", "meta/", "x-ai/")
        items: list[dict[str, Any]] = []
        for rm in sorted_remote:
            rid = (rm.get("id") or "").strip()
            if not rid.lower().startswith(focus_prefixes):
                continue
            rname = (rm.get("name") or rid).strip()
            pricing = rm.get("pricing") or {}
            try:
                in_p = float(pricing.get("prompt", 0)) * 1_000_000
                out_p = float(pricing.get("completion", 0)) * 1_000_000
            except (TypeError, ValueError):
                in_p, out_p = 0.0, 0.0
            ctx = rm.get("context_length") or 0
            ctx_txt = f"{round(ctx / 1000)}K" if ctx else "未知"
            created_ts = rm.get("created")
            pub_iso = (
                datetime.fromtimestamp(created_ts, tz=timezone.utc).isoformat(timespec="seconds")
                if isinstance(created_ts, (int, float)) and created_ts > 0
                else utc_now_iso()
            )
            summary = f"标准 API 单价：输入 ${in_p:.2f} / 百万，输出 ${out_p:.2f} / 百万；上下文 {ctx_txt} tokens。"
            _, tags = classify_and_tag(f"{rid} {rname}", summary, "API与价格")
            items.append(
                {
                    "title": f"OpenRouter 正式上架：{rname}",
                    "summary": summary,
                    "url": f"https://openrouter.ai/models/{rid}",
                    "source_name": source_name,
                    "category": "API与价格",
                    "tags": tags,
                    "published_at": pub_iso,
                }
            )
            if len(items) >= 8:
                break
        return items, metrics_updated

    def fetch_hf_trending(self, url: str, source_name: str) -> list[dict[str, Any]]:
        urls_to_try = [url]
        if "huggingface.co" in url:
            urls_to_try.append(url.replace("huggingface.co", "hf-mirror.com"))
        last_err: Exception | None = None
        data: list[dict[str, Any]] | None = None
        used_host = "https://huggingface.co"
        for candidate in urls_to_try:
            try:
                resp = fetch_with_429_retry(candidate, headers=HTTP_HEADERS, timeout=(5, 10), max_retries=2, base_delay=1.5)
                parsed = resp.json()
                if isinstance(parsed, list):
                    data = parsed
                    used_host = "https://hf-mirror.com" if "hf-mirror.com" in candidate else "https://huggingface.co"
                    break
            except Exception as exc:
                last_err = exc
        if data is None:
            raise last_err or RuntimeError("无法获取 Hugging Face 热门模型")
        items: list[dict[str, Any]] = []
        for m in data[:8]:
            mid = (m.get("id") or m.get("modelId") or "").strip()
            if not mid:
                continue
            summary = f"Hugging Face 开源趋势榜热门模型（{m.get('downloads') or 0:,} 次下载 / {m.get('likes') or 0:,} 点赞）。"
            _, tags = classify_and_tag(mid, summary, "开源生态")
            items.append(
                {
                    "title": f"开源趋势热门：{mid}",
                    "summary": summary,
                    "url": f"{used_host}/{mid}",
                    "source_name": source_name,
                    "category": "开源生态",
                    "tags": tags,
                    "published_at": normalize_datetime(m.get("lastModified") or m.get("createdAt")),
                }
            )
        return items

    def _fetch_single_lmarena_board(self, meta: dict[str, str]) -> tuple[str, dict[str, dict[str, Any]]]:
        cfg = meta["config"]
        cat = meta["category"]
        params = {
            "dataset": "lmarena-ai/leaderboard-dataset",
            "config": cfg,
            "split": "latest",
            "where": f'"category"=\'{cat}\'',
            "orderby": '"rank"',
            "offset": "0",
            "length": "100",
        }
        resp = fetch_with_429_retry(
            "https://datasets-server.huggingface.co/filter",
            params=params,
            headers=HTTP_HEADERS,
            timeout=(5, 14),
            max_retries=3,
            base_delay=2.0,
        )
        rows = resp.json().get("rows") or []
        return meta["id"], normalize_board_rows(rows, is_agent=(cfg == "agent"))

    def fetch_lmarena_hf(self, source_name: str) -> tuple[list[dict[str, Any]], int]:
        boards: dict[str, dict[str, dict[str, Any]]] = {}
        ok_boards = 0
        with ThreadPoolExecutor(max_workers=5) as pool:
            futs = [pool.submit(self._fetch_single_lmarena_board, meta) for meta in LMARENA_BOARDS_META]
            for fut in as_completed(futs):
                try:
                    bid, bmap = fut.result()
                    if bmap:
                        boards[bid] = bmap
                        ok_boards += 1
                except Exception:
                    continue

        if ok_boards == 0:
            raise RuntimeError("LMArena 官方 Style Control 各子榜当前均不可达")

        local_models = self.db.get_all_models()
        metrics_updated = 0
        known_exact_names: set[str] = set()

        for lm in local_models:
            names = lm.get("arena_names") or [lm["name"]]
            for n in names:
                known_exact_names.add(n.strip().lower())
            eval_res = synthesize_model_scores(lm, boards, names)
            if not eval_res:
                continue
            ok = self.db.update_model_full_evaluation(
                lm["id"],
                arena_elo=eval_res["arena_elo"],
                arena_votes=eval_res["arena_votes"],
                arena_rank=eval_res["arena_rank"],
                arena_publish_date=eval_res["arena_publish_date"],
                arena_matched_name=eval_res["arena_matched_name"],
                dimensions=eval_res["dimensions"],
                features=eval_res["features"],
                evidence=eval_res["evidence"],
                verified_count=eval_res["verified_count"],
                data_source=f"LMArena Style Control {ok_boards} 子榜",
            )
            if ok:
                metrics_updated += 1
        self._last_price_warnings = [w for w in drift_warnings if "未自动改价" in w]

        overall_map = boards.get("text_style_control:overall", {})
        sorted_top = sorted(overall_map.values(), key=lambda x: x["rank"])[:15]
        added_new = 0
        for row in sorted_top:
            if added_new >= 2:
                break
            mname = row["model_name"]
            mlow = mname.lower()
            if mlow in known_exact_names:
                continue
            if any(mlow.startswith(pref) for pref in DISCOVER_IGNORE_PREFIXES):
                continue
            base_token = mlow.split("(")[0].strip()
            if any(base_token in k for k in known_exact_names):
                continue
            slug = re.sub(r"[^a-z0-9]+", "-", mlow).strip("-")
            vendor, region = ORG_DISPLAY.get(row["org"], (row["org"].title() or "其他", "海外"))
            is_open = "proprietary" not in row["license"].lower()
            stub = {
                "id": slug,
                "name": base_token.title() if base_token else mname,
                "vendor": vendor,
                "region": region,
                "license_type": "开源权重" if is_open else "闭源商业",
                "license_name": row["license"],
                "release_date": (row["publish_date"] or "")[:7] or "2026-12",
                "context_k": 256,
                "input_price": None,
                "output_price": None,
                "price_source": "",
                "supports_vision": 1,
                "arena_names": [mname],
                "openrouter_matched_id": "",
                "external_benchmarks": {},
            }
            ev_res = synthesize_model_scores(stub, boards, [mname])
            if not ev_res:
                continue
            stub.update(ev_res)
            stub.update(
                {
                    "tagline": f"LMArena Style Control 总榜 #{row['rank']} 自动发现新模型",
                    "pros": [f"经 {row['votes']:,} 次去水分盲测进入总榜前 15"],
                    "cons": ["自动上榜新模型，未出分子榜按主榜同分位折算并标注"],
                    "best_for": "前沿新模型体验与实时对比",
                    "data_source": f"LMArena Style Control {ok_boards} 子榜自动发现",
                }
            )
            if self.db.upsert_discovered_model(stub):
                known_exact_names.add(mlow)
                added_new += 1
                metrics_updated += 1

        # 同步 6 个官方 LMArena 视频与图像盲测榜（文生视频 / 图生视频 / 文生图 / 图像编辑 / 视频编辑 / 代码生图）
        try:
            from media_boards import fetch_live_media_boards

            existing_media = self.db.get_media_boards()
            updated_media, media_ok = fetch_live_media_boards(
                lambda u: fetch_with_429_retry(u, timeout=14, max_retries=2, base_delay=1.5),
                existing=existing_media,
            )
            if media_ok > 0:
                self.db.save_media_boards(updated_media)
        except Exception:
            pass

        top3 = [f"{r['model_name']} ({r['raw_val']})" for r in sorted_top[:3]]
        pub_date = sorted_top[0]["publish_date"] if sorted_top else datetime.now().strftime("%Y-%m-%d")
        items = []
        if top3:
            summary = f"已同步 {ok_boards}/{len(LMARENA_BOARDS_META)} 个官方去水分盲测子榜；前三：{'、'.join(top3)}；更新 {metrics_updated} 款模型。"
            _, tags = classify_and_tag(" ".join(top3), summary, "榜单与评测")
            items.append(
                {
                    "title": f"LMArena Style Control 主榜同步（{pub_date}）",
                    "summary": summary,
                    "url": "https://arena.ai/leaderboard",
                    "source_name": source_name,
                    "category": "榜单与评测",
                    "tags": tags,
                    "published_at": normalize_datetime(pub_date),
                }
            )
        return items, metrics_updated
