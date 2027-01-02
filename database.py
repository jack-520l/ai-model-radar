# -*- coding: utf-8 -*-
"""SQLite 线程安全数据层 V4：支持官方盲测 + 命名补充评测基准双层溯源存储"""

from __future__ import annotations

import hashlib
import json
import math
import sqlite3
import threading
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from seed_data import INITIAL_MODELS, INITIAL_NEWS, INITIAL_SOURCES
from seed_data_en import enrich_model_i18n, enrich_news_i18n

SCHEMA_VERSION = "v5_full_43_models"
FEATURE_KEYS = (
    "code_debug",
    "frontend_ui",
    "math_science",
    "long_context",
    "vision_pdf",
    "agent_tools",
    "zh_writing",
    "translation",
    "json_instruct",
    "speed_cost",
)
# 9 项能力评测项（剔除价格项 speed_cost），用于准确统计官方盲测覆盖项数 x/9
BLIND_FEATURE_KEYS = tuple(k for k in FEATURE_KEYS if k != "speed_cost")

LOCKED_OFFICIAL_PRICE_MODELS: dict[str, dict[str, Any]] = {
    m["id"]: m for m in INITIAL_MODELS if m.get("lock_official_price")
}
SEED_PRICE_META_MAP: dict[str, dict[str, Any]] = {
    m["id"]: {
        "price_source_url": m.get("price_source_url") or "",
        "price_verified_date": m.get("price_verified_date") or "",
        "official_input_price": m.get("input_price"),
        "official_output_price": m.get("output_price"),
    }
    for m in INITIAL_MODELS
}


def _calc_locked_cost_score(in_price: float, out_price: float) -> float:
    blended = max(0.0, float(in_price) * 0.75 + float(out_price) * 0.25)
    if blended <= 0.06:
        return 99.0
    raw = 99.0 - 17.5 * math.log10(blended / 0.06)
    return round(max(52.0, min(99.0, raw)), 1)


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def compute_dedup_key(url: str, title: str) -> str:
    normalized = (url or "").strip().lower() or (title or "").strip().lower()
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:32]


class RadarDB:
    def __init__(self, db_path: str | Path | None = None) -> None:
        base_dir = Path(__file__).resolve().parent
        self.db_path = Path(db_path) if db_path else base_dir / "data" / "radar.db"
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self.init_and_seed()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self.db_path), timeout=15, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _create_models_table(self, conn: sqlite3.Connection) -> None:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS models (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                vendor TEXT NOT NULL,
                region TEXT NOT NULL,
                license_type TEXT NOT NULL,
                license_name TEXT NOT NULL,
                release_date TEXT NOT NULL,
                context_k INTEGER NOT NULL,
                input_price REAL,
                output_price REAL,
                price_source TEXT NOT NULL DEFAULT '',
                supports_vision INTEGER NOT NULL DEFAULT 1,
                arena_elo INTEGER,
                arena_votes INTEGER NOT NULL DEFAULT 0,
                arena_rank INTEGER,
                arena_publish_date TEXT NOT NULL DEFAULT '',
                arena_matched_name TEXT NOT NULL DEFAULT '',
                openrouter_matched_id TEXT NOT NULL DEFAULT '',
                tagline TEXT NOT NULL,
                arena_names_json TEXT NOT NULL,
                openrouter_ids_json TEXT NOT NULL,
                match_aliases_json TEXT NOT NULL,
                external_benchmarks_json TEXT NOT NULL DEFAULT '{}',
                dimensions_json TEXT NOT NULL,
                features_json TEXT NOT NULL,
                evidence_json TEXT NOT NULL DEFAULT '{}',
                verified_count INTEGER NOT NULL DEFAULT 0,
                pros_json TEXT NOT NULL,
                cons_json TEXT NOT NULL,
                best_for TEXT NOT NULL,
                data_source TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )

    def _seed_models(self, conn: sqlite3.Connection, now: str) -> None:
        empty_dims = {k: None for k in ("reasoning", "coding", "agent", "multimodal", "language", "efficiency")}
        empty_feats = {k: None for k in FEATURE_KEYS}
        for m in INITIAL_MODELS:
            conn.execute(
                """
                INSERT OR IGNORE INTO models (
                    id, name, vendor, region, license_type, license_name,
                    release_date, context_k, input_price, output_price, price_source,
                    supports_vision, arena_elo, arena_votes, arena_rank,
                    arena_publish_date, arena_matched_name, openrouter_matched_id,
                    tagline, arena_names_json, openrouter_ids_json, match_aliases_json,
                    external_benchmarks_json, dimensions_json, features_json,
                    evidence_json, verified_count, pros_json, cons_json,
                    best_for, data_source, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, NULL, '', '', '', ?, ?, ?, ?, ?, ?, ?, '{}', 0, ?, ?, ?, '等待官方 Style Control 子榜同步', ?)
                """,
                (
                    m["id"],
                    m["name"],
                    m["vendor"],
                    m["region"],
                    m["license_type"],
                    m["license_name"],
                    m["release_date"],
                    int(m["context_k"]),
                    m.get("input_price"),
                    m.get("output_price"),
                    m.get("price_source") or "",
                    int(m.get("supports_vision", 1)),
                    m["tagline"],
                    json.dumps(m["arena_names"], ensure_ascii=False),
                    json.dumps(m["openrouter_ids"], ensure_ascii=False),
                    json.dumps(m.get("match_aliases", []), ensure_ascii=False),
                    json.dumps(m.get("external_benchmarks", {}), ensure_ascii=False),
                    json.dumps(empty_dims, ensure_ascii=False),
                    json.dumps(empty_feats, ensure_ascii=False),
                    json.dumps(m["pros"], ensure_ascii=False),
                    json.dumps(m["cons"], ensure_ascii=False),
                    m["best_for"],
                    now,
                ),
            )
            conn.execute(
                """
                UPDATE models
                SET tagline = ?, pros_json = ?
                WHERE id = ?
                """,
                (
                    m["tagline"],
                    json.dumps(m["pros"], ensure_ascii=False),
                    m["id"],
                ),
            )

    def init_and_seed(self) -> None:
        now = utc_now_iso()
        with self._lock, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS news_items (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    dedup_key TEXT NOT NULL UNIQUE,
                    title TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    url TEXT NOT NULL,
                    source_name TEXT NOT NULL,
                    category TEXT NOT NULL,
                    tags_json TEXT NOT NULL,
                    published_at TEXT NOT NULL,
                    collected_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_news_published ON news_items(published_at DESC);
                CREATE INDEX IF NOT EXISTS idx_news_category ON news_items(category);

                CREATE TABLE IF NOT EXISTS data_sources (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    source_type TEXT NOT NULL,
                    url TEXT NOT NULL,
                    category_hint TEXT NOT NULL,
                    enabled INTEGER NOT NULL DEFAULT 1,
                    is_builtin INTEGER NOT NULL DEFAULT 1,
                    last_status TEXT NOT NULL DEFAULT 'idle',
                    last_message TEXT NOT NULL DEFAULT '尚未执行采集',
                    last_duration_ms INTEGER NOT NULL DEFAULT 0,
                    last_count INTEGER NOT NULL DEFAULT 0,
                    total_collected INTEGER NOT NULL DEFAULT 0,
                    last_sync_at TEXT NOT NULL DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS collection_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    source_id TEXT NOT NULL,
                    source_name TEXT NOT NULL,
                    status TEXT NOT NULL,
                    new_items INTEGER NOT NULL DEFAULT 0,
                    metrics_updated INTEGER NOT NULL DEFAULT 0,
                    duration_ms INTEGER NOT NULL DEFAULT 0,
                    message TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )

            ver_row = conn.execute("SELECT value FROM settings WHERE key = 'schema_version'").fetchone()
            if not ver_row or ver_row["value"] != SCHEMA_VERSION:
                conn.execute("DROP TABLE IF EXISTS models")
                self._create_models_table(conn)
                self._seed_models(conn, now)
                conn.execute(
                    "INSERT INTO settings (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                    (SCHEMA_VERSION,),
                )
            else:
                self._create_models_table(conn)
                self._seed_models(conn, now)

            conn.execute("DELETE FROM data_sources WHERE id = 'jiqizhixin-rss'")
            for s in INITIAL_SOURCES:
                conn.execute(
                    """
                    INSERT INTO data_sources (
                        id, name, source_type, url, category_hint, enabled, is_builtin
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        name = excluded.name,
                        source_type = excluded.source_type,
                        url = excluded.url,
                        category_hint = excluded.category_hint
                    """,
                    (
                        s["id"],
                        s["name"],
                        s["source_type"],
                        s["url"],
                        s["category_hint"],
                        int(s["enabled"]),
                        int(s["is_builtin"]),
                    ),
                )

            for item in INITIAL_NEWS:
                key = compute_dedup_key(item["url"], item["title"])
                conn.execute(
                    """
                    INSERT OR IGNORE INTO news_items (
                        dedup_key, title, summary, url, source_name,
                        category, tags_json, published_at, collected_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        key,
                        item["title"],
                        item["summary"],
                        item["url"],
                        item["source_name"],
                        item["category"],
                        json.dumps(item["tags"], ensure_ascii=False),
                        item["published_at"],
                        now,
                    ),
                )
            conn.execute(
                """
                UPDATE news_items
                SET category = '站内公告', source_name = 'AI大模型雷达 · 站内公告'
                WHERE title LIKE '榜单已支持双层权威溯源%'
                """
            )

            conn.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
                ("auto_interval_minutes", "15"),
            )
            self._enforce_price_policies(conn)

    def _enforce_price_policies(self, conn: sqlite3.Connection) -> None:
        """强制锁定指定模型的厂商官网价（不被快照或 OpenRouter 覆盖），并统一未公开价格模型的默认分说明。"""
        for mid, sm in LOCKED_OFFICIAL_PRICE_MODELS.items():
            row = conn.execute(
                "SELECT dimensions_json, features_json, evidence_json FROM models WHERE id = ?",
                (mid,),
            ).fetchone()
            if not row:
                continue
            in_p = float(sm["input_price"])
            out_p = float(sm["output_price"])
            psrc = sm.get("price_source") or "厂商官网价"
            cs = _calc_locked_cost_score(in_p, out_p)
            dims = json.loads(row["dimensions_json"] or "{}")
            feats = json.loads(row["features_json"] or "{}")
            ev = json.loads(row["evidence_json"] or "{}")
            if any(v is not None for v in dims.values()):
                dims["efficiency"] = cs
                feats["speed_cost"] = cs
            ev_entry = {
                "source": "api_price",
                "board": psrc,
                "detail": f"输入 ${in_p:.2f}/M · 输出 ${out_p:.2f}/M",
            }
            ev["dim_efficiency"] = ev_entry
            ev["speed_cost"] = ev_entry
            conn.execute(
                """
                UPDATE models
                SET input_price = ?, output_price = ?, price_source = ?, openrouter_matched_id = '',
                    tagline = ?, pros_json = ?, cons_json = ?,
                    dimensions_json = ?, features_json = ?, evidence_json = ?
                WHERE id = ?
                """,
                (
                    in_p,
                    out_p,
                    psrc,
                    sm["tagline"],
                    json.dumps(sm["pros"], ensure_ascii=False),
                    json.dumps(sm["cons"], ensure_ascii=False),
                    json.dumps(dims, ensure_ascii=False),
                    json.dumps(feats, ensure_ascii=False),
                    json.dumps(ev, ensure_ascii=False),
                    mid,
                ),
            )

        unpriced_rows = conn.execute(
            "SELECT id, dimensions_json, features_json, evidence_json FROM models WHERE input_price IS NULL AND output_price IS NULL"
        ).fetchall()
        for urow in unpriced_rows:
            dims = json.loads(urow["dimensions_json"] or "{}")
            feats = json.loads(urow["features_json"] or "{}")
            ev = json.loads(urow["evidence_json"] or "{}")
            if any(v is not None for v in dims.values()):
                dims["efficiency"] = 72.0
                feats["speed_cost"] = 72.0
            ev_def = {
                "source": "external_bench",
                "board": "默认基线（价格未公开）",
                "detail": "价格未公开，其他榜单按默认值 72.0 分计，不参与高性价比榜排名",
            }
            ev["dim_efficiency"] = ev_def
            ev["speed_cost"] = ev_def
            conn.execute(
                """
                UPDATE models
                SET price_source = '价格未公开', openrouter_matched_id = '',
                    dimensions_json = ?, features_json = ?, evidence_json = ?
                WHERE id = ?
                """,
                (
                    json.dumps(dims, ensure_ascii=False),
                    json.dumps(feats, ensure_ascii=False),
                    json.dumps(ev, ensure_ascii=False),
                    urow["id"],
                ),
            )

    def _row_to_model(self, row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "name": row["name"],
            "vendor": row["vendor"],
            "region": row["region"],
            "license_type": row["license_type"],
            "license_name": row["license_name"],
            "release_date": row["release_date"],
            "context_k": row["context_k"],
            "input_price": row["input_price"],
            "output_price": row["output_price"],
            "price_source": row["price_source"],
            "price_source_url": SEED_PRICE_META_MAP.get(row["id"], {}).get("price_source_url", ""),
            "price_verified_date": SEED_PRICE_META_MAP.get(row["id"], {}).get("price_verified_date", ""),
            "lock_official_price": bool(row["id"] in LOCKED_OFFICIAL_PRICE_MODELS),
            "supports_vision": bool(row["supports_vision"]),
            "arena_elo": row["arena_elo"],
            "arena_votes": row["arena_votes"],
            "arena_rank": row["arena_rank"],
            "arena_publish_date": row["arena_publish_date"],
            "arena_matched_name": row["arena_matched_name"],
            "openrouter_matched_id": row["openrouter_matched_id"],
            "tagline": row["tagline"],
            "arena_names": json.loads(row["arena_names_json"]),
            "openrouter_ids": json.loads(row["openrouter_ids_json"]),
            "match_aliases": json.loads(row["match_aliases_json"]),
            "external_benchmarks": json.loads(row["external_benchmarks_json"] or "{}"),
            "dimensions": json.loads(row["dimensions_json"]),
            "features": json.loads(row["features_json"]),
            "evidence": json.loads(row["evidence_json"] or "{}"),
            "verified_count": int(row["verified_count"]),
            "pros": json.loads(row["pros_json"]),
            "cons": json.loads(row["cons_json"]),
            "best_for": row["best_for"],
            "data_source": row["data_source"],
            "updated_at": row["updated_at"],
        }

    def get_all_models(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT * FROM models ORDER BY COALESCE(arena_elo, 0) DESC, name ASC").fetchall()
            return [enrich_model_i18n(self._row_to_model(r)) for r in rows]

    def update_model_pricing(
        self,
        model_id: str,
        *,
        input_price: float,
        output_price: float,
        context_k: int | None,
        matched_id: str,
        cost_score: float,
        supports_vision: bool | None = None,
    ) -> bool:
        if model_id in LOCKED_OFFICIAL_PRICE_MODELS:
            return False
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT dimensions_json, features_json, evidence_json FROM models WHERE id = ?",
                (model_id,),
            ).fetchone()
            if not row:
                return False
            dims = json.loads(row["dimensions_json"])
            feats = json.loads(row["features_json"])
            ev = json.loads(row["evidence_json"] or "{}")

            dims["efficiency"] = round(cost_score, 1)
            feats["speed_cost"] = round(cost_score, 1)
            ev_entry = {
                "source": "api_price",
                "board": "OpenRouter 标准定价",
                "detail": f"输入 ${input_price:.2f}/M · 输出 ${output_price:.2f}/M",
                "matched_variant": matched_id,
            }
            ev["dim_efficiency"] = ev_entry
            ev["speed_cost"] = ev_entry

            verified_count = sum(1 for k in BLIND_FEATURE_KEYS if ev.get(k, {}).get("source") == "live")
            updates = [
                "input_price = ?",
                "output_price = ?",
                "price_source = 'OpenRouter 标准定价'",
                "openrouter_matched_id = ?",
                "dimensions_json = ?",
                "features_json = ?",
                "evidence_json = ?",
                "verified_count = ?",
                "updated_at = ?",
            ]
            params: list[Any] = [
                round(float(input_price), 4),
                round(float(output_price), 4),
                matched_id,
                json.dumps(dims, ensure_ascii=False),
                json.dumps(feats, ensure_ascii=False),
                json.dumps(ev, ensure_ascii=False),
                verified_count,
                utc_now_iso(),
            ]
            if context_k is not None and 4 <= context_k <= 20000:
                updates.append("context_k = ?")
                params.append(int(context_k))
            if supports_vision is not None:
                updates.append("supports_vision = ?")
                params.append(1 if supports_vision else 0)
            params.append(model_id)
            conn.execute(f"UPDATE models SET {', '.join(updates)} WHERE id = ?", tuple(params))
            return True

    def update_model_full_evaluation(
        self,
        model_id: str,
        *,
        arena_elo: int | None,
        arena_votes: int,
        arena_rank: int | None,
        arena_publish_date: str,
        arena_matched_name: str,
        dimensions: dict[str, float | None],
        features: dict[str, float | None],
        evidence: dict[str, Any],
        verified_count: int,
        data_source: str,
    ) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                """
                UPDATE models
                SET arena_elo = ?,
                    arena_votes = ?,
                    arena_rank = ?,
                    arena_publish_date = ?,
                    arena_matched_name = ?,
                    dimensions_json = ?,
                    features_json = ?,
                    evidence_json = ?,
                    verified_count = ?,
                    data_source = ?,
                    updated_at = ?
                WHERE id = ?
                """,
                (
                    arena_elo,
                    int(arena_votes),
                    arena_rank,
                    arena_publish_date,
                    arena_matched_name,
                    json.dumps(dimensions, ensure_ascii=False),
                    json.dumps(features, ensure_ascii=False),
                    json.dumps(evidence, ensure_ascii=False),
                    int(verified_count),
                    data_source,
                    utc_now_iso(),
                    model_id,
                ),
            )
            return cur.rowcount > 0

    def restore_model_snapshot(self, model: dict[str, Any]) -> bool:
        """在无状态云端构建中预载入上次成功同步的模型评分与定价，防止某源 429 失败时丢失历史有效数据。"""
        mid = model.get("id")
        if not mid:
            return False
        dims = model.get("dimensions") or {}
        feats = model.get("features") or {}
        ev = model.get("evidence") or {}
        if not any(v is not None for v in dims.values()):
            return False
        # 兼容旧快照：将价格项 source 规范化为 api_price 并按 9 项能力重算 verified_count
        for pk in ("speed_cost", "dim_efficiency"):
            if isinstance(ev.get(pk), dict) and ev[pk].get("source") == "live":
                ev[pk]["source"] = "api_price"
        v_count = sum(1 for k in BLIND_FEATURE_KEYS if (ev.get(k) or {}).get("source") == "live")
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                """
                UPDATE models
                SET input_price = COALESCE(?, input_price),
                    output_price = COALESCE(?, output_price),
                    price_source = CASE WHEN ? != '' THEN ? ELSE price_source END,
                    openrouter_matched_id = CASE WHEN ? != '' THEN ? ELSE openrouter_matched_id END,
                    arena_elo = ?,
                    arena_votes = ?,
                    arena_rank = ?,
                    arena_publish_date = ?,
                    arena_matched_name = ?,
                    dimensions_json = ?,
                    features_json = ?,
                    evidence_json = ?,
                    verified_count = ?,
                    data_source = ?,
                    updated_at = ?
                WHERE id = ?
                """,
                (
                    model.get("input_price"),
                    model.get("output_price"),
                    model.get("price_source") or "",
                    model.get("price_source") or "",
                    model.get("openrouter_matched_id") or "",
                    model.get("openrouter_matched_id") or "",
                    model.get("arena_elo"),
                    int(model.get("arena_votes") or 0),
                    model.get("arena_rank"),
                    model.get("arena_publish_date") or "",
                    model.get("arena_matched_name") or "",
                    json.dumps(dims, ensure_ascii=False),
                    json.dumps(feats, ensure_ascii=False),
                    json.dumps(ev, ensure_ascii=False),
                    v_count,
                    model.get("data_source") or "上次成功快照保留",
                    model.get("updated_at") or utc_now_iso(),
                    mid,
                ),
            )
            self._enforce_price_policies(conn)
            return cur.rowcount > 0

    def upsert_discovered_model(self, model: dict[str, Any]) -> bool:
        with self._lock, self._connect() as conn:
            if conn.execute("SELECT 1 FROM models WHERE id = ?", (model["id"],)).fetchone():
                return False
            conn.execute(
                """
                INSERT INTO models (
                    id, name, vendor, region, license_type, license_name,
                    release_date, context_k, input_price, output_price, price_source,
                    supports_vision, arena_elo, arena_votes, arena_rank,
                    arena_publish_date, arena_matched_name, openrouter_matched_id,
                    tagline, arena_names_json, openrouter_ids_json, match_aliases_json,
                    external_benchmarks_json, dimensions_json, features_json,
                    evidence_json, verified_count, pros_json, cons_json,
                    best_for, data_source, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, '[]', ?, '{}', ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    model["id"],
                    model["name"],
                    model["vendor"],
                    model["region"],
                    model["license_type"],
                    model["license_name"],
                    model["release_date"],
                    int(model["context_k"]),
                    model.get("input_price"),
                    model.get("output_price"),
                    model.get("price_source") or "",
                    int(model.get("supports_vision", 1)),
                    model["arena_elo"],
                    int(model["arena_votes"]),
                    model["arena_rank"],
                    model["arena_publish_date"],
                    model["arena_matched_name"],
                    model["tagline"],
                    json.dumps(model["arena_names"], ensure_ascii=False),
                    json.dumps([model["name"].lower()], ensure_ascii=False),
                    json.dumps(model["dimensions"], ensure_ascii=False),
                    json.dumps(model["features"], ensure_ascii=False),
                    json.dumps(model["evidence"], ensure_ascii=False),
                    int(model["verified_count"]),
                    json.dumps(model["pros"], ensure_ascii=False),
                    json.dumps(model["cons"], ensure_ascii=False),
                    model["best_for"],
                    model["data_source"],
                    utc_now_iso(),
                ),
            )
            return True

    def insert_news_items(self, items: list[dict[str, Any]]) -> int:
        if not items:
            return 0
        now = utc_now_iso()
        inserted = 0
        with self._lock, self._connect() as conn:
            for item in items:
                title = (item.get("title") or "").strip()
                url = (item.get("url") or "").strip()
                if not title:
                    continue
                dedup_key = compute_dedup_key(url, title)
                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO news_items (
                        dedup_key, title, summary, url, source_name,
                        category, tags_json, published_at, collected_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        dedup_key,
                        title[:180],
                        (item.get("summary") or "").strip()[:320],
                        url or "#",
                        (item.get("source_name") or "网络采集").strip(),
                        (item.get("category") or "行业动态").strip(),
                        json.dumps(item.get("tags") or [], ensure_ascii=False),
                        item.get("published_at") or now,
                        now,
                    ),
                )
                if cur.rowcount > 0:
                    inserted += 1
        return inserted

    def get_news(self, category: str | None = None, tag: str | None = None, query: str | None = None, limit: int = 120) -> list[dict[str, Any]]:
        sql = "SELECT * FROM news_items WHERE 1=1"
        params: list[Any] = []
        if category and category != "全部":
            sql += " AND category = ?"
            params.append(category)
        if tag and tag != "全部":
            sql += " AND tags_json LIKE ?"
            params.append(f"%{tag}%")
        if query and query.strip():
            q = f"%{query.strip()}%"
            sql += " AND (title LIKE ? OR summary LIKE ? OR source_name LIKE ?)"
            params.extend([q, q, q])
        sql += " ORDER BY published_at DESC, id DESC LIMIT ?"
        params.append(max(1, min(int(limit), 300)))
        with self._lock, self._connect() as conn:
            rows = conn.execute(sql, tuple(params)).fetchall()
            return [
                enrich_news_i18n(
                    {
                        "id": r["id"],
                        "title": r["title"],
                        "summary": r["summary"],
                        "url": r["url"],
                        "source_name": r["source_name"],
                        "category": r["category"],
                        "tags": json.loads(r["tags_json"]),
                        "published_at": r["published_at"],
                        "collected_at": r["collected_at"],
                    }
                )
                for r in rows
            ]

    def get_news_count(self) -> int:
        with self._lock, self._connect() as conn:
            return int(conn.execute("SELECT COUNT(*) FROM news_items").fetchone()[0])

    def get_sources(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT * FROM data_sources ORDER BY is_builtin DESC, name ASC").fetchall()
            return [dict(r) for r in rows]

    def add_custom_source(self, name: str, url: str, category_hint: str = "行业动态") -> dict[str, Any]:
        source_id = f"custom-{int(time.time() * 1000)}"
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO data_sources (
                    id, name, source_type, url, category_hint, enabled, is_builtin,
                    last_status, last_message
                ) VALUES (?, ?, 'rss', ?, ?, 1, 0, 'idle', '已添加，等待首次抓取')
                """,
                (source_id, name.strip()[:48], url.strip(), category_hint.strip() or "行业动态"),
            )
            row = conn.execute("SELECT * FROM data_sources WHERE id = ?", (source_id,)).fetchone()
            return dict(row)

    def toggle_source(self, source_id: str, enabled: bool) -> dict[str, Any] | None:
        with self._lock, self._connect() as conn:
            conn.execute("UPDATE data_sources SET enabled = ? WHERE id = ?", (1 if enabled else 0, source_id))
            row = conn.execute("SELECT * FROM data_sources WHERE id = ?", (source_id,)).fetchone()
            return dict(row) if row else None

    def update_source_status(self, source_id: str, source_name: str, *, status: str, message: str, duration_ms: int, new_items: int = 0, metrics_updated: int = 0) -> None:
        now = utc_now_iso()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                UPDATE data_sources
                SET last_status = ?, last_message = ?, last_duration_ms = ?,
                    last_count = ?, total_collected = total_collected + ?, last_sync_at = ?
                WHERE id = ?
                """,
                (status, message[:200], int(duration_ms), int(new_items), int(new_items), now, source_id),
            )
            conn.execute(
                """
                INSERT INTO collection_logs (
                    source_id, source_name, status, new_items, metrics_updated, duration_ms, message, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (source_id, source_name, status, int(new_items), int(metrics_updated), int(duration_ms), message[:200], now),
            )
            conn.execute("DELETE FROM collection_logs WHERE id NOT IN (SELECT id FROM collection_logs ORDER BY id DESC LIMIT 120)")

    def get_recent_logs(self, limit: int = 24) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT * FROM collection_logs ORDER BY id DESC LIMIT ?", (max(1, min(int(limit), 100)),)).fetchall()
            return [dict(r) for r in rows]

    def get_settings(self) -> dict[str, Any]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT key, value FROM settings").fetchall()
            raw = {r["key"]: r["value"] for r in rows}
            try:
                interval = int(raw.get("auto_interval_minutes", "15"))
            except ValueError:
                interval = 15
            return {"auto_interval_minutes": interval if interval in (5, 15, 30, 60) else 15}

    def update_settings(self, auto_interval_minutes: int) -> dict[str, Any]:
        val = int(auto_interval_minutes)
        if val not in (5, 15, 30, 60):
            raise ValueError("自动采集周期仅支持 5 / 15 / 30 / 60 分钟")
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO settings (key, value) VALUES ('auto_interval_minutes', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                (str(val),),
            )
        return {"auto_interval_minutes": val}

    def get_media_boards(self) -> dict[str, Any]:
        from media_boards import load_default_media_boards, sanitize_media_boards

        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT value FROM settings WHERE key = 'media_boards_json'").fetchone()
        if row and row["value"]:
            try:
                loaded = json.loads(row["value"])
                if isinstance(loaded, dict) and loaded:
                    return sanitize_media_boards(loaded)
            except Exception:
                pass
        return sanitize_media_boards(load_default_media_boards())

    def save_media_boards(self, boards: dict[str, Any]) -> None:
        if not isinstance(boards, dict) or not boards:
            return
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO settings (key, value) VALUES ('media_boards_json', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                (json.dumps(boards, ensure_ascii=False),),
            )
