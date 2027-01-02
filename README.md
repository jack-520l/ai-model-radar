# AI大模型实时雷达（免费公开网站 + 本地双模式版）

一个整洁直观、数据可在线核验、支持 **云端 24 小时自动收集全网信息** 的 AI 大模型排行榜与横向对比网站。

- 🌐 **免费永久公开网站**：https://jack-520l.github.io/ai-model-radar/
- ⚙️ **云端自动更新机制**：通过 **GitHub Pages + GitHub Actions** 免费托管，每 30 分钟在云端自动抓取 LMArena 14 个官方去水分盲测子榜（Style Control / WebDev / Agent）、OpenRouter 标准定价 API 以及国内外 8 大 AI 科技资讯与开源趋势源；访客点击右上角 **「同步」** 还可在浏览器端直接拉取实时公开接口更新。

## 数据真实性与透明标注原则

1. **第一优先级（绿色「官方盲测」标签）**：直接同步 LMArena 官方 `Style Control` 去格式水分主榜、WebDev 与 Agent 共 14 个子榜数据，同型号匹配最高已放榜思考档位并附带 Hugging Face 原始 JSON 一键核验链接。
2. **第二优先级（琥珀色「无官方盲测数据 · 采用 XX 测试」标签）**：对于刚发布或暂未进入部分 LMArena 子榜的模型，依然完整参与排名，并在具体能力项旁明确标出补充采用的权威公开评测集名称（如 `GPQA Diamond`、`MMMU-Pro`、`DocVQA`、`Terminal-Bench`、`DeepSWE`、`SuperCLUE`、`火山引擎 / 百度千帆官方定价` 等）。

## 本地运行（可选）

如果希望在本机或局域网内独立运行后端服务并添加私有 RSS 订阅源：

```powershell
pip install -r requirements.txt
python server.py --host 0.0.0.0 --port 8765
```

或者在 Windows 下直接双击 `启动AI大模型雷达.bat`。

## 协作与推送注意

GitHub Actions 会在排名、分数、规则版本或评分数据日期发生变化时自动向 `main` 分支写入每日历史快照（`history/snapshots/YYYY-MM-DD.json`）。因此**本地推送代码前请先执行**：

```bash
git pull --rebase
```
