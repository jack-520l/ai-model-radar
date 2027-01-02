# -*- coding: utf-8 -*-
"""AI大模型实时雷达 V4 —— 支持全网卡 0.0.0.0 手机/局域网多端访问的 HTTP 服务入口"""

from __future__ import annotations

import argparse
import json
import mimetypes
import socket
import sys
import threading
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

from collector import AutoCollector, validate_external_url
from database import RadarDB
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

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/json", ".json")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")

PUBLIC_SITE_INFO = {
    "public_url": "https://jack-520l.github.io/ai-model-radar/",
    "repo_url": "https://github.com/jack-520l/ai-model-radar",
    "actions_url": "https://github.com/jack-520l/ai-model-radar/actions",
    "host_provider": "GitHub Pages + GitHub Actions 免费云端托管",
}


def detect_lan_urls(port: int) -> dict[str, Any]:
    """自动探测当前电脑在 Wi-Fi / 局域网中的真实 IP，方便手机浏览器直接访问。"""
    ips: list[str] = []
    # 优先通过默认路由出口网卡探测活动局域网 IP（无需真正发包）
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("8.8.8.8", 80))
            primary_ip = s.getsockname()[0]
            if primary_ip and not primary_ip.startswith(("127.", "169.254.")):
                ips.append(primary_ip)
        finally:
            s.close()
    except OSError:
        pass

    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if ip.startswith(("127.", "169.254.")):
                continue
            if ip not in ips:
                ips.append(ip)
    except OSError:
        pass

    # 若已有真实 192.168.* 或 10.* 网卡 IP，把常见的 WSL/虚拟网卡 172.16-31.* 排在后面
    ips.sort(key=lambda x: 0 if x.startswith(("192.168.", "10.")) else 1)
    lan_urls = [f"http://{ip}:{port}" for ip in ips]
    return {
        "port": port,
        "local_url": f"http://127.0.0.1:{port}",
        "primary_lan_url": lan_urls[0] if lan_urls else f"http://127.0.0.1:{port}",
        "lan_urls": lan_urls,
    }


def build_summary_stats(db: RadarDB) -> dict[str, Any]:
    models = db.get_all_models()
    sources = db.get_sources()
    enabled_sources = [s for s in sources if s["enabled"]]
    ok_sources = [s for s in enabled_sources if s["last_status"] == "ok"]
    return {
        "model_count": len(models),
        "news_count": db.get_news_count(),
        "source_total": len(enabled_sources),
        "source_ok": len(ok_sources),
        "open_weight_count": sum(1 for m in models if m["license_type"] == "开源权重"),
    }


def make_handler(db: RadarDB, collector: AutoCollector, port: int):
    class RadarRequestHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: Any) -> None:
            if args and str(args[1]).startswith(("4", "5")):
                sys.stderr.write(f"[HTTP] {self.address_string()} - {format % args}\n")

        def _send_json(self, payload: dict[str, Any], status: int = HTTPStatus.OK) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
            self.end_headers()
            self.wfile.write(body)

        def _read_json_body(self) -> dict[str, Any]:
            length = int(self.headers.get("Content-Length") or 0)
            if length <= 0:
                return {}
            if length > 256 * 1024:
                raise ValueError("请求体过大")
            raw = self.rfile.read(length).decode("utf-8")
            return json.loads(raw) if raw.strip() else {}

        def _serve_static(self, rel_path: str) -> None:
            clean = unquote(rel_path).lstrip("/")
            if not clean:
                clean = "index.html"
            target = (STATIC_DIR / clean).resolve()
            if not str(target).startswith(str(STATIC_DIR.resolve())) or not target.is_file():
                self._send_json({"error": "未找到请求的页面或资源"}, HTTPStatus.NOT_FOUND)
                return

            content = target.read_bytes()
            mime, _ = mimetypes.guess_type(str(target))
            content_type = mime or "application/octet-stream"
            if content_type.startswith(("text/", "application/javascript", "application/json")):
                content_type = f"{content_type}; charset=utf-8"

            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(content)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(content)

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            path = parsed.path
            qs = parse_qs(parsed.query)

            if path == "/api/bootstrap":
                models_out = db.get_all_models()
                score_dates = [m.get("arena_publish_date") for m in models_out if m.get("arena_publish_date")]
                latest_score_date = max(score_dates) if score_dates else ""
                sync_state = collector.get_sync_state()
                rank_changes = record_and_compute_rank_changes(
                    models_out,
                    PRESETS,
                    score_date=latest_score_date,
                    history_dir=DEFAULT_HISTORY_DIR,
                    save_snapshot=False,
                )
                self._send_json(
                    {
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
                        "settings": db.get_settings(),
                        "sync_state": sync_state,
                        "data_timestamps": {
                            "score_date": latest_score_date,
                            "live_updated_at": sync_state.get("last_sync_at") or "",
                        },
                        "rank_changes": rank_changes,
                        "summary_stats": build_summary_stats(db),
                        "access_info": detect_lan_urls(port),
                        "public_info": PUBLIC_SITE_INFO,
                    }
                )
                return

            if path == "/api/news":
                category = qs.get("category", [None])[0]
                tag = qs.get("tag", [None])[0]
                q = qs.get("q", [None])[0]
                try:
                    limit = int(qs.get("limit", ["120"])[0])
                except ValueError:
                    limit = 120
                items = db.get_news(category=category, tag=tag, query=q, limit=limit)
                self._send_json({"items": items, "total": len(items)})
                return

            if path == "/api/status":
                self._send_json(
                    {
                        "sync_state": collector.get_sync_state(),
                        "sources": db.get_sources(),
                        "logs": db.get_recent_logs(24),
                        "summary_stats": build_summary_stats(db),
                        "settings": db.get_settings(),
                    }
                )
                return

            if path.startswith("/api/"):
                self._send_json({"error": "未知接口路径"}, HTTPStatus.NOT_FOUND)
                return

            self._serve_static(path)

        def do_POST(self) -> None:
            parsed = urlparse(self.path)
            path = parsed.path
            try:
                body = self._read_json_body()
            except (ValueError, json.JSONDecodeError) as exc:
                self._send_json({"error": f"无效的 JSON 请求：{exc}"}, HTTPStatus.BAD_REQUEST)
                return

            if path == "/api/collect":
                started = collector.trigger_async()
                self._send_json(
                    {
                        "started": started,
                        "message": "已开始后台全源自动采集" if started else "正在采集中，请稍候",
                        "sync_state": collector.get_sync_state(),
                    }
                )
                return

            if path == "/api/sources":
                name = str(body.get("name") or "").strip()
                url = str(body.get("url") or "").strip()
                hint = str(body.get("category_hint") or "行业动态").strip()
                if not name:
                    self._send_json({"error": "请填写订阅源名称"}, HTTPStatus.BAD_REQUEST)
                    return
                ok, reason = validate_external_url(url)
                if not ok:
                    self._send_json({"error": reason}, HTTPStatus.BAD_REQUEST)
                    return
                src = db.add_custom_source(name, url, category_hint=hint)
                threading.Thread(target=collector.run_single_source, args=(src,), daemon=True).start()
                self._send_json(
                    {
                        "source": src,
                        "sources": db.get_sources(),
                        "message": "已添加订阅源并开始后台测试抓取",
                    },
                    HTTPStatus.CREATED,
                )
                return

            if path == "/api/sources/toggle":
                source_id = str(body.get("id") or "").strip()
                enabled = bool(body.get("enabled"))
                updated = db.toggle_source(source_id, enabled)
                if not updated:
                    self._send_json({"error": "未找到指定的数据源"}, HTTPStatus.NOT_FOUND)
                    return
                self._send_json({"source": updated, "sources": db.get_sources()})
                return

            if path == "/api/settings":
                try:
                    interval = int(body.get("auto_interval_minutes", 15))
                    settings = db.update_settings(interval)
                except (TypeError, ValueError) as exc:
                    self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
                    return
                self._send_json({"settings": settings, "message": f"自动采集周期已更新为每 {settings['auto_interval_minutes']} 分钟"})
                return

            self._send_json({"error": "未知接口路径"}, HTTPStatus.NOT_FOUND)

    return RadarRequestHandler


def create_server(host: str = "0.0.0.0", port: int = 8765, db_path: str | Path | None = None, start_scheduler: bool = True):
    db = RadarDB(db_path=db_path)
    collector = AutoCollector(db)
    handler = make_handler(db, collector, port)
    server = ThreadingHTTPServer((host, port), handler)
    if start_scheduler:
        collector.start_scheduler()
    return server, db, collector


def main() -> None:
    parser = argparse.ArgumentParser(description="AI大模型实时雷达 V4")
    parser.add_argument("--host", default="0.0.0.0", help="监听地址，默认 0.0.0.0（支持本机与同 Wi-Fi 手机/电脑访问）")
    parser.add_argument("--port", type=int, default=8765, help="监听端口，默认 8765")
    args = parser.parse_args()

    server, _, collector = create_server(host=args.host, port=args.port, start_scheduler=True)
    access = detect_lan_urls(args.port)
    print(f"AI大模型实时雷达已启动（本机访问）：{access['local_url']}", flush=True)
    if access["lan_urls"]:
        print(f"手机/同 Wi-Fi 局域网访问：{access['primary_lan_url']}", flush=True)
    print("后台自动采集线程已就绪（按 Ctrl+C 停止）", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n正在优雅停止服务...", flush=True)
    finally:
        collector.stop_scheduler()
        server.server_close()


if __name__ == "__main__":
    main()
