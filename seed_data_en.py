# -*- coding: utf-8 -*-
"""AI大模型雷达 — Python 侧中英双语元数据（官方英文名、厂商名、优势/短板、适用场景、评测溯源与站内公告）"""

from __future__ import annotations

import re
from typing import Any

VENDOR_EN: dict[str, str] = {
    "OpenAI": "OpenAI",
    "Google": "Google",
    "Anthropic": "Anthropic",
    "Meta": "Meta",
    "xAI": "xAI",
    "Mistral": "Mistral",
    "Microsoft AI": "Microsoft AI",
    "DeepSeek": "DeepSeek",
    "MiniMax": "MiniMax",
    "月之暗面": "Moonshot AI",
    "阿里巴巴": "Alibaba",
    "智谱 AI": "Zhipu AI",
    "字节跳动": "ByteDance",
    "百度文心": "Baidu",
    "腾讯": "Tencent",
    "小米": "Xiaomi",
    "阶跃星辰": "StepFun",
}

REGION_EN: dict[str, str] = {
    "国内": "China",
    "海外": "International",
}

LICENSE_TYPE_EN: dict[str, str] = {
    "闭源商业": "Proprietary",
    "开源权重": "Open Weights",
}

DIMENSIONS_EN: dict[str, dict[str, str]] = {
    "reasoning": {
        "name_en": "Math & Reasoning",
        "short_en": "Reasoning",
        "desc_en": "Prioritizes LMArena Math & Hard Prompts blind tests; falls back to GPQA Diamond / LiveBench with explicit source labels.",
        "board_hint_en": "LMArena math/hard first · GPQA/LiveBench fallback",
    },
    "coding": {
        "name_en": "Coding & WebDev",
        "short_en": "Coding",
        "desc_en": "Prioritizes LMArena WebDev & Coding blind tests; falls back to SWE-bench Verified / DeepSWE / Terminal-Bench.",
        "board_hint_en": "WebDev/coding first · SWE-bench/TB fallback",
    },
    "agent": {
        "name_en": "Agent & Tool Use",
        "short_en": "Agent",
        "desc_en": "Prioritizes LMArena Agent real-task leaderboard; falls back to Terminal-Bench / OSWorld / SuperCLUE-Agent.",
        "board_hint_en": "Agent board first · Terminal-Bench/OSWorld fallback",
    },
    "multimodal": {
        "name_en": "Vision & Documents",
        "short_en": "Multimodal",
        "desc_en": "Prioritizes Style Control Vision & Document PDF boards; falls back to MMMU-Pro / DocVQA / OCRBench (text-only models use 50 baseline).",
        "board_hint_en": "Vision/Document first · MMMU-Pro/DocVQA fallback",
    },
    "language": {
        "name_en": "Writing & Language",
        "short_en": "Writing",
        "desc_en": "Prioritizes Chinese, Creative Writing, and Instruction Following boards; falls back to SuperCLUE / OpenCompass / IFEval.",
        "board_hint_en": "Chinese/Writing first · SuperCLUE/IFEval fallback",
    },
    "efficiency": {
        "name_en": "Pricing & Value",
        "short_en": "Value",
        "desc_en": "Prioritizes OpenRouter standard non-discounted API pricing; falls back to official vendor cloud pricing.",
        "board_hint_en": "OpenRouter standard API first · vendor pricing fallback",
    },
}

FEATURES_EN: dict[str, dict[str, str]] = {
    "code_debug": {"name_en": "Code Generation & Debugging", "desc_en": "LMArena coding first / SWE-bench & DeepSWE fallback"},
    "frontend_ui": {"name_en": "Frontend & UI Engineering", "desc_en": "LMArena webdev first / LiveBench Coding fallback"},
    "math_science": {"name_en": "Math & Scientific Reasoning", "desc_en": "LMArena math first / GPQA Diamond & AIME fallback"},
    "long_context": {"name_en": "Long Context & Queries", "desc_en": "LMArena longer_query first / LongBench & RULER fallback"},
    "vision_pdf": {"name_en": "Image, Chart & PDF Understanding", "desc_en": "LMArena vision/document first / MMMU-Pro & DocVQA fallback"},
    "agent_tools": {"name_en": "Autonomous Agent & Tool Calling", "desc_en": "LMArena agent first / Terminal-Bench & OSWorld fallback"},
    "zh_writing": {"name_en": "Chinese Writing & Expression", "desc_en": "LMArena chinese/writing first / SuperCLUE fallback"},
    "translation": {"name_en": "Multilingual & Non-English", "desc_en": "LMArena non_english first / MMMLU fallback"},
    "json_instruct": {"name_en": "Instruction Following & Formatting", "desc_en": "LMArena instruction_following first / IFEval fallback"},
    "speed_cost": {"name_en": "API Cost Efficiency", "desc_en": "OpenRouter standard pricing first / official vendor pricing fallback"},
}

PRESETS_EN: dict[str, dict[str, str]] = {
    "balanced": {
        "name_en": "Overall",
        "desc_en": "All 43 models ranked together using Arena blind tests first and labeled public benchmarks for missing items.",
    },
    "coding": {
        "name_en": "Coding & WebDev",
        "desc_en": "Emphasizes WebDev, Coding blind tests, and SWE-bench / Terminal-Bench engineering scores.",
    },
    "reasoning": {
        "name_en": "Math & Reasoning",
        "desc_en": "Emphasizes Math, Hard Prompts blind tests, and GPQA Diamond scientific reasoning.",
    },
    "multimodal": {
        "name_en": "Vision & Docs",
        "desc_en": "Emphasizes Style Control Vision/Document boards and MMMU-Pro / DocVQA benchmarks.",
    },
    "value": {
        "name_en": "Best Value",
        "desc_en": "Balances core model capability with strong preference for low API pricing.",
    },
}

BOARDS_META_EN: dict[str, str] = {
    "text_style_control:overall": "Overall Text (Style Control)",
    "text_style_control:coding": "Coding (Style Control)",
    "text_style_control:math": "Math (Style Control)",
    "text_style_control:hard_prompts": "Hard Prompts (Style Control)",
    "text_style_control:hard_prompt": "Hard Prompts (Style Control)",
    "text_style_control:chinese": "Chinese (Style Control)",
    "text_style_control:creative_writing": "Creative Writing (Style Control)",
    "text_style_control:instruction_following": "Instruction Following (Style Control)",
    "text_style_control:longer_query": "Longer Queries (Style Control)",
    "text_style_control:non_english": "Non-English (Style Control)",
    "webdev:overall": "WebDev Frontend Arena",
    "vision_style_control:overall": "Vision (Style Control)",
    "document_style_control:overall": "Document PDF (Style Control)",
    "agent:overall": "Autonomous Agent Arena",
    "search_style_control:overall": "Web Search (Style Control)",
}

SOURCES_EN: dict[str, dict[str, str]] = {
    "lmarena-hf": {"name_en": "LMArena Official 14 Sub-boards (Style Control)", "type_en": "LMArena API"},
    "openrouter-api": {"name_en": "OpenRouter Standard Pricing Registry", "type_en": "Pricing API"},
    "qbitai-rss": {"name_en": "QbitAI (Chinese AI News)", "type_en": "RSS Feed"},
    "infoq-cn-rss": {"name_en": "InfoQ China AI & Tech", "type_en": "RSS Feed"},
    "hf-trending": {"name_en": "Hugging Face Trending Open LLMs", "type_en": "HF API"},
    "hn-ai": {"name_en": "Hacker News AI Discussions", "type_en": "HN API"},
    "openai-rss": {"name_en": "OpenAI Official News", "type_en": "RSS Feed"},
    "hf-blog-rss": {"name_en": "Hugging Face Official Blog", "type_en": "RSS Feed"},
}

SITE_ANNOUNCEMENT_EN = {
    "title_en": "Dual-layer verified sourcing live: LMArena blind tests prioritized + labeled public benchmarks",
    "summary_en": "All models participate across every dimension; items without official LMArena blind scores are clearly labeled with the specific public benchmark used (such as GPQA Diamond, MMMU-Pro, DocVQA, or Terminal-Bench).",
    "source_name_en": "AI Model Radar · Site Notice",
}

MODELS_EN: dict[str, dict[str, Any]] = {
    "gpt-6-3-astra-max": {
        "name_en": "GPT-6.3 Astra",
        "tagline_en": "All-around flagship leading LMArena Overall, WebDev, Vision, and Document boards.",
        "pros_en": ["Top-ranked globally across Style Control Overall, WebDev, Vision, and Document boards", "Full coverage across all 9 official LMArena blind-test capabilities"],
        "cons_en": ["API standard pricing sits in the highest flagship tier"],
        "best_for_en": "Mission-critical reasoning, full-stack engineering, multimodal analysis, and complex agents",
    },
    "gemini-4-carbon": {
        "name_en": "Gemini 4 Carbon",
        "tagline_en": "Google's all-around flagship leading overall blind tests, Chinese dialogue, and instruction following.",
        "pros_en": ["#2 overall on Style Control and #1 in Chinese with large vote volume", "Top-tier vision validated by Google DeepMind's DocVQA / MMMU reports"],
        "cons_en": ["LMArena Vision Style Control score not yet published separately"],
        "best_for_en": "Complex reasoning, multilingual writing, long-context analysis, and enterprise assistants",
    },
    "gemini-4-argon": {
        "name_en": "Gemini 4 Argon",
        "tagline_en": "Battle-tested flagship backed by over 44,000 blind human comparisons.",
        "pros_en": ["Over 44,000 blind votes delivering highly stable top-tier rankings", "Well-balanced across math, reasoning, and multilingual tasks"],
        "cons_en": ["Frontend WebDev ranking trails top Claude / GPT flagships"],
        "best_for_en": "High-reliability production workloads requiring balanced reasoning and writing",
    },
    "gemini-4-neon": {
        "name_en": "Gemini 4 Neon",
        "tagline_en": "Deep-thinking reasoning tier flagship at a more restrained price than Carbon.",
        "pros_en": ["Top-10 globally across Agent, Coding, and Math boards", "Strong DocVQA (94.4%) with competitive flagship pricing"],
        "cons_en": ["Deep reasoning tier adds slight latency on simple queries"],
        "best_for_en": "Deep STEM reasoning, coding agents, and high-accuracy document tasks",
    },
    "gemini-4-hydrogen": {
        "name_en": "Gemini 4 Hydrogen",
        "tagline_en": "Google's high-value workhorse balancing strong reasoning and agent performance.",
        "pros_en": ["$1.5/$7.5 standard API pricing while staying near the top of Text and Agent boards"],
        "cons_en": ["Frontend WebDev trails top-tier flagships"],
        "best_for_en": "Cost-sensitive production agents, coding assistants, and daily workhorse workloads",
    },
    "gemini-helium": {
        "name_en": "Gemini Helium",
        "tagline_en": "Fast, lightweight reasoning model with standout coding and agent value.",
        "pros_en": ["Affordable pricing with top-15 rankings in Coding and Agent benchmarks"],
        "cons_en": ["Not yet listed separately on the LMArena Vision board"],
        "best_for_en": "High-throughput coding workflows, CI automation, and budget-conscious reasoning",
    },
    "claude-opus-5-6": {
        "name_en": "Claude Opus 5.6",
        "tagline_en": "Dec 21 flagship achieving WebDev #2, Agent #4, and Terminal-Bench #1.",
        "pros_en": ["WebDev #2 (Max tier) and Agent #4 (High tier) on LMArena", "Tied #1 globally on Artificial Analysis Intelligence Index v5.1 (65)"],
        "cons_en": ["Recently released; Text overall currently reflects Medium tier while Math/Vision accumulate votes"],
        "best_for_en": "Repository-scale software engineering, autonomous coding agents, and complex architecture",
    },
    "claude-fable-5-2": {
        "name_en": "Claude Fable 5.2",
        "tagline_en": "Heavyweight flagship ranked #1 in Agent, #4 in Creative Writing & Vision, and #5 in WebDev.",
        "pros_en": ["Comprehensive official LMArena blind coverage with #1 global Agent rank", "Top-4 globally in both Creative Writing and Vision"],
        "cons_en": ["Premium pricing ($8/$40 per 1M tokens), best reserved for high-value tasks"],
        "best_for_en": "Autonomous multi-step agents, high-craft writing, and visual reasoning",
    },
    "claude-sonnet-5-6": {
        "name_en": "Claude Sonnet 5.6",
        "tagline_en": "High-value workhorse launched alongside Opus 5.6, hitting Agent #5 and Math #2.",
        "pros_en": ["Delivers Agent #5 and Style Control Math #2 at $2/$10 per 1M tokens"],
        "cons_en": ["Newly released; WebDev and Vision blind votes still accumulating"],
        "best_for_en": "Everyday software engineering, agent orchestration, and math problem-solving",
    },
    "claude-opus-5-5": {
        "name_en": "Claude Opus 5.5",
        "tagline_en": "Mature, thoroughly blind-tested flagship excelling in writing, WebDev, and agents.",
        "pros_en": ["Full LMArena coverage with Agent #3, WebDev #4, and Chinese #6", "High vote count with rock-solid overall reliability"],
        "cons_en": ["2x the API price of Sonnet 5.6"],
        "best_for_en": "Complex software projects, nuanced writing, and long-horizon agent tasks",
    },
    "muse-wonder": {
        "name_en": "Muse Wonder",
        "tagline_en": "Meta's flagship achieving #5 overall and #3 in Vision on Style Control.",
        "pros_en": ["Full 9/9 LMArena blind coverage, #5 overall and #3 in Vision"],
        "cons_en": ["Agent and frontend WebDev trail leading Claude and GPT flagships"],
        "best_for_en": "Visual understanding, multimodal analysis, and general-purpose chat",
    },
    "mimo-v2-6-pro": {
        "name_en": "MiMo-V2.6-Pro",
        "tagline_en": "MIT-licensed open-weights standout reaching top Text and Coding tiers at ultra-low cost.",
        "pros_en": ["Full 9/9 LMArena blind coverage, MIT open weights, and very low API pricing"],
        "cons_en": ["Vision and Agent scores trail its Text and Coding strengths"],
        "best_for_en": "Budget-friendly open-weights deployment, coding assistance, and high-volume APIs",
    },
    "qwen-3-8-max": {
        "name_en": "Qwen3.8-Max",
        "tagline_en": "Alibaba's all-around flagship validated by over 52,000 official blind votes.",
        "pros_en": ["Full 9/9 LMArena blind coverage including Vision #10 and Search #10"],
        "cons_en": ["Agent ranking trails the newest US flagship generation"],
        "best_for_en": "Chinese & multilingual enterprise workloads, document vision, and general QA",
    },
    "glm-5-4": {
        "name_en": "GLM-5.4",
        "tagline_en": "Zhipu AI's latest December open-weights flagship: WebDev #24, Agent #34, MMMU-Pro 79%.",
        "pros_en": ["Already ranked on LMArena WebDev, Vision, and Agent with strong open-weights engineering"],
        "cons_en": ["Recently launched; Text sub-boards still accumulating votes (supplemented by TB4.1 / SuperCLUE)"],
        "best_for_en": "Open-weights coding agents, Chinese enterprise workflows, and 1M long context",
    },
    "glm-5-3": {
        "name_en": "GLM-5.3",
        "tagline_en": "Mature MIT open-weights workhorse backed by 45,000 blind votes.",
        "pros_en": ["Thorough LMArena text & coding blind coverage with permissive MIT license"],
        "cons_en": ["Text-only architecture; does not support direct image input"],
        "best_for_en": "Self-hosted commercial text & coding workflows under MIT license",
    },
    "kimi-k3": {
        "name_en": "Kimi K3",
        "price_source_en": "Official Vendor Price",
        "tagline_en": "Long-context flagship backed by 54,000 blind votes, leading Chinese models overall.",
        "pros_en": ["Full 9/9 LMArena blind coverage, top-30 in Overall/Docs/Vision"],
        "cons_en": ["Official standard pricing ($3/$15) is higher than newer K3.1 Pro"],
        "best_for_en": "Heavy-input document analysis, long-context research, and PDF comprehension",
    },
    "kimi-k3-1-pro": {
        "name_en": "Kimi K3.1 Pro",
        "price_source_en": "Official Vendor Price",
        "tagline_en": "Upgraded Kimi Pro hitting GPQA 94.2% and MMMU-Pro 86.9%.",
        "pros_en": ["Official price cut by a third vs K3 ($2/$10), backed by 8/9 LMArena blind boards + strong MMMU-Pro"],
        "cons_en": ["Smaller-language translation ranks average"],
        "best_for_en": "High-value STEM reasoning, coding, long-context analysis, and Chinese flagship tasks",
    },
    "kimi-k3-2-flash": {
        "name_en": "Kimi K3.2 Flash",
        "tagline_en": "Fast, low-cost standout achieving WebDev #7 and Agent #19 globally.",
        "pros_en": ["Reaches global WebDev #7 at just $0.30/$1.20 per 1M tokens"],
        "cons_en": ["LMArena Math sub-board still accumulating votes (supplemented by LiveBench / MATH-500)"],
        "best_for_en": "Fast frontend prototyping, UI generation, and budget agent workflows",
    },
    "minimax-m4": {
        "name_en": "MiniMax-M4",
        "tagline_en": "Rising Chinese flagship cracking the global Top 20 in both WebDev (#17) and Agent (#20).",
        "pros_en": ["Full 9/9 LMArena blind coverage with standout WebDev and Agent performance"],
        "cons_en": ["Traditional encyclopedic QA ranks behind dedicated long-context models"],
        "best_for_en": "Web development, tool-calling agents, and interactive Chinese applications",
    },
    "deepseek-v4-pro": {
        "name_en": "DeepSeek-V4-Pro",
        "tagline_en": "Classic MIT open-weights reasoning & coding foundation validated by 56,000 blind votes.",
        "pros_en": ["Mature MIT open-source ecosystem with transparent pricing"],
        "cons_en": ["Text-only (no image input); LMArena Agent not listed separately (supplemented by SWE-bench/TB2.1)"],
        "best_for_en": "Open-weights math reasoning, backend coding, and self-hosted deployments",
    },
    "deepseek-v4-1-flash": {
        "name_en": "DeepSeek-V4.1-Flash",
        "price_source_en": "Official Vendor Price (off-peak 50% off: $0.15/$0.60)",
        "tagline_en": "High-value open-weights workhorse (50% off-peak): WebDev #22, Agent #30, GPQA 92.4%.",
        "pros_en": ["Official $0.30/$1.20 peak ($0.15/$0.60 off-peak) with WebDev/Vision/Agent blind ranks and 92.4% GPQA"],
        "cons_en": ["LMArena Text overall has not yet merged the 1214 release (missing items use labeled benchmarks)"],
        "best_for_en": "Ultra-low-cost high-intelligence APIs, batch coding, and high-volume agents",
    },
    "ernie-5-1": {
        "name_en": "ERNIE 5.1",
        "tagline_en": "Baidu's flagship validated by ~39,000 blind votes with strong Chinese QA and search.",
        "pros_en": ["Verified on Style Control Overall and Web Search with solid Chinese knowledge"],
        "cons_en": ["Not listed on OpenRouter (uses Baidu Qianfan / public gateway standard pricing)"],
        "price_source_en": "Baidu Qianfan / Public Gateway Pricing",
        "best_for_en": "Chinese knowledge QA, enterprise search augmentation, and document summarization",
    },
    "grok-4-7": {
        "name_en": "Grok 4.7",
        "tagline_en": "xAI's latest flagship (Sep 2026) with GPQA Diamond 92.7%, WebDev #40, and Agent #41.",
        "pros_en": ["Doubled terminal & coding agent scores over Grok 4.6 with 92.7% GPQA Diamond", "Listed on LMArena WebDev/Agent/Vision at $2/$6 standard pricing"],
        "cons_en": ["Text overall Top 100 votes still accumulating (supplemented by GPQA / DeepSWE / TB 4.0)"],
        "best_for_en": "Scientific reasoning, terminal coding agents, and real-time research",
    },
    "grok-4-6": {
        "name_en": "Grok 4.6",
        "tagline_en": "xAI August workhorse ranked #80 Text, #38 Document, #49 WebDev, and #51 Vision.",
        "pros_en": ["8/9 official LMArena blind coverage with solid Document and Vision scores"],
        "cons_en": ["Coding and terminal agent performance surpassed by Grok 4.7"],
        "price_source_en": "xAI Official API Pricing",
        "best_for_en": "Document analysis, general reasoning, and xAI ecosystem workloads",
    },
    "grok-4-5": {
        "name_en": "Grok 4.5",
        "tagline_en": "Established xAI model backed by ~39,000 blind votes across Search (#18) and Docs (#27).",
        "pros_en": ["8/9 LMArena blind coverage with strong Search (#18) and Document (#27) ranks"],
        "cons_en": ["Outside LMArena Agent Top 45 (supplemented by LiveBench 2.0 Agentic)"],
        "best_for_en": "Web-grounded research, document QA, and general chat",
    },
    "doubao-seed-2-2-turbo": {
        "name_en": "Doubao Seed-2.2-Turbo",
        "tagline_en": "ByteDance's latest Seed 2.2 model hitting LMArena WebDev #29 and GPQA 92.4%.",
        "pros_en": ["Ranked global #29 on LMArena WebDev with 92.4% GPQA Diamond", "Low Volcengine API cost and fast response latency"],
        "cons_en": ["New release not yet listed on LMArena Text overall (supplemented by GPQA / DeepSWE / SuperCLUE)"],
        "price_source_en": "Volcengine / BytePlus Official Pricing",
        "best_for_en": "High-speed Chinese workflows, frontend generation, and low-cost reasoning",
    },
    "doubao-seed-2-1-pro": {
        "name_en": "Doubao Seed 2.1 Pro",
        "tagline_en": "ByteDance 1M-context flagship focused on repo-level coding and long-horizon agents.",
        "pros_en": ["Supports 1M context and deep thinking; listed on LMArena WebDev", "Rich Volcengine ecosystem with context caching cost reduction"],
        "cons_en": ["Not on OpenRouter; LMArena Text overall pending (supplemented by SWE-bench / GDPval / SuperCLUE)"],
        "price_source_en": "Volcengine Official Pricing",
        "best_for_en": "Long-context repository coding, enterprise Chinese agents, and document pipelines",
    },
    "dola-seed-2-0-pro": {
        "name_en": "Doubao Seed 2.0 Pro (Dola)",
        "tagline_en": "ByteDance Seed 2.0 flagship tested in over 77,000 blind comparisons (globally Dola Seed 2.0 Pro).",
        "pros_en": ["Massive 77K+ blind vote sample with full Vision and Chinese coverage", "Low Volcengine standard pricing (~$0.44/$2.22 per 1M tokens)"],
        "cons_en": ["Not listed on OpenRouter (uses Volcengine official pricing)"],
        "price_source_en": "Volcengine Official Standard Pricing",
        "best_for_en": "High-volume Chinese multimodal chat, customer service, and content creation",
    },
    "qwen4-max": {
        "name_en": "Qwen4-Max",
        "tagline_en": "Alibaba's next-gen flagship: WebDev #18, Agent #28, GPQA ~94.5%, SWE-bench 80.4%.",
        "pros_en": ["Ranked WebDev #18 and Agent #28 with 80.4% SWE-bench at lower pricing than Qwen3.8-Max"],
        "cons_en": ["LMArena Text overall Top 100 votes still accumulating (supplemented by GPQA / SWE-bench / SuperCLUE)"],
        "best_for_en": "Complex coding, Chinese & English reasoning, and enterprise agent workflows",
    },
    "qwen4-35b-a3b": {
        "name_en": "Qwen4-35B-A3B",
        "price_source_en": "Official Vendor Price (Alibaba Cloud Model Studio)",
        "tagline_en": "Ultra-lightweight open MoE (3B active) hitting WebDev #71 & Agent #51 at official $0.06/$0.36.",
        "pros_en": ["Apache 2.0 open weights and low official $0.06/$0.36 pricing with LMArena WebDev/Agent ranks"],
        "cons_en": ["Small active parameter count limits deep research reasoning vs full flagships"],
        "best_for_en": "Edge/local deployment, ultra-high-volume classification, and low-cost automation",
    },
    "tencent-hy4": {
        "name_en": "Tencent Hunyuan Hy4",
        "price_source_en": "Official Vendor Price (Tencent Cloud Intl USD)",
        "tagline_en": "Tencent's 770B MoE flagship (1M context) hitting LMArena Agent #32 and WebDev #38.",
        "pros_en": ["Ranked WebDev #38 and Agent #32 at $0.834/$2.501 official Tencent Cloud International pricing"],
        "cons_en": ["LMArena Text overall Top 100 pending (missing items use labeled public benchmarks)"],
        "best_for_en": "Cost-effective Chinese enterprise agents, 1M long-document processing, and coding",
    },
    "tencent-hy4-1-flash": {
        "name_en": "Tencent Hunyuan Hy4.1-Flash",
        "price_source_en": "Official Vendor Price (Tencent Cloud Intl USD)",
        "tagline_en": "Dec 24 open multimodal MoE (220B/12B) achieving OSWorld 74.9% and WebDev #43.",
        "pros_en": ["Low official $0.070/$0.281 pricing, 74.9% on OSWorld v2.1 GUI automation, WebDev #43"],
        "cons_en": ["Newly released in late December; LMArena sub-boards still accumulating votes"],
        "best_for_en": "GUI/computer-use automation, budget open-weights multimodal tasks, and fast agents",
    },
    "ernie-5-5-flash": {
        "name_en": "ERNIE 5.5 Flash",
        "tagline_en": "Baidu's 280B/14B open-weights text reasoning model (1M context): WebDev #50, AutomationBench 61.9.",
        "pros_en": ["Open weights on OpenRouter ($0.28/$1.13) with WebDev #50 and strong AutomationBench"],
        "cons_en": ["Text-only (no image input); LMArena Text overall pending (supplemented by AutomationBench / SuperCLUE)"],
        "best_for_en": "High-speed 1M-context text workflows, workflow automation, and Chinese enterprise docs",
    },
    "step-5": {
        "name_en": "Step-5",
        "tagline_en": "StepFun's 1M-context flagship (GPQA 93.5%, DeepSWE 67.7%) ranked across Text/Vision/WebDev/Agent.",
        "pros_en": ["Verified across LMArena Text, WebDev, Vision, and Agent with 93.5% GPQA"],
        "cons_en": ["Recently listed; LMArena Text vote count still growing"],
        "best_for_en": "Multimodal reasoning, long-context analysis, and balanced Chinese/English tasks",
    },
    "mistral-5-flash": {
        "name_en": "Mistral 5 Flash",
        "tagline_en": "European open-weights dark horse (422B/24B MoE): $0.08/$0.24, Agent #31, WebDev #35, GPQA 93.6%.",
        "pros_en": ["Standout $0.084/$0.24 value with LMArena Agent #31, WebDev #35, Vision, and Document ranks"],
        "cons_en": ["Chinese literary nuance trails dedicated Chinese flagships"],
        "best_for_en": "High-volume European/English APIs, open-weights agents, and budget coding",
    },
    "mistral-large-4": {
        "name_en": "Mistral Large 4",
        "tagline_en": "Mistral's 1M-context multimodal hybrid reasoning flagship: DeepSWE 61.7%, 160+ languages.",
        "pros_en": ["1M input & 256K output with official LMArena WebDev, Vision, and Agent ranks"],
        "cons_en": ["Overall price-to-performance is closely challenged by sibling Mistral 5 Flash"],
        "best_for_en": "Multilingual European workflows, massive-output generation, and open enterprise deployments",
    },
    "gpt-6-2-astra": {
        "name_en": "GPT-6.2 Astra",
        "tagline_en": "Previous-gen OpenAI Astra flagship with full coverage: WebDev #6, Agent #15, Docs #33.",
        "pros_en": ["Full 9/9 LMArena blind coverage with solid WebDev #6 and Agent #15"],
        "cons_en": ["At the same price tier, upgrading to GPT-6.3 Astra is generally preferable"],
        "best_for_en": "Legacy GPT-6.2 production pipelines requiring verified stability",
    },
    "gpt-6-2-sol": {
        "name_en": "GPT-6.2 Sol",
        "tagline_en": "OpenAI mid-tier value workhorse (WebDev #12, Agent #21) at 1/4 the price of Astra.",
        "pros_en": ["Delivers WebDev #12 and Agent #21 engineering capability at $2/$10 per 1M tokens"],
        "cons_en": ["LMArena Vision Style Control not listed separately (supplemented by MMMU/DocVQA)"],
        "best_for_en": "Cost-efficient OpenAI coding, frontend builds, and production agents",
    },
    "gpt-6-1-terra": {
        "name_en": "GPT-6.1 Terra",
        "tagline_en": "OpenAI lightweight high-value model: Agent #17, WebDev #23, Vision #43, Text #48.",
        "pros_en": ["Full 9/9 LMArena blind coverage at $1/$5 per 1M tokens with global Agent #17"],
        "cons_en": ["Deepest complex reasoning trails Astra series"],
        "best_for_en": "Budget-friendly OpenAI agents, multimodal apps, and high-concurrency APIs",
    },
    "claude-haiku-5-5": {
        "name_en": "Claude Haiku 5.5",
        "tagline_en": "Anthropic's ultra-fast budget model ($0.10/$0.50) reaching Agent #36 and WebDev #58.",
        "pros_en": ["Ultra-low $0.10/$0.50 pricing with LMArena Agent #36 and very high speed"],
        "cons_en": ["Outside LMArena Text overall Top 100 (supplemented by Anthropic benchmarks)"],
        "best_for_en": "Real-time chatbots, high-concurrency structured extraction, and fast tool routing",
    },
    "muse-glimmer-1-5": {
        "name_en": "Muse Glimmer 1.5",
        "tagline_en": "Meta's high-value multimodal model covering Text, Vision, Document, WebDev, and Agent.",
        "pros_en": ["$0.30/$1.20 pricing covering Vision #48 and Document #45 across 5/9 blind boards"],
        "cons_en": ["Coding and complex agent rankings sit mid-pack"],
        "best_for_en": "Affordable multimodal classification, document parsing, and everyday chat",
    },
    "mimo-v2-6-flash": {
        "name_en": "MiMo-V2.6-Flash",
        "tagline_en": "Xiaomi's MIT open-weights speed tier ($0.14/$0.28): WebDev #42, Agent #52, Text #92.",
        "pros_en": ["MIT open weights + ultra-low cost with 8/9 LMArena blind boards"],
        "cons_en": ["Complex reasoning depth trails sibling MiMo-V2.6-Pro"],
        "best_for_en": "Ultra-low-cost open-weights deployment, fast code completion, and light multimodal tasks",
    },
    "mai-code-2-1": {
        "name_en": "MAI-Code-2.1",
        "tagline_en": "Microsoft AI's dedicated coding model debuting at #15 globally on LMArena WebDev.",
        "pros_en": ["Purpose-built Microsoft coding model debuting at global WebDev #15"],
        "cons_en": ["Text/code-only preview; public standard API pricing not yet announced"],
        "price_source_en": "Microsoft AI Preview (public API pricing TBA)",
        "best_for_en": "Frontend UI development, IDE code generation, and Microsoft dev ecosystems",
    },
}

_BOARD_ZH_TO_EN: dict[str, str] = {
    "LMArena 代码榜": "LMArena Coding",
    "LMArena WebDev前端榜": "LMArena WebDev",
    "LMArena 数学榜": "LMArena Math",
    "LMArena 高难榜": "LMArena Hard Prompts",
    "LMArena 数学+高难榜": "LMArena Math & Hard",
    "LMArena 长问题榜": "LMArena Longer Queries",
    "LMArena 视觉榜": "LMArena Vision",
    "LMArena 文档榜": "LMArena Document",
    "LMArena 视觉+文档榜": "LMArena Vision & Docs",
    "LMArena Agent榜": "LMArena Agent",
    "LMArena 中文榜": "LMArena Chinese",
    "LMArena 写作榜": "LMArena Creative Writing",
    "LMArena 中文+写作榜": "LMArena Chinese & Writing",
    "LMArena 非英语榜": "LMArena Non-English",
    "LMArena 指令遵循榜": "LMArena Instruction Following",
    "LMArena 总榜": "LMArena Overall",
    "LMArena 联网搜索榜": "LMArena Search",
    "LMArena 综合盲测": "LMArena Blind Test",
    "LMArena 去水分盲测": "LMArena Style Control",
    "LMArena 编程/WebDev": "LMArena Coding/WebDev",
    "LMArena 中文/写作/指令": "LMArena Language & Writing",
    "OpenRouter 标准定价": "OpenRouter Standard API",
    "OpenRouter 模态核验": "OpenRouter Modality Check",
    "厂商官方公开定价": "Official Vendor Pricing",
    "公开API定价": "Public API Pricing",
    "公开技术基准": "Public Benchmark",
    "暂缺公开标准价": "No Public Standard Pricing",
}

_CJK_RE = re.compile(r"[\u4e00-\u9fff]")


def has_cjk(text: str) -> bool:
    return bool(_CJK_RE.search(str(text or "")))


def _translate_board_name(board: str) -> str:
    if not board:
        return "Public Benchmark"
    if board in _BOARD_ZH_TO_EN:
        return _BOARD_ZH_TO_EN[board]
    out = board
    replacements = [
        ("多模态推理评测", "Multimodal Reasoning"),
        ("多模态基准评测", "Multimodal Benchmark"),
        ("多模态评测", "Multimodal Eval"),
        ("多模态基准", "Multimodal Benchmark"),
        ("视觉文档基准", "Vision & Docs Benchmark"),
        ("视觉交互评测", "Vision Interaction Eval"),
        ("视觉评测", "Vision Eval"),
        ("视觉基准", "Vision Benchmark"),
        ("科学推理基准", "Science Reasoning"),
        ("科学推理评测", "Science Reasoning"),
        ("数理基准", "Math & Reasoning"),
        ("数学基准", "Math Benchmark"),
        ("公开基准", "Public Benchmark"),
        ("长上下文评测", "Long-Context Eval"),
        ("长上下文基准", "Long-Context Benchmark"),
        ("长文本评测", "Long-Context Eval"),
        ("长文本基准", "Long-Context Benchmark"),
        ("长文档基准", "Long-Doc Benchmark"),
        ("代码仓库长上下文评测", "Repo Long-Context Eval"),
        ("代码工程评测", "Code Engineering Eval"),
        ("编码代理基准", "Coding Agent Benchmark"),
        ("编程代理评测", "Coding Agent Eval"),
        ("编程评测", "Coding Eval"),
        ("微软编程评测", "Microsoft Coding Eval"),
        ("工程评测", "Engineering Eval"),
        ("轻量评测", "Lightweight Eval"),
        ("工具评测", "Tool-Use Eval"),
        ("自动化评测", "Automation Eval"),
        ("指令遵循评测基准", "Instruction Following"),
        ("指令遵循评测", "Instruction Following"),
        ("代码格式遵循评测", "Code Formatting Eval"),
        ("中文综合评测", "Chinese Eval"),
        ("中文总榜", "Chinese Overall"),
        ("中文旗舰榜", "Chinese Flagship"),
        ("中文基准", "Chinese Benchmark"),
        ("轻量榜", "Lightweight"),
        ("欧洲多语言基准", "European Multilingual"),
        ("多语言理解评测", "Multilingual Eval"),
        ("多语言理解基准", "Multilingual Benchmark"),
        ("多语言评测", "Multilingual Eval"),
        ("多语言基准", "Multilingual Benchmark"),
        ("评测", "Eval"),
        ("基准", "Benchmark"),
        ("公开", "Public"),
        ("火山引擎 / BytePlus 官方定价折算", "Volcengine / BytePlus Official Pricing"),
        ("火山引擎官方标准价（¥3.2 / ¥16 每百万 Token）", "Volcengine Official Pricing"),
        ("火山引擎官方定价（约 ¥6 / ¥30 每百万 Token）", "Volcengine Official Pricing"),
        ("百度千帆 / LiteLLM 公开网关定价", "Baidu Qianfan / Public Gateway Pricing"),
        ("xAI 官方 API 标准定价", "xAI Official API Pricing"),
        ("厂商官网价（平峰半价 $0.15/$0.60）", "Official Vendor Price (off-peak 50% off: $0.15/$0.60)"),
        ("厂商官网价（阿里云百炼国际站）", "Official Vendor Price (Alibaba Cloud Model Studio)"),
        ("厂商官网价（腾讯云国际站美元价）", "Official Vendor Price (Tencent Cloud Intl USD)"),
        ("厂商官网价", "Official Vendor Price"),
        ("价格未公开", "Price Unlisted"),
        ("默认基线（价格未公开）", "Default 72.0 Baseline (Price Unlisted)"),
        ("行业中位成本基线", "Default 72.0 Cost Baseline"),
        ("Microsoft AI 预览版（暂未公布公开 API 标准价）", "Price Unlisted"),
    ]
    for zh, en in replacements:
        out = out.replace(zh, en)
    out = re.sub(r"\s+", " ", out).strip()
    if has_cjk(out):
        # Fallback strip any remaining Chinese parentheses/fragments cleanly
        out = re.sub(r"[\u4e00-\u9fff（）【】、，。]+", " ", out)
        out = re.sub(r"\s+", " ", out).strip() or "Public Benchmark"
    return out


def _translate_evidence_detail(source: str, detail: str, board_en: str, matched_variant: str = "") -> str:
    if source == "unsupported":
        return "Image input not supported (scored at 50 baseline)"
    if source == "api_price":
        m = re.search(r"\$([0-9.]+)/M.*?\$([0-9.]+)/M", detail)
        if m:
            return f"Input ${m.group(1)}/M · Output ${m.group(2)}/M"
        if "暂无" in detail or not detail:
            return "No public standard API pricing"
        return _translate_board_name(detail)
    if source == "live":
        # Convert patterns like "排名 #1 · 1551 (5463 票)" or "视觉 #1 (1550) · 文档 #2 (1520)"
        out = detail
        for zh, en in [
            ("排名 ", "Rank "),
            (" 票", " votes"),
            (" 次任务", " tasks"),
            ("视觉 ", "Vision "),
            ("文档 ", "Docs "),
            ("数学 ", "Math "),
            ("高难 ", "Hard "),
            ("中文 ", "Chinese "),
            ("写作 ", "Writing "),
            ("盲测总榜 ", "Overall "),
            ("综合 ", "Overall "),
            ("基于 ", "Based on "),
            (" 同分位折算", " percentile mapping"),
        ]:
            out = out.replace(zh, en)
        if has_cjk(out):
            out = re.sub(r"[\u4e00-\u9fff（）【】、，。]+", " ", out)
            out = re.sub(r"\s+", " ", out).strip()
        return out or (f"{board_en} ({matched_variant})" if matched_variant else board_en)
    # external_bench
    if "默认值 72.0" in detail or "价格未公开" in detail or "暂无公开 API 单价" in detail:
        return "Price unlisted; uses default 72.0 baseline in general boards (excluded from Best Value ranking)"
    if not has_cjk(detail):
        return detail or board_en
    # Extract percentage/numeric highlights if present, otherwise use clean board_en label
    nums = re.findall(r"[A-Za-z0-9._/@+\-~]+%?", detail)
    meaningful = [n for n in nums if any(c.isdigit() for c in n)]
    if meaningful:
        return f"{board_en} ({', '.join(meaningful[:3])})"
    return f"Public benchmark: {board_en}"


def _translate_highlight(tag: str) -> str:
    out = tag
    for zh, en in [("视觉", "Vision"), ("文档", "Docs"), ("中文", "Chinese"), ("数学", "Math"), ("写作", "Writing"), ("搜索", "Search")]:
        out = out.replace(zh, en)
    return out


def localize_evidence_en(evidence: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(evidence, dict):
        return {}
    out: dict[str, Any] = {}
    for k, v in evidence.items():
        if k == "_highlights" and isinstance(v, list):
            out[k] = v
            out["_highlights_en"] = [_translate_highlight(str(x)) for x in v]
        elif k == "_ext_sources" and isinstance(v, list):
            out[k] = v
            out["_ext_sources_en"] = [_translate_board_name(str(x)) for x in v]
        elif isinstance(v, dict):
            item = dict(v)
            src = str(item.get("source") or "")
            board_en = _translate_board_name(str(item.get("board") or ""))
            item["board_en"] = board_en
            item["detail_en"] = _translate_evidence_detail(
                src, str(item.get("detail") or ""), board_en, str(item.get("matched_variant") or "")
            )
            out[k] = item
        else:
            out[k] = v
    return out


def enrich_model_i18n(model: dict[str, Any]) -> dict[str, Any]:
    mid = str(model.get("id") or "")
    en = MODELS_EN.get(mid) or {}
    vendor = str(model.get("vendor") or "")
    region = str(model.get("region") or "")
    lic_type = str(model.get("license_type") or "")
    lic_name = str(model.get("license_name") or "")
    ps = str(model.get("price_source") or "")

    out = dict(model)
    out["name_en"] = en.get("name_en") or str(model.get("name") or "")
    out["vendor_en"] = VENDOR_EN.get(vendor, vendor)
    out["region_en"] = REGION_EN.get(region, region)
    out["license_type_en"] = LICENSE_TYPE_EN.get(lic_type, lic_type)
    out["license_name_en"] = LICENSE_TYPE_EN.get(lic_name, lic_name)
    out["price_source_en"] = en.get("price_source_en") or (_translate_board_name(ps) if ps else "Official Pricing")
    out["tagline_en"] = en.get("tagline_en") or f"{out['vendor_en']} flagship model."
    out["pros_en"] = en.get("pros_en") or ["Verified via public benchmarks and Arena blind evaluations."]
    out["cons_en"] = en.get("cons_en") or ["Some sub-boards are still accumulating votes."]
    out["best_for_en"] = en.get("best_for_en") or "General-purpose reasoning, coding, and assistant workloads"
    out["evidence"] = localize_evidence_en(out.get("evidence") or {})
    return out


def enrich_dimensions_i18n(dimensions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{**d, **DIMENSIONS_EN.get(d["key"], {})} for d in dimensions]


def enrich_features_i18n(features: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{**f, **FEATURES_EN.get(f["key"], {})} for f in features]


def enrich_presets_i18n(presets: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{**p, **PRESETS_EN.get(p["id"], {})} for p in presets]


def enrich_boards_meta_i18n(boards_meta: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{**b, "name_en": BOARDS_META_EN.get(b["id"], b["name"])} for b in boards_meta]


def enrich_source_i18n(source: dict[str, Any]) -> dict[str, Any]:
    sid = str(source.get("id") or "")
    en = SOURCES_EN.get(sid) or {}
    out = dict(source)
    out["name_en"] = en.get("name_en") or str(source.get("name") or "")
    st = str(source.get("source_type") or "")
    out["type_en"] = en.get("type_en") or st.upper()
    msg = str(source.get("last_message") or "")
    if not msg or msg == "尚未执行采集":
        out["last_message_en"] = "Not synced yet"
    elif source.get("last_status") == "ok":
        cnt = int(source.get("last_count") or 0)
        out["last_message_en"] = f"Synced successfully ({cnt} records)" if cnt > 0 else "Synced successfully"
    elif source.get("last_status") == "error":
        out["last_message_en"] = "Sync error (retained previous snapshot)"
    else:
        out["last_message_en"] = "Ready"
    return out


NEWS_SOURCE_NAME_EN: dict[str, str] = {
    "OpenAI 官方动态": "OpenAI Official News",
    "Hugging Face 官方博客": "Hugging Face Official Blog",
    "Hugging Face 热门开源大模型": "Hugging Face Trending LLMs",
    "InfoQ 中文技术与AI": "InfoQ China AI & Tech",
    "量子位 QbitAI": "QbitAI (Chinese AI News)",
    "LMArena 权威盲测榜单": "LMArena Blind Leaderboard",
    "LMArena 官方 14 子榜 (Style Control)": "LMArena Official 14 Sub-boards",
    "LMArena 14子榜": "LMArena 14 Sub-boards",
    "OpenRouter 实时模型库": "OpenRouter Live Registry",
    "OpenRouter 官方标准定价库": "OpenRouter Standard Pricing",
    "Hacker News AI 社区热议": "Hacker News AI Discussions",
    "Hacker News AI 热议": "Hacker News AI Discussions",
    "行业评测观察": "AI Benchmark Watch",
    "国内 AI 观察": "China AI Watch",
    "开源生态快报": "Open-Source LLM Digest",
    "官方产品动向": "Official Product Updates",
    "AI大模型雷达 · 站内公告": "AI Model Radar · Site Notice",
}


def enrich_news_i18n(item: dict[str, Any]) -> dict[str, Any]:
    out = dict(item)
    title = str(out.get("title") or "")
    summary = str(out.get("summary") or "")
    cat = str(out.get("category") or "")
    src = str(out.get("source_name") or "")
    if cat == "站内公告" or title.startswith("榜单已支持双层权威溯源"):
        out["title_en"] = SITE_ANNOUNCEMENT_EN["title_en"]
        out["summary_en"] = SITE_ANNOUNCEMENT_EN["summary_en"]
        out["source_name_en"] = SITE_ANNOUNCEMENT_EN["source_name_en"]
        out["article_lang"] = "bilingual"
    else:
        out["source_name_en"] = NEWS_SOURCE_NAME_EN.get(src, src)
        # Detect article language primarily from title so English articles with Chinese RSS fallback notes are tagged English
        out["article_lang"] = "zh" if has_cjk(title) else ("zh" if (not title and has_cjk(summary)) else "en")
    return out
