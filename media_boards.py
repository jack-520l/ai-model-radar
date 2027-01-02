# -*- coding: utf-8 -*-
"""AI大模型雷达 — 官方视频与图像（文生视频 / 图生视频 / 文生图 / 图像编辑 / 视频编辑 / 代码生图）盲测榜单数据层"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Callable

MEDIA_SEED_PATH = Path(__file__).resolve().parent / "media_seed.json"

MEDIA_BOARD_CONFIGS: list[tuple[str, str, str, str, str]] = [
    (
        "text_to_video",
        "文生视频",
        "Text-to-Video",
        "LMArena 官方文生视频盲测榜（Text-to-Video Arena）",
        "LMArena official Text-to-Video blind leaderboard",
    ),
    (
        "image_to_video",
        "图生视频",
        "Image-to-Video",
        "LMArena 官方图生视频盲测榜（Image-to-Video Arena）",
        "LMArena official Image-to-Video blind leaderboard",
    ),
    (
        "text_to_image",
        "文生图",
        "Text-to-Image",
        "LMArena 官方文生图盲测榜（Text-to-Image Arena）",
        "LMArena official Text-to-Image blind leaderboard",
    ),
    (
        "image_edit",
        "图像编辑",
        "Image Edit",
        "LMArena 官方图像编辑盲测榜（Image Edit Arena）",
        "LMArena official Image Edit blind leaderboard",
    ),
    (
        "video_edit",
        "视频编辑",
        "Video Edit",
        "LMArena 官方视频编辑盲测榜（Video Edit Arena）",
        "LMArena official Video Edit blind leaderboard",
    ),
]

DOMESTIC_ORGS = {
    "bytedance", "alibaba", "aorizon", "kling", "minimax", "tencent", "baidu",
    "zhipu", "z.ai", "z-ai", "zai", "stepfun", "skyreel", "skywork", "shengshu",
    "vidu", "kuaishou", "pixverse", "aisphere", "sensetime", "deepseek",
    "moonshot", "meituan", "hailuo", "jimeng", "dreamina", "wan", "xiaomi",
    "hidream",
}

ORG_DISPLAY: dict[str, tuple[str, str]] = {
    "meta": ("Meta", "Meta"),
    "bytedance": ("字节跳动", "ByteDance"),
    "google": ("Google", "Google"),
    "kling": ("快手可灵", "Kling AI"),
    "xai": ("xAI", "xAI"),
    "minimax": ("MiniMax 海螺", "MiniMax"),
    "alibaba": ("阿里巴巴通义", "Alibaba"),
    "aorizon": ("阿里巴巴通义", "Alibaba"),
    "hidream": ("智象未来 HiDream", "HiDream.ai"),
    "openai": ("OpenAI", "OpenAI"),
    "anthropic": ("Anthropic", "Anthropic"),
    "microsoft-ai": ("Microsoft AI", "Microsoft AI"),
    "microsoft": ("Microsoft AI", "Microsoft AI"),
    "skyreel": ("昆仑万维 SkyReels", "SkyReels"),
    "runway": ("Runway", "Runway"),
    "luma": ("Luma AI", "Luma AI"),
    "luma-ai": ("Luma AI", "Luma AI"),
    "pika": ("Pika", "Pika"),
    "vidu": ("生数 Vidu", "Vidu"),
    "shengshu": ("生数科技", "Shengshu"),
    "pixverse": ("爱诗 PixVerse", "PixVerse"),
    "bfl": ("Black Forest Labs", "Black Forest Labs"),
    "black-forest-labs": ("Black Forest Labs", "Black Forest Labs"),
    "ideogram": ("Ideogram", "Ideogram"),
    "recraft": ("Recraft", "Recraft"),
    "midjourney": ("Midjourney", "Midjourney"),
    "tencent": ("腾讯混元", "Tencent"),
    "baidu": ("百度", "Baidu"),
    "stepfun": ("阶跃星辰", "StepFun"),
    "zhipu": ("智谱 AI", "Zhipu AI"),
    "z.ai": ("智谱 AI", "Zhipu AI"),
    "z-ai": ("智谱 AI", "Zhipu AI"),
    "zai": ("智谱 AI", "Zhipu AI"),
    "deepseek": ("DeepSeek", "DeepSeek"),
    "moonshot": ("月之暗面 Kimi", "Moonshot AI"),
    "xiaomi": ("小米", "Xiaomi"),
    "mistral": ("Mistral AI", "Mistral AI"),
    "stability": ("Stability AI", "Stability AI"),
    "reve": ("Reve", "Reve"),
    "amazon": ("Amazon", "Amazon"),
    "adobe": ("Adobe", "Adobe"),
    "lightricks": ("Lightricks", "Lightricks"),
    "krea": ("Krea", "Krea"),
}


def sanitize_media_boards(raw_boards: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """过滤掉已下线子榜（如 webdev），并对历史快照中的厂商名与地区归属统一重新映射。"""
    defaults = load_default_media_boards()
    out: dict[str, dict[str, Any]] = {}
    for cfg, zh, en, desc_zh, desc_en in MEDIA_BOARD_CONFIGS:
        src = raw_boards.get(cfg) if isinstance(raw_boards, dict) and isinstance(raw_boards.get(cfg), dict) else None
        base = src if (src and src.get("items")) else defaults[cfg]
        norm_items: list[dict[str, Any]] = []
        for it in base.get("items") or []:
            org_raw = str(it.get("org_raw") or "Unknown").strip()
            org_low = org_raw.lower()
            zh_org, en_org = ORG_DISPLAY.get(org_low, (it.get("vendor") or org_raw, it.get("vendor_en") or org_raw))
            region = "国内" if org_low in DOMESTIC_ORGS else "海外"
            norm_items.append({
                **it,
                "vendor": zh_org,
                "vendor_en": en_org,
                "region": region,
                "region_en": "China" if region == "国内" else "International",
            })
        out[cfg] = {
            "id": cfg,
            "name": zh,
            "name_en": en,
            "desc": desc_zh,
            "desc_en": desc_en,
            "publish_date": str(base.get("publish_date") or defaults[cfg]["publish_date"] or ""),
            "count": len(norm_items),
            "is_top_capped": bool(base.get("is_top_capped", len(norm_items) >= 30)),
            "items": norm_items,
        }
    return out


def load_default_media_boards() -> dict[str, dict[str, Any]]:
    meta_map = {cfg: (zh, en, desc_zh, desc_en) for cfg, zh, en, desc_zh, desc_en in MEDIA_BOARD_CONFIGS}
    raw: dict[str, Any] = {}
    if MEDIA_SEED_PATH.is_file():
        try:
            raw = json.loads(MEDIA_SEED_PATH.read_text(encoding="utf-8"))
        except Exception:
            raw = {}
    out: dict[str, dict[str, Any]] = {}
    for cfg, zh, en, desc_zh, desc_en in MEDIA_BOARD_CONFIGS:
        entry = raw.get(cfg) if isinstance(raw.get(cfg), dict) else {}
        items = list(entry.get("items") or [])
        out[cfg] = {
            "id": cfg,
            "name": zh,
            "name_en": en,
            "desc": desc_zh,
            "desc_en": desc_en,
            "publish_date": str(entry.get("publish_date") or ""),
            "count": int(entry.get("count") or len(items)),
            "is_top_capped": bool(entry.get("is_top_capped", len(items) >= 30)),
            "items": items,
        }
    return out


def parse_media_board_rows(cfg: str, rows: list[dict[str, Any]], limit: int = 30) -> dict[str, Any]:
    meta_map = {c: (zh, en, dz, de) for c, zh, en, dz, de in MEDIA_BOARD_CONFIGS}
    zh, en, desc_zh, desc_en = meta_map.get(cfg, (cfg, cfg, "", ""))
    items: list[dict[str, Any]] = []
    publish_date = ""
    for row in rows:
        x = row.get("row") or row
        if x.get("rating") is None:
            continue
        org_raw = str(x.get("organization") or "Unknown").strip()
        org_low = org_raw.lower()
        zh_org, en_org = ORG_DISPLAY.get(org_low, (org_raw, org_raw))
        region = "国内" if org_low in DOMESTIC_ORGS else "海外"
        lic = str(x.get("license") or "Proprietary").strip()
        is_open = lic.lower() not in ("proprietary", "unknown", "")
        dt = str(x.get("leaderboard_publish_date") or "")
        if dt and dt > publish_date:
            publish_date = dt
        items.append({
            "rank": int(x.get("rank") or (len(items) + 1)),
            "name": str(x.get("model_name") or "").strip(),
            "org_raw": org_raw,
            "vendor": zh_org,
            "vendor_en": en_org,
            "region": region,
            "region_en": "China" if region == "国内" else "International",
            "elo": round(float(x["rating"]), 1),
            "votes": int(x.get("vote_count") or 0),
            "license": lic,
            "is_open": is_open,
            "publish_date": dt,
        })
    items.sort(key=lambda m: (m["rank"], -m["elo"]))
    is_top_capped = len(items) > limit or len(items) >= limit
    trimmed = items[:limit]
    return {
        "id": cfg,
        "name": zh,
        "name_en": en,
        "desc": desc_zh,
        "desc_en": desc_en,
        "publish_date": publish_date,
        "count": len(trimmed),
        "is_top_capped": is_top_capped,
        "items": trimmed,
    }


def fetch_live_media_boards(
    fetch_get: Callable[..., Any],
    existing: dict[str, dict[str, Any]] | None = None,
    limit: int = 30,
) -> tuple[dict[str, dict[str, Any]], int]:
    """同步 6 个官方 LMArena 视频与图像盲测子榜；单个失败时保留上次成功数据。"""
    base = existing if existing else load_default_media_boards()
    out: dict[str, dict[str, Any]] = {k: dict(v) for k, v in base.items()}
    ok_count = 0
    for cfg, _, _, _, _ in MEDIA_BOARD_CONFIGS:
        url = (
            "https://datasets-server.huggingface.co/filter"
            f"?dataset=lmarena-ai/leaderboard-dataset&config={cfg}&split=latest"
            "&where=%22category%22%3D%27overall%27&offset=0&length=40"
        )
        try:
            resp = fetch_get(url)
            rows = resp.json().get("rows", [])
            parsed = parse_media_board_rows(cfg, rows, limit=limit)
            if parsed["items"]:
                out[cfg] = parsed
                ok_count += 1
        except Exception:
            continue
    return out, ok_count
