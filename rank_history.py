# -*- coding: utf-8 -*-
"""每日各分类榜快照归档（90 天滚动保留）与跨评分日期排名变化计算模块"""

from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from seed_data import DIMENSIONS, PRESETS

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_HISTORY_DIR = BASE_DIR / "history" / "snapshots"
RANKING_RULE_VERSION = "2027-01-02-official-price-v3"
RETENTION_DAYS = 90

_DATE_FILE_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})\.json$")
_BJ_TZ = timezone(timedelta(hours=8))


def today_bj_str() -> str:
    return datetime.now(_BJ_TZ).strftime("%Y-%m-%d")


def _compute_weighted_score(model: dict[str, Any], raw_weights: dict[str, float]) -> float | None:
    dims = model.get("dimensions") or {}
    dim_keys = [d["key"] for d in DIMENSIONS]
    total_w = sum(max(0.0, float(raw_weights.get(k, 0.0))) for k in dim_keys)
    if total_w <= 0:
        return None
    weighted_sum = 0.0
    active_w = 0.0
    for k in dim_keys:
        w = max(0.0, float(raw_weights.get(k, 0.0))) / total_w * 100.0
        if w <= 0:
            continue
        val = dims.get(k)
        if val is not None:
            weighted_sum += float(val) * w
            active_w += w
    return (weighted_sum / active_w) if active_w > 0 else None


def build_ranking_snapshot(
    models: list[dict[str, Any]],
    presets: list[dict[str, Any]] | None = None,
    *,
    score_date: str = "",
    captured_date: str | None = None,
    rule_version: str = RANKING_RULE_VERSION,
) -> dict[str, Any]:
    use_presets = presets if presets is not None else PRESETS
    cap_date = captured_date or today_bj_str()
    presets_out: dict[str, dict[str, Any]] = {}

    for preset in use_presets:
        pid = str(preset["id"])
        weights = preset.get("weights") or {}
        scored: list[tuple[float, str]] = []
        for m in models:
            if pid == "value" and ("input_price" in m or "output_price" in m):
                in_p = m.get("input_price")
                out_p = m.get("output_price")
                if not in_p and not out_p:
                    continue
            mid = str(m["id"])
            sc = _compute_weighted_score(m, weights)
            scored.append((float(sc) if sc is not None else float("-inf"), mid))
        scored.sort(key=lambda item: (-item[0], item[1]))
        ranks: dict[str, int] = {}
        scores: dict[str, float] = {}
        for idx, (sc, mid) in enumerate(scored, start=1):
            ranks[mid] = idx
            if sc != float("-inf"):
                scores[mid] = round(sc, 2)
        presets_out[pid] = {"ranks": ranks, "scores": scores}

    return {
        "captured_date": cap_date,
        "score_date": str(score_date or ""),
        "rule_version": rule_version,
        "model_count": len(models),
        "presets": presets_out,
    }


def _snapshot_semantic_key(snapshot: dict[str, Any]) -> tuple[str, str, str]:
    """用于判断快照是否发生实质变化：仅关注评分日期、规则版本与各分类排名/分数，忽略采集时间戳。"""
    return (
        str(snapshot.get("score_date") or ""),
        str(snapshot.get("rule_version") or ""),
        json.dumps(snapshot.get("presets") or {}, ensure_ascii=False, sort_keys=True),
    )


def _list_dated_snapshots(hdir: Path) -> list[tuple[date, Path, dict[str, Any]]]:
    items: list[tuple[date, Path, dict[str, Any]]] = []
    if not hdir.is_dir():
        return items
    for p in hdir.iterdir():
        if not p.is_file():
            continue
        m = _DATE_FILE_RE.match(p.name)
        if not m:
            continue
        try:
            fday = date.fromisoformat(m.group(1))
            snap = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            continue
        items.append((fday, p, snap))
    items.sort(key=lambda x: x[0])
    return items


def save_daily_snapshot(
    snapshot: dict[str, Any],
    history_dir: str | Path = DEFAULT_HISTORY_DIR,
    *,
    keep_days: int = RETENTION_DAYS,
) -> Path | None:
    """仅当排名、分数、规则版本或评分数据日期变化时写入快照；同日覆盖，清理 90 天旧快照时保留最近一个早于当前评分日期的基准快照。"""
    hdir = Path(history_dir)
    hdir.mkdir(parents=True, exist_ok=True)
    cap_date_str = str(snapshot.get("captured_date") or today_bj_str())
    curr_score_date = str(snapshot.get("score_date") or "").strip()
    target = hdir / f"{cap_date_str}.json"

    existing = _list_dated_snapshots(hdir)
    new_key = _snapshot_semantic_key(snapshot)

    # 若最新一份快照（或当日已有快照）在排名、分数、规则版本、评分日期上完全一致，则跳过写入
    latest_snap = existing[-1][2] if existing else None
    if latest_snap is not None and _snapshot_semantic_key(latest_snap) == new_key:
        return None
    if target.is_file():
        try:
            same_day_snap = json.loads(target.read_text(encoding="utf-8"))
            if _snapshot_semantic_key(same_day_snap) == new_key:
                return None
        except Exception:
            pass

    target.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # 90 天清理：始终保护新写入的当日文件 + 最近一个 score_date 早于当前评分日期的对比基准快照
    try:
        ref_day = date.fromisoformat(cap_date_str)
    except ValueError:
        ref_day = datetime.now(_BJ_TZ).date()
    cutoff = ref_day - timedelta(days=max(1, int(keep_days)))

    all_after = _list_dated_snapshots(hdir)
    baseline_candidates: list[tuple[tuple[str, str], Path]] = []
    if curr_score_date:
        for _, p, snap in all_after:
            sdate = str(snap.get("score_date") or "").strip()
            cdate = str(snap.get("captured_date") or p.stem).strip()
            if sdate and sdate < curr_score_date:
                baseline_candidates.append(((sdate, cdate), p))
    protected_baseline = max(baseline_candidates, key=lambda x: x[0])[1] if baseline_candidates else None

    for fday, p, _ in all_after:
        if p == target or (protected_baseline is not None and p == protected_baseline):
            continue
        if fday < cutoff:
            try:
                p.unlink()
            except OSError:
                pass
    return target


def find_previous_snapshot(
    history_dir: str | Path = DEFAULT_HISTORY_DIR,
    *,
    current_score_date: str = "",
) -> dict[str, Any] | None:
    hdir = Path(history_dir)
    if not hdir.is_dir() or not current_score_date:
        return None

    candidates: list[tuple[tuple[str, str], dict[str, Any]]] = []
    for p in hdir.iterdir():
        if not p.is_file() or not _DATE_FILE_RE.match(p.name):
            continue
        try:
            snap = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            continue
        sdate = str(snap.get("score_date") or "").strip()
        cdate = str(snap.get("captured_date") or p.stem).strip()
        if sdate and sdate < current_score_date:
            candidates.append(((sdate, cdate), snap))

    if not candidates:
        return None
    candidates.sort(key=lambda x: x[0])
    return candidates[-1][1]


def compute_rank_changes(
    current_snapshot: dict[str, Any],
    previous_snapshot: dict[str, Any] | None,
) -> dict[str, Any]:
    curr_ver = str(current_snapshot.get("rule_version") or RANKING_RULE_VERSION)
    curr_date = str(current_snapshot.get("score_date") or "")

    if previous_snapshot is None:
        return {
            "status": "no_history",
            "rule_version": curr_ver,
            "current_score_date": curr_date,
            "compared_score_date": "",
            "presets": {},
        }

    prev_ver = str(previous_snapshot.get("rule_version") or "")
    prev_date = str(previous_snapshot.get("score_date") or "")

    if prev_ver != curr_ver:
        return {
            "status": "rule_updated",
            "rule_version": curr_ver,
            "previous_rule_version": prev_ver,
            "current_score_date": curr_date,
            "compared_score_date": prev_date,
            "presets": {},
        }

    presets_diff: dict[str, dict[str, dict[str, Any]]] = {}
    curr_presets = current_snapshot.get("presets") or {}
    prev_presets = previous_snapshot.get("presets") or {}

    for pid, curr_p in curr_presets.items():
        curr_ranks = curr_p.get("ranks") or {}
        prev_ranks = (prev_presets.get(pid) or {}).get("ranks") or {}
        model_changes: dict[str, dict[str, Any]] = {}
        for mid, curr_rank in curr_ranks.items():
            if mid not in prev_ranks:
                model_changes[mid] = {
                    "status": "new",
                    "delta": None,
                    "prev_rank": None,
                    "curr_rank": int(curr_rank),
                }
            else:
                prev_rank = int(prev_ranks[mid])
                delta = prev_rank - int(curr_rank)
                st = "up" if delta > 0 else ("down" if delta < 0 else "same")
                model_changes[mid] = {
                    "status": st,
                    "delta": delta,
                    "prev_rank": prev_rank,
                    "curr_rank": int(curr_rank),
                }
        presets_diff[pid] = model_changes

    return {
        "status": "ok",
        "rule_version": curr_ver,
        "current_score_date": curr_date,
        "compared_score_date": prev_date,
        "presets": presets_diff,
    }


def record_and_compute_rank_changes(
    models: list[dict[str, Any]],
    presets: list[dict[str, Any]] | None = None,
    *,
    score_date: str = "",
    history_dir: str | Path = DEFAULT_HISTORY_DIR,
    save_snapshot: bool = True,
    captured_date: str | None = None,
    rule_version: str = RANKING_RULE_VERSION,
) -> dict[str, Any]:
    curr_snap = build_ranking_snapshot(
        models,
        presets,
        score_date=score_date,
        captured_date=captured_date,
        rule_version=rule_version,
    )
    if save_snapshot and models:
        save_daily_snapshot(curr_snap, history_dir=history_dir)
    prev_snap = find_previous_snapshot(history_dir=history_dir, current_score_date=score_date)
    return compute_rank_changes(curr_snap, prev_snap)
