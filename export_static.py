# -*- coding: utf-8 -*-
"""静态公网站点快照导出器：执行全源实时采集并生成 GitHub Pages 所需的 static/data/bootstrap.json"""

from __future__ import annotations

import argparse
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import requests

from collector import AutoCollector, HTTP_HEADERS, clean_summary_text, is_ai_llm_relevant
from database import RadarDB, utc_now_iso
from rank_history import DEFAULT_HISTORY_DIR, record_and_compute_rank_changes
from seed_data import (
    DEFAULT_WEIGHTS,
    DIMENSIONS,
    FEATURES,
    LMARENA_BOARDS_META,
    NEWS_CATEGORIES,
    PRESETS,
    VENDOR_TAGS,
)
from seed_data_en import (
    enrich_boards_meta_i18n,
    enrich_dimensions_i18n,
    enrich_features_i18n,
    enrich_presets_i18n,
    enrich_source_i18n,
)
from server import build_summary_stats

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_OUTPUT = BASE_DIR / "static" / "data" / "bootstrap.json"
NOJEKYLL_PATH = BASE_DIR / "static" / ".nojekyll"

PUBLIC_SITE_URL = os.environ.get("RADAR_PUBLIC_URL", "https://jack-520l.github.io/ai-model-radar/")
PUBLIC_REPO_URL = os.environ.get("RADAR_REPO_URL", "https://github.com/jack-520l/ai-model-radar")


def _preload_previous_snapshot(db: RadarDB, output_path: Path) -> None:
    """在无状态云端构建中预载入上一版公开快照的模型评分与资讯：遇到 429 或网络失败时保留上次成功数据。"""
    snapshots: list[dict[str, Any]] = []
    if output_path.is_file():
        try:
            snapshots.append(json.loads(output_path.read_text(encoding="utf-8")))
        except Exception:
            pass

    if os.environ.get("GITHUB_ACTIONS") == "true" and PUBLIC_SITE_URL:
        live_json_url = PUBLIC_SITE_URL.rstrip("/") + "/data/bootstrap.json"
        try:
            resp = requests.get(live_json_url, headers=HTTP_HEADERS, timeout=(3, 6))
            if resp.ok:
                snapshots.append(resp.json())
        except Exception:
            pass

    for snap in snapshots:
        if isinstance(snap.get("models"), list):
            for m in snap["models"]:
                db.restore_model_snapshot(m)
        if isinstance(snap.get("media_boards"), dict) and snap["media_boards"]:
            db.save_media_boards(snap["media_boards"])
        if isinstance(snap.get("news"), list) and snap["news"]:
            cleaned_news = []
            for item in snap["news"]:
                title = str(item.get("title") or "").strip()
                src = str(item.get("source_name") or "")
                cat = str(item.get("category") or "")
                if title.startswith("榜单已支持双层权威溯源") or "站内公告" in src:
                    cat = "站内公告"
                    src = "AI大模型雷达 · 站内公告"
                summary = clean_summary_text(str(item.get("summary") or ""))
                if not is_ai_llm_relevant(title, summary, src, cat):
                    continue
                cleaned_news.append({**item, "summary": summary, "source_name": src, "category": cat})
            db.insert_news_items(cleaned_news)


def _infer_sync_state_from_db(db: RadarDB, interval_minutes: int) -> dict[str, Any]:
    sources = db.get_sources()
    enabled = [s for s in sources if s["enabled"]]
    ok_count = sum(1 for s in enabled if s["last_status"] == "ok")
    err_count = sum(1 for s in enabled if s["last_status"] == "error")
    sync_times = [s["last_sync_at"] for s in sources if s.get("last_sync_at")]
    last_sync_at = max(sync_times) if sync_times else utc_now_iso()
    try:
        dt = datetime.fromisoformat(last_sync_at.replace("Z", "+00:00"))
    except ValueError:
        dt = datetime.now(timezone.utc)
    next_sync_at = (dt + timedelta(minutes=interval_minutes)).isoformat(timespec="seconds")
    return {
        "is_collecting": False,
        "last_sync_at": last_sync_at,
        "next_sync_at": next_sync_at,
        "last_summary": f"云端自动采集快照：成功 {ok_count}/{len(enabled)} 源（异常 {err_count} 源），累计动向 {db.get_news_count()} 条",
    }


def export_static_snapshot(
    *,
    db_path: str | Path | None = None,
    output_path: str | Path | None = None,
    history_dir: str | Path | None = None,
    skip_collect: bool = False,
    save_history: bool = True,
    cloud_interval_minutes: int = 30,
) -> dict[str, Any]:
    target = Path(output_path) if output_path else DEFAULT_OUTPUT
    target.parent.mkdir(parents=True, exist_ok=True)
    NOJEKYLL_PATH.parent.mkdir(parents=True, exist_ok=True)
    NOJEKYLL_PATH.write_text("", encoding="utf-8")

    db = RadarDB(db_path=db_path)
    if os.environ.get("GITHUB_ACTIONS") == "true":
        db.update_settings(cloud_interval_minutes)

    _preload_previous_snapshot(db, target)

    collector = AutoCollector(db)
    if not skip_collect:
        res = collector.run_collection_sync()
        if res.get("ok_count", 0) == 0 and target.is_file():
            # 若离线环境无法联网但本地已有数据库或旧快照，保留已有数据库状态
            pass
        sync_state = collector.get_sync_state()
        if res.get("ok_count", 0) == 0:
            sync_state = _infer_sync_state_from_db(db, cloud_interval_minutes)
    else:
        sync_state = _infer_sync_state_from_db(db, cloud_interval_minutes)

    models_out = db.get_all_models()
    score_dates = [m.get("arena_publish_date") for m in models_out if m.get("arena_publish_date")]
    score_date = max(score_dates) if score_dates else ""
    exported_at = utc_now_iso()
    rank_changes = record_and_compute_rank_changes(
        models_out,
        PRESETS,
        score_date=score_date,
        history_dir=history_dir if history_dir is not None else DEFAULT_HISTORY_DIR,
        save_snapshot=save_history,
    )

    payload: dict[str, Any] = {
        "static_mode": True,
        "exported_at": exported_at,
        "data_timestamps": {
            "score_date": score_date,
            "live_updated_at": sync_state.get("last_sync_at") or exported_at,
        },
        "rank_changes": rank_changes,
        "cloud_interval_minutes": cloud_interval_minutes,
        "public_info": {
            "public_url": PUBLIC_SITE_URL,
            "repo_url": PUBLIC_REPO_URL,
            "actions_url": f"{PUBLIC_REPO_URL.rstrip('/')}/actions",
            "host_provider": "GitHub Pages + GitHub Actions 免费云端托管",
        },
        "models": models_out,
        "media_boards": db.get_media_boards(),
        "dimensions": enrich_dimensions_i18n(DIMENSIONS),
        "features": enrich_features_i18n(FEATURES),
        "presets": enrich_presets_i18n(PRESETS),
        "default_weights": DEFAULT_WEIGHTS,
        "categories": NEWS_CATEGORIES,
        "vendor_tags": VENDOR_TAGS,
        "boards_meta": enrich_boards_meta_i18n(LMARENA_BOARDS_META),
        "news": db.get_news(limit=120),
        "sources": [enrich_source_i18n(s) for s in db.get_sources()],
        "logs": db.get_recent_logs(24),
        "settings": {"auto_interval_minutes": cloud_interval_minutes},
        "sync_state": sync_state,
        "summary_stats": build_summary_stats(db),
        "access_info": {
            "port": 443,
            "local_url": PUBLIC_SITE_URL,
            "primary_lan_url": PUBLIC_SITE_URL,
            "lan_urls": [PUBLIC_SITE_URL],
        },
    }

    target.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(description="导出 AI大模型雷达 静态公网数据快照")
    parser.add_argument("--skip-collect", action="store_true", help="直接从现有 SQLite 数据库导出，跳过联网抓取")
    parser.add_argument("--output", default=str(DEFAULT_OUTPUT), help="输出 JSON 路径")
    parser.add_argument("--interval", type=int, default=30, help="云端定时采集间隔（分钟），默认 30")
    args = parser.parse_args()

    payload = export_static_snapshot(
        output_path=args.output,
        skip_collect=args.skip_collect,
        cloud_interval_minutes=args.interval,
    )
    stats = payload["summary_stats"]
    print(
        f"[export_static] 已导出 {args.output}：{stats['model_count']} 款模型，"
        f"{len(payload['news'])} 条动向，数据源 {stats['source_ok']}/{stats['source_total']} 正常。",
        flush=True,
    )


if __name__ == "__main__":
    main()
