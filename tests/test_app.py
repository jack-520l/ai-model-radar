# -*- coding: utf-8 -*-
"""AI大模型雷达 V4 — 单元测试（官方盲测优先 + 权威公开评测集补充标注 + 局域网访问检测）"""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from collector import (
    AutoCollector,
    classify_and_tag,
    clean_summary_text,
    compute_cost_score,
    fetch_with_429_retry,
    is_ai_llm_relevant,
    normalize_board_rows,
    parse_rss_bytes,
    synthesize_model_scores,
    validate_external_url,
)
from database import BLIND_FEATURE_KEYS, RadarDB
from export_static import export_static_snapshot
from seed_data import DEFAULT_WEIGHTS, DIMENSIONS, FEATURES, INITIAL_MODELS, LMARENA_BOARDS_META
from server import detect_lan_urls


class RadarV4Tests(unittest.TestCase):
    def test_style_control_configs_and_lan_detection(self) -> None:
        ids = {b["id"] for b in LMARENA_BOARDS_META}
        self.assertIn("text_style_control:overall", ids)
        self.assertIn("vision_style_control:overall", ids)
        self.assertEqual(len(INITIAL_MODELS), 43)
        model_ids = {m["id"] for m in INITIAL_MODELS}
        for required_id in (
            "grok-4-7",
            "grok-4-6",
            "doubao-seed-2-2-turbo",
            "doubao-seed-2-1-pro",
            "dola-seed-2-0-pro",
            "qwen4-max",
            "tencent-hy4",
            "tencent-hy4-1-flash",
            "ernie-5-5-flash",
            "step-5",
            "mistral-5-flash",
            "mai-code-2-1",
        ):
            self.assertIn(required_id, model_ids)
        self.assertEqual(len(DIMENSIONS), 6)
        self.assertEqual(len(FEATURES), 10)
        self.assertEqual(sum(DEFAULT_WEIGHTS.values()), 100)

        info = detect_lan_urls(8765)
        self.assertEqual(info["local_url"], "http://127.0.0.1:8765")
        self.assertTrue(info["primary_lan_url"].startswith("http://"))

    def test_monotonic_rank_plus_value_normalization(self) -> None:
        rows = [
            {"row": {"model_name": "Top1", "rating": 1361, "rank": 1, "vote_count": 1000, "leaderboard_publish_date": "2026-12-28", "organization": "openai", "license": "Proprietary"}},
            {"row": {"model_name": "Rank4", "rating": 1303, "rank": 4, "vote_count": 4977, "leaderboard_publish_date": "2026-12-28", "organization": "anthropic", "license": "Proprietary"}},
            {"row": {"model_name": "Rank100", "rating": 1200, "rank": 100, "vote_count": 800, "leaderboard_publish_date": "2026-12-28", "organization": "other", "license": "MIT"}},
        ]
        norm = normalize_board_rows(rows)
        self.assertEqual(norm["top1"]["score_100"], 99.5)
        self.assertEqual(norm["rank100"]["score_100"], 68.0)
        self.assertGreater(norm["rank4"]["score_100"], 90.0)

    def test_supplementary_benchmarks_ranked_and_labeled(self) -> None:
        boards = {
            "text_style_control:overall": normalize_board_rows([
                {"row": {"model_name": "GPT-6.3 Astra (Max)", "rating": 1551, "rank": 1, "vote_count": 5463, "leaderboard_publish_date": "2026-12-28", "organization": "openai", "license": "Proprietary"}},
                {"row": {"model_name": "Claude Opus 5.6 (Medium)", "rating": 1495, "rank": 17, "vote_count": 4625, "leaderboard_publish_date": "2026-12-28", "organization": "anthropic", "license": "Proprietary"}},
                {"row": {"model_name": "Floor", "rating": 1430, "rank": 100, "vote_count": 1000, "leaderboard_publish_date": "2026-12-28", "organization": "x", "license": "MIT"}},
            ]),
            "webdev:overall": normalize_board_rows([
                {"row": {"model_name": "Claude Opus 5.6 (Max)", "rating": 1914, "rank": 2, "vote_count": 1844, "leaderboard_publish_date": "2026-12-29", "organization": "anthropic", "license": "Proprietary"}},
                {"row": {"model_name": "Floor", "rating": 1500, "rank": 100, "vote_count": 800, "leaderboard_publish_date": "2026-12-29", "organization": "x", "license": "MIT"}},
            ]),
            "agent:overall": normalize_board_rows([
                {"row": {"model_name": "Claude Opus 5.6 (High)", "score": 0.280, "rank": 4, "session_count": 17658, "leaderboard_publish_date": "2026-12-28", "organization": "anthropic", "license": "Proprietary"}},
                {"row": {"model_name": "Floor", "score": 0.01, "rank": 100, "session_count": 1000, "leaderboard_publish_date": "2026-12-28", "organization": "x", "license": "MIT"}},
            ], is_agent=True),
        }

        opus = {
            "id": "claude-opus-5-6",
            "supports_vision": 1,
            "input_price": 4.0,
            "output_price": 20.0,
            "openrouter_matched_id": "anthropic/claude-opus-5.6",
            "external_benchmarks": {
                "math_science": {"score": 95.0, "test_name": "GPQA Diamond & AA Index v5.1", "raw_result": "GPQA ~93.4%"},
                "vision_pdf": {"score": 93.8, "test_name": "MMMU-Pro 多模态推理评测", "raw_result": "实测 88.8%"},
            },
        }
        res = synthesize_model_scores(
            opus,
            boards,
            ["Claude Opus 5.6 (Max)", "Claude Opus 5.6 (High)", "Claude Opus 5.6 (Medium)"],
        )
        self.assertIsNotNone(res)
        # 所有 6 个维度和 10 项功能必须全部有完整数值可参与排名，无任何 None 空洞
        for k, v in res["dimensions"].items():
            self.assertIsNotNone(v, f"dimension {k} should not be None")
        for k, v in res["features"].items():
            self.assertIsNotNone(v, f"feature {k} should not be None")

        # 已上盲测项标 live，未上盲测项必须标 external_bench 并指明具体测试集名称，价格项标 api_price 且不计入盲测项数
        self.assertEqual(res["evidence"]["frontend_ui"]["source"], "live")
        self.assertEqual(res["evidence"]["frontend_ui"]["matched_variant"], "Claude Opus 5.6 (Max)")
        self.assertEqual(res["evidence"]["math_science"]["source"], "external_bench")
        self.assertEqual(res["evidence"]["math_science"]["board"], "GPQA Diamond & AA Index v5.1")
        self.assertEqual(res["evidence"]["vision_pdf"]["source"], "external_bench")
        self.assertEqual(res["evidence"]["vision_pdf"]["board"], "MMMU-Pro 多模态推理评测")
        self.assertEqual(res["evidence"]["speed_cost"]["source"], "api_price")
        self.assertEqual(res["evidence"]["dim_efficiency"]["source"], "api_price")
        self.assertEqual(len(BLIND_FEATURE_KEYS), 9)
        # 本测试仅有 frontend_ui 与 agent_tools 2 项 LMArena 盲测，不含 speed_cost
        self.assertEqual(res["verified_count"], 2)
        self.assertTrue(len(res["evidence"]["_ext_sources"]) >= 2)

    def test_openrouter_and_official_domestic_pricing(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db = RadarDB(db_path=Path(tmp) / "test_v4.db")
            collector = AutoCollector(db)
            fake_payload = {
                "data": [
                    {"id": "deepseek/deepseek-v4-pro:batch", "name": "Batch", "context_length": 1048576, "pricing": {"prompt": "0.00000005", "completion": "0.00000015"}, "created": 100},
                    {"id": "deepseek/deepseek-v4-pro-0813", "name": "DeepSeek V4 Pro", "context_length": 1048576, "pricing": {"prompt": "0.00000132", "completion": "0.00000396"}, "created": 101},
                ]
            }
            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.raise_for_status.return_value = None
            mock_resp.json.return_value = fake_payload
            with patch("collector.requests.get", return_value=mock_resp):
                _, updated = collector.fetch_openrouter_models("https://openrouter.ai/api/v1/models", "OpenRouter")

            self.assertEqual(updated, 1)
            models = {m["id"]: m for m in db.get_all_models()}
            self.assertAlmostEqual(models["deepseek-v4-pro"]["input_price"], 1.32, places=2)
            self.assertEqual(models["deepseek-v4-pro"]["evidence"]["speed_cost"]["source"], "api_price")
            self.assertEqual(models["deepseek-v4-pro"]["verified_count"], 0)
            # 未上架 OpenRouter 的国产模型保留厂商官方定价与定价来源说明
            self.assertAlmostEqual(models["dola-seed-2-0-pro"]["input_price"], 0.44, places=2)
            self.assertIn("火山引擎", models["dola-seed-2-0-pro"]["price_source"])

            # Kimi K3 ($3/$15) 与 Kimi K3.1 Pro ($2/$10) + 其余 4 款价差 >30% 模型锁定厂商官网价并附来源链接与核实日期，OpenRouter 同步不得覆盖
            fake_locked_payload = {
                "data": [
                    {"id": "moonshotai/kimi-k3", "name": "Kimi K3", "context_length": 1048576, "pricing": {"prompt": "0.000000192", "completion": "0.0000159"}, "created": 102},
                    {"id": "moonshotai/kimi-k3.1-pro", "name": "Kimi K3.1 Pro", "context_length": 1048576, "pricing": {"prompt": "0.0000003", "completion": "0.000008"}, "created": 103},
                    {"id": "deepseek/deepseek-v4.1-flash-1214", "name": "DS Flash", "context_length": 1048576, "pricing": {"prompt": "0.00000015", "completion": "0.0000006"}, "created": 104},
                    {"id": "qwen/qwen4-35b-a3b", "name": "Qwen 35B", "context_length": 1048576, "pricing": {"prompt": "0.00000002", "completion": "0.00000015"}, "created": 105},
                    {"id": "tencent/hy4", "name": "Hy4", "context_length": 1048576, "pricing": {"prompt": "0.000000417", "completion": "0.0000012505"}, "created": 106},
                    {"id": "tencent/hy4.1-flash", "name": "Hy4.1 Flash", "context_length": 1048576, "pricing": {"prompt": "0.000000035", "completion": "0.0000001405"}, "created": 107},
                ]
            }
            mock_resp.json.return_value = fake_locked_payload
            with patch("collector.requests.get", return_value=mock_resp):
                _, updated_locked = collector.fetch_openrouter_models("https://openrouter.ai/api/v1/models", "OpenRouter")
            self.assertEqual(updated_locked, 0)
            models_after = {m["id"]: m for m in db.get_all_models()}
            expected_locked = {
                "kimi-k3": (3.0, 15.0),
                "kimi-k3-1-pro": (2.0, 10.0),
                "deepseek-v4-1-flash": (0.30, 1.20),
                "qwen4-35b-a3b": (0.06, 0.36),
                "tencent-hy4": (0.834, 2.501),
                "tencent-hy4-1-flash": (0.070, 0.281),
            }
            for mid, (exp_in, exp_out) in expected_locked.items():
                self.assertEqual(models_after[mid]["input_price"], exp_in)
                self.assertEqual(models_after[mid]["output_price"], exp_out)
                self.assertIn("厂商官网价", models_after[mid]["price_source"])
                self.assertTrue(models_after[mid]["price_source_url"].startswith("https://"))
                self.assertEqual(models_after[mid]["price_verified_date"], "2027-01-02")
            self.assertIn("平峰半价", models_after["deepseek-v4-1-flash"]["price_source"])

            # 定期检查：偏差 >30% 时返回警告，<=30% 时无警告
            from collector import check_openrouter_price_drift
            self.assertIsNone(check_openrouter_price_drift("gpt-6-2-sol", "GPT-6.2 Sol", 2.0, 10.0))
            self.assertIsNone(check_openrouter_price_drift("mistral-5-flash", "Mistral 5 Flash", 0.168, 0.48))  # -20% <= 30%
            warn_msg = check_openrouter_price_drift("gpt-6-2-sol", "GPT-6.2 Sol", 1.0, 10.0)  # -50% > 30%
            self.assertIsNotNone(warn_msg)
            self.assertIn("未自动改价", warn_msg)

            # MAI-Code-2.1 标记“价格未公开”，其他榜单保持 72.0 默认值，不参与高性价比榜快照排名
            self.assertIsNone(models_after["mai-code-2-1"]["input_price"])
            self.assertEqual(models_after["mai-code-2-1"]["price_source"], "价格未公开")
            from rank_history import build_ranking_snapshot
            from seed_data import PRESETS
            snap = build_ranking_snapshot(list(models_after.values()), PRESETS, score_date="2026-12-29")
            self.assertIn("mai-code-2-1", snap["presets"]["balanced"]["ranks"])
            self.assertNotIn("mai-code-2-1", snap["presets"]["value"]["ranks"])

    def test_cost_score_and_rss_security(self) -> None:
        self.assertGreater(compute_cost_score(0.15, 0.60), compute_cost_score(4.0, 20.0))
        rss = """<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0"><channel><title>测试</title>
          <item><title>MiniMax-M4 新动态</title><link>https://example.org/m</link><description>测试</description></item>
        </channel></rss>""".encode("utf-8")
        self.assertEqual(len(parse_rss_bytes(rss, "源")), 1)
        self.assertIn("MiniMax", classify_and_tag("MiniMax-M4 发布", "")[1])
        self.assertFalse(validate_external_url("http://127.0.0.1/rss")[0])

    def test_static_public_snapshot_export_and_relative_assets(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            out_json = tmp_dir / "bootstrap.json"
            payload = export_static_snapshot(
                db_path=tmp_dir / "static_test.db",
                output_path=out_json,
                history_dir=tmp_dir / "history",
                skip_collect=True,
                cloud_interval_minutes=30,
            )
            self.assertTrue(out_json.is_file())
            self.assertTrue(payload["static_mode"])
            self.assertEqual(payload["settings"]["auto_interval_minutes"], 30)
            self.assertEqual(len(payload["models"]), 43)
            self.assertTrue(payload["public_info"]["public_url"].startswith("https://"))
            mb = payload.get("media_boards") or {}
            self.assertNotIn("webdev", mb, "webdev should not be in video/image media_boards")
            for req_cat in ("text_to_video", "image_to_video", "text_to_image", "image_edit", "video_edit"):
                self.assertIn(req_cat, mb, f"Missing media board {req_cat}")
                items = mb[req_cat].get("items") or []
                self.assertTrue(len(items) > 0, f"Empty media board {req_cat}")
                for it in items:
                    self.assertFalse(it["vendor"].islower(), f"Unmapped lowercase vendor {it['vendor']} in {req_cat}")
                    if "happyhorse" in it["name"].lower():
                        self.assertEqual(it["vendor_en"], "Alibaba")
                        self.assertEqual(it["region"], "国内")
                    if "hidream" in it["name"].lower():
                        self.assertEqual(it["vendor_en"], "HiDream.ai")
                        self.assertEqual(it["region"], "国内")

        index_html = (BASE_DIR / "static" / "index.html").read_text(encoding="utf-8")
        self.assertIn('href="./styles.css', index_html)
        self.assertIn('src="./i18n.js', index_html)
        self.assertIn('src="./app.js', index_html)
        self.assertTrue((BASE_DIR / "static" / "i18n.js").is_file())
        for m in INITIAL_MODELS:
            blob = " ".join([m.get("tagline", ""), *m.get("pros", []), *m.get("cons", [])])
            self.assertNotIn("10/10", blob, f"{m['id']} still contains hardcoded 10/10")
            self.assertNotIn("9/10", blob, f"{m['id']} still contains hardcoded 9/10")

    def test_news_relevance_summary_cleanup_and_429_retry(self) -> None:
        self.assertFalse(is_ai_llm_relevant("深入解析 Honeycomb 从 Lambda 函数向托管实例的转型", "云原生迁移实践", "InfoQ 中文技术与AI"))
        self.assertTrue(is_ai_llm_relevant("DeepSeek-V4.1-Flash 发布新版本", "推理能力提升", "InfoQ 中文技术与AI"))
        self.assertTrue(is_ai_llm_relevant("榜单已支持双层权威溯源", "说明", "AI大模型雷达 · 站内公告", "站内公告"))
        self.assertEqual(clean_summary_text("点击查看原文>"), "")
        self.assertEqual(clean_summary_text("大模型最新进展 点击查看原文>"), "大模型最新进展")

        resp_429 = MagicMock()
        resp_429.status_code = 429
        resp_429.headers = {"Retry-After": "1"}
        resp_ok = MagicMock()
        resp_ok.status_code = 200
        resp_ok.raise_for_status.return_value = None
        with patch("collector.requests.get", side_effect=[resp_429, resp_ok]) as mock_get, patch("collector.time.sleep") as mock_sleep:
            got = fetch_with_429_retry("https://example.org/api", max_retries=2, base_delay=1.0)
            self.assertIs(got, resp_ok)
            self.assertEqual(mock_get.call_count, 2)
            mock_sleep.assert_called_once()

    def test_text_only_models_multimodal_baseline_50(self) -> None:
        import json

        text_only_ids = []
        for m in INITIAL_MODELS:
            if not m.get("supports_vision", True):
                text_only_ids.append(m["id"])
                arena_names = m.get("arena_names") or [m["name"]]
                mock_boards = {
                    "text_style_control:overall": normalize_board_rows([
                        {"row": {"model_name": arena_names[0], "rating": 1460, "rank": 20, "vote_count": 2000, "leaderboard_publish_date": "2026-12-28", "organization": "x", "license": "MIT"}},
                        {"row": {"model_name": "Floor", "rating": 1400, "rank": 100, "vote_count": 1000, "leaderboard_publish_date": "2026-12-28", "organization": "x", "license": "MIT"}},
                    ]),
                }
                res = synthesize_model_scores(m, mock_boards, arena_names)
                self.assertIsNotNone(res, f"{m['id']} synthesize_model_scores returned None")
                self.assertEqual(res["dimensions"]["multimodal"], 50.0, f"{m['id']} supports_vision=0 must have multimodal=50.0")
                self.assertEqual(res["features"]["vision_pdf"], 50.0, f"{m['id']} supports_vision=0 must have vision_pdf=50.0")
                self.assertEqual(res["evidence"]["dim_multimodal"]["source"], "unsupported", f"{m['id']} must mark dim_multimodal unsupported")
        self.assertIn("ernie-5-5-flash", text_only_ids)

        # 即使外部基准误填了 vision_pdf，只要 supports_vision=0 也必须强制按基线 50 分计
        fake_text_only = {
            "id": "fake-text-only",
            "supports_vision": 0,
            "external_benchmarks": {
                "code_debug": {"score": 80.0, "test_name": "LiveCodeBench", "raw_result": "80"},
                "vision_pdf": {"score": 92.0, "test_name": "OCRBench", "raw_result": "92"},
            },
        }
        fake_res = synthesize_model_scores(fake_text_only, {}, [])
        self.assertIsNotNone(fake_res)
        self.assertEqual(fake_res["dimensions"]["multimodal"], 50.0)
        self.assertEqual(fake_res["evidence"]["dim_multimodal"]["source"], "unsupported")

        bootstrap_path = BASE_DIR / "static" / "data" / "bootstrap.json"
        if bootstrap_path.is_file():
            payload = json.loads(bootstrap_path.read_text(encoding="utf-8"))
            for m in payload.get("models", []):
                if not m.get("supports_vision", True):
                    mm = (m.get("dimensions") or {}).get("multimodal")
                    self.assertEqual(mm, 50.0, f"bootstrap.json: {m.get('id')} has supports_vision=0 but multimodal={mm}")

    def test_rank_history_changes_and_retention(self) -> None:
        from rank_history import (
            RANKING_RULE_VERSION,
            build_ranking_snapshot,
            compute_rank_changes,
            find_previous_snapshot,
            save_daily_snapshot,
        )

        presets = [
            {"id": "balanced", "weights": {"reasoning": 25, "coding": 25, "agent": 15, "multimodal": 15, "language": 10, "efficiency": 10}},
        ]
        prev_models = [
            {"id": "m-a", "dimensions": {"reasoning": 95, "coding": 95, "agent": 95, "multimodal": 95, "language": 95, "efficiency": 70}},
            {"id": "m-b", "dimensions": {"reasoning": 90, "coding": 90, "agent": 90, "multimodal": 90, "language": 90, "efficiency": 70}},
            {"id": "m-c", "dimensions": {"reasoning": 85, "coding": 85, "agent": 85, "multimodal": 85, "language": 85, "efficiency": 70}},
        ]
        curr_models = [
            {"id": "m-c", "dimensions": {"reasoning": 98, "coding": 98, "agent": 98, "multimodal": 98, "language": 98, "efficiency": 70}},
            {"id": "m-a", "dimensions": {"reasoning": 92, "coding": 92, "agent": 92, "multimodal": 92, "language": 92, "efficiency": 70}},
            {"id": "m-b", "dimensions": {"reasoning": 90, "coding": 90, "agent": 90, "multimodal": 90, "language": 90, "efficiency": 70}},
            {"id": "m-new", "dimensions": {"reasoning": 80, "coding": 80, "agent": 80, "multimodal": 80, "language": 80, "efficiency": 70}},
        ]

        prev_snap = build_ranking_snapshot(prev_models, presets, score_date="2026-12-20", captured_date="2026-12-21", rule_version=RANKING_RULE_VERSION)
        curr_snap = build_ranking_snapshot(curr_models, presets, score_date="2026-12-29", captured_date="2027-01-02", rule_version=RANKING_RULE_VERSION)

        # 1) 升 / 降 / 持平 / 新上榜
        diff_ok = compute_rank_changes(curr_snap, prev_snap)
        self.assertEqual(diff_ok["status"], "ok")
        self.assertEqual(diff_ok["compared_score_date"], "2026-12-20")
        bal = diff_ok["presets"]["balanced"]
        self.assertEqual(bal["m-c"]["status"], "up")
        self.assertEqual(bal["m-c"]["delta"], 2)       # #3 -> #1
        self.assertEqual(bal["m-a"]["status"], "down")
        self.assertEqual(bal["m-a"]["delta"], -1)      # #1 -> #2
        self.assertEqual(bal["m-b"]["status"], "down")
        self.assertEqual(bal["m-b"]["delta"], -1)      # #2 -> #3
        self.assertEqual(bal["m-new"]["status"], "new")
        self.assertIsNone(bal["m-new"]["delta"])

        # 2) 无历史
        diff_none = compute_rank_changes(curr_snap, None)
        self.assertEqual(diff_none["status"], "no_history")
        self.assertEqual(diff_none["presets"], {})

        # 3) 规则变更不比较，返回 rule_updated
        old_rule_snap = build_ranking_snapshot(prev_models, presets, score_date="2026-12-20", captured_date="2026-12-21", rule_version="legacy-v0")
        diff_rule = compute_rank_changes(curr_snap, old_rule_snap)
        self.assertEqual(diff_rule["status"], "rule_updated")
        self.assertEqual(diff_rule["presets"], {})

        # 4) 语义去重（无变化不写新文件）+ 同日变化覆盖 + 保留 90 天且保护最近早于当前评分日期的基准快照
        with tempfile.TemporaryDirectory() as tmp:
            hdir = Path(tmp)
            oldest = build_ranking_snapshot(prev_models, presets, score_date="2026-07-01", captured_date="2026-07-01")
            ancient_baseline = build_ranking_snapshot(prev_models, presets, score_date="2026-08-15", captured_date="2026-08-15")
            self.assertIsNotNone(save_daily_snapshot(oldest, hdir, keep_days=90))
            self.assertIsNotNone(save_daily_snapshot(ancient_baseline, hdir, keep_days=90))

            # 即使超过 90 天，最近一个早于当前 score_date (2026-12-29) 的基准快照 2026-08-15.json 必须保留，更早的 2026-07-01.json 被清理
            self.assertIsNotNone(save_daily_snapshot(curr_snap, hdir, keep_days=90))
            files_after_prune = sorted(p.name for p in hdir.iterdir())
            self.assertNotIn("2026-07-01.json", files_after_prune)
            self.assertEqual(files_after_prune, ["2026-08-15.json", "2027-01-02.json"])

            # 仅时间戳（captured_date）变化、排名/分数/规则/评分日期未变时，不应写入新文件
            same_semantic_next_day = build_ranking_snapshot(curr_models, presets, score_date="2026-12-29", captured_date="2027-01-03", rule_version=RANKING_RULE_VERSION)
            self.assertIsNone(save_daily_snapshot(same_semantic_next_day, hdir, keep_days=90))
            self.assertEqual(sorted(p.name for p in hdir.iterdir()), ["2026-08-15.json", "2027-01-02.json"])

            found_prev = find_previous_snapshot(hdir, current_score_date="2026-12-29")
            self.assertIsNotNone(found_prev)
            self.assertEqual(found_prev["score_date"], "2026-08-15")

    def test_i18n_locale_parity_and_english_purity(self) -> None:
        import json
        import re

        from seed_data import PRESETS
        from seed_data_en import (
            SITE_ANNOUNCEMENT_EN,
            enrich_boards_meta_i18n,
            enrich_dimensions_i18n,
            enrich_features_i18n,
            enrich_presets_i18n,
            enrich_source_i18n,
        )

        cjk_re = re.compile(r"[\u4e00-\u9fff]")
        var_re = re.compile(r"\{[a-zA-Z0-9_]+\}")

        def load_locale_js(path: Path) -> dict[str, str]:
            raw = path.read_text(encoding="utf-8")
            m = re.search(r"=\s*(\{.*\})\s*;?\s*$", raw, re.S)
            self.assertIsNotNone(m, f"Cannot parse locale JS object in {path.name}")
            # Remove trailing comma before closing brace if present
            obj_txt = re.sub(r",\s*\}", "\n}", m.group(1))
            return json.loads(obj_txt)

        zh_dict = load_locale_js(BASE_DIR / "static" / "locales" / "zh-CN.js")
        en_dict = load_locale_js(BASE_DIR / "static" / "locales" / "en.js")

        # 1) Both locale files must have identical key sets and matching {placeholder} variables
        self.assertEqual(set(zh_dict.keys()), set(en_dict.keys()), "zh-CN.js and en.js keys must match exactly")
        for k, en_val in en_dict.items():
            self.assertFalse(cjk_re.search(en_val), f"en.js key '{k}' contains Chinese characters: {en_val}")
            self.assertEqual(
                set(var_re.findall(zh_dict[k])),
                set(var_re.findall(en_val)),
                f"Placeholder mismatch for i18n key '{k}'",
            )

        # 2) index.html loads both locale scripts before i18n.js
        index_html = (BASE_DIR / "static" / "index.html").read_text(encoding="utf-8")
        self.assertIn("./locales/zh-CN.js", index_html)
        self.assertIn("./locales/en.js", index_html)
        self.assertLess(index_html.index("./locales/en.js"), index_html.index("./i18n.js"))

        # 3) Python-side bilingual metadata for all 43 models, dimensions, features, presets, boards, sources, and site notice
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            payload = export_static_snapshot(
                db_path=tmp_dir / "i18n_test.db",
                output_path=tmp_dir / "bootstrap.json",
                history_dir=tmp_dir / "history",
                skip_collect=True,
                cloud_interval_minutes=30,
            )
            self.assertEqual(len(payload["models"]), 43)
            for m in payload["models"]:
                for field in ("name_en", "vendor_en", "region_en", "license_type_en", "license_name_en", "tagline_en", "best_for_en", "price_source_en"):
                    val = m.get(field, "")
                    self.assertTrue(val, f"Model {m['id']} missing {field}")
                    self.assertFalse(cjk_re.search(val), f"Model {m['id']} {field} contains Chinese: {val}")
                for list_field in ("pros_en", "cons_en"):
                    items = m.get(list_field) or []
                    self.assertTrue(len(items) > 0, f"Model {m['id']} missing {list_field}")
                    for item in items:
                        self.assertFalse(cjk_re.search(item), f"Model {m['id']} {list_field} contains Chinese: {item}")
                ev = m.get("evidence") or {}
                for ek, eval_obj in ev.items():
                    if isinstance(eval_obj, dict):
                        for sf in ("board_en", "detail_en"):
                            sv = eval_obj.get(sf, "")
                            self.assertFalse(cjk_re.search(sv), f"Model {m['id']} evidence.{ek}.{sf} contains Chinese: {sv}")
            for n in payload.get("news", []):
                self.assertIn(n.get("article_lang"), ("zh", "en", "bilingual"))

        for d in enrich_dimensions_i18n(DIMENSIONS):
            for f in ("name_en", "short_en", "board_hint_en"):
                self.assertFalse(cjk_re.search(d[f]), f"Dimension {d['key']} {f} contains Chinese")
        for ft in enrich_features_i18n(FEATURES):
            self.assertFalse(cjk_re.search(ft["name_en"]), f"Feature {ft['key']} name_en contains Chinese")
        for pr in enrich_presets_i18n(PRESETS):
            self.assertFalse(cjk_re.search(pr["name_en"]), f"Preset {pr['id']} name_en contains Chinese")
            self.assertFalse(cjk_re.search(pr["desc_en"]), f"Preset {pr['id']} desc_en contains Chinese")
        for b in enrich_boards_meta_i18n(LMARENA_BOARDS_META):
            self.assertFalse(cjk_re.search(b["name_en"]), f"Board {b['id']} name_en contains Chinese")
        self.assertFalse(cjk_re.search(SITE_ANNOUNCEMENT_EN["title_en"]))
        self.assertFalse(cjk_re.search(SITE_ANNOUNCEMENT_EN["summary_en"]))
        src_en = enrich_source_i18n({"id": "lmarena-hf", "name": "LMArena 14子榜"})
        self.assertFalse(cjk_re.search(src_en["name_en"]))


if __name__ == "__main__":
    unittest.main()
