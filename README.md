# Agent 体检 (agent-physical)

**一条命令，给你所有的 Agent 体检。**

你可能同时在用 Claude Code、Codex、DeepSeek Harness、Kimi Code 写代码，还有一个 OpenClaw / Hermes 在帮你管生活。技能装了一堆、MCP 配了一串、记忆文件越写越长、定时任务悄悄失败——这些问题平时没人告诉你。

`agent-checkup` 只读扫描你本机所有 Agent 的配置、技能、记忆和任务，给出一张五维体检报告：**安全 · 配置 · 记忆 · 任务与通道 · 臃肿**，每处问题都带证据路径和修复建议。报告还带**上下文/token 矩阵**：每个 Agent 每轮实际加载了哪些指令/技能/记忆、估算吃多少 token、哪些被静默跳过及原因（`--context` 看明细）。

> **隐私承诺**：只读扫描、扫描阶段不发起网络请求、不修改任何配置、不展示任何密钥原文。凭据文件只检查权限位，连内容都不读。零依赖，代码可逐行审计。

[English README](README.en.md)

![Agent 体检报告卡](https://raw.githubusercontent.com/huangyuheng/agent-physical/main/docs/report-card.png?v=20261229c)

## 快速开始

```bash
npx agent-physical              # 体检当前目录 + 本机所有 Agent
npx agent-physical --html       # 额外生成一张可截图分享的 HTML 体检卡
npx agent-physical --context    # 上下文/token 矩阵：每个 Agent 实际加载/跳过了什么
npx agent-physical --json       # JSON 输出，供 CI / 脚本消费
npx agent-physical --fail-on medium   # CI 门禁：有中级以上问题就失败
npx agent-physical --sarif            # SARIF 输出（GitHub code scanning）
npx agent-physical --agent kimi       # 只体检匹配的 Agent
npx agent-physical --ignore SEC02     # 忽略指定规则（或项目 .agent-physical.json）
npx agent-physical --min-severity medium  # 只看中级以上
npx agent-physical --write-baseline base.json  # 写基线，之后 --baseline base.json 只报新问题
```

需要 Node.js ≥ 18，零依赖。任意 Agent 都能检：编程 Agent、个人 Agent，装了几个检几个，没装的自动跳过；项目里只有配置文件时也能单独体检。

### 不用 npm 的方式

```bash
# 方式一：克隆后直接跑（无需安装任何依赖）
git clone https://github.com/huangyuheng/agent-physical.git
cd agent-physical
node src/cli.mjs .              # 体检当前目录；参数与 npx 方式完全一致
node src/cli.mjs /path/to/project --html

# 方式二：直接从 GitHub 跑，不经过 npm registry
npx github:huangyuheng/agent-physical
```

## 覆盖的 Agent

| Agent | 类型 | 检查内容 |
|---|---|---|
| <img src="docs/agent-icons/claude-code.svg" width="20" height="20" align="absmiddle" alt=""> Claude Code | 编程 | skills、`.mcp.json`、settings、CLAUDE.md |
| <img src="docs/agent-icons/codex.svg" width="20" height="20" align="absmiddle" alt=""> Codex | 编程 | skills、`config.toml`、AGENTS.md、凭据权限 |
| <img src="docs/agent-icons/dsh.png" width="20" height="20" align="absmiddle" alt=""> DeepSeek Harness | 编程 | `.dsh/skills` 多层目录、AGENTS.md、凭据权限 |
| <img src="docs/agent-icons/kimi-code.png" width="20" height="20" align="absmiddle" alt=""> Kimi Code | 编程 | skills、`mcp.json`、`config.toml` |
| <img src="docs/agent-icons/trae.png" width="20" height="20" align="absmiddle" alt=""> TRAE | 编程 | skills、`.trae/mcp.json` |
| <img src="docs/agent-icons/codebuddy.svg" width="20" height="20" align="absmiddle" alt=""> CodeBuddy | 编程 | skills、`.mcp.json` |
| <img src="docs/agent-icons/zcode.png" width="20" height="20" align="absmiddle" alt=""> ZCode | 编程 | skills、`cli/config.json` 的 `mcp.servers`、AGENTS.md |
| <img src="docs/agent-icons/workbuddy.svg" width="20" height="20" align="absmiddle" alt=""> WorkBuddy | 个人 | skills、`mcp.json`、`models.json` 权限 |
| <img src="docs/agent-icons/cursor.svg" width="20" height="20" align="absmiddle" alt=""> Cursor | 编程 | skills、`mcp.json`、AGENTS.md |
| <img src="docs/agent-icons/opencode.png" width="20" height="20" align="absmiddle" alt=""> OpenCode | 编程 | skills、`opencode.json(c)` 的 `mcp`、AGENTS.md |
| <img src="docs/agent-icons/gemini.png" width="20" height="20" align="absmiddle" alt=""> Gemini CLI | 编程 | skills、`settings.json` 的 `mcpServers`、GEMINI.md |
| <img src="docs/agent-icons/cline.svg" width="20" height="20" align="absmiddle" alt=""> Cline | 编程 | skills、`cline_mcp_settings.json`、`.clinerules` |
| <img src="docs/agent-icons/kilo.svg" width="20" height="20" align="absmiddle" alt=""> Kilo Code | 编程 | skills、`kilo.jsonc` 的 `mcp`、AGENTS.md |
| <img src="docs/agent-icons/windsurf.svg" width="20" height="20" align="absmiddle" alt=""> Windsurf / Devin Desktop | 编程 | skills、`mcp_config.json`、global_rules |
| <img src="docs/agent-icons/goose.png" width="20" height="20" align="absmiddle" alt=""> Goose | 编程 | skills、`config.yaml` extensions、`.goosehints` |
| <img src="docs/agent-icons/copilot.svg" width="20" height="20" align="absmiddle" alt=""> GitHub Copilot | 编程 | `.github/skills`、`.vscode/mcp.json`、muse-instructions |
| <img src="docs/agent-icons/qoder.png" width="20" height="20" align="absmiddle" alt=""> Qoder | 编程 | skills、`settings.json` 的 `mcpServers`、AGENTS.md |
| <img src="docs/agent-icons/openclaw.svg" width="20" height="20" align="absmiddle" alt=""> OpenClaw | 个人 | 记忆、HEARTBEAT、cron、SOUL/AGENTS |
| <img src="docs/agent-icons/hermes.png" width="20" height="20" align="absmiddle" alt=""> Hermes | 个人 | 记忆、skills、配置、`.env` 权限 |
| 通用工作区 | 个人 | `MEMORY.md`、`TODO.md`、`memory/`、`logs/` |

## 查什么（24 条规则）

**安全**：配置文件明文密钥、MCP 用 npx/uvx 未锁定版本、curl|sh 远程执行、过宽权限（跳过确认/通配放行）、凭据文件权限过宽、技能里含覆盖指令/读凭据目录/外发数据类表述。

**配置**：技能缺 frontmatter 被静默忽略、技能目录多套一层、同一技能装多份、指令文件过长、指令自相矛盾（如同时要求中文和英文回复）、`@引用` 指向不存在的文件、MCP 配置 JSON 损坏、MCP 服务重复配置。

**记忆**：记忆文件长期未更新但含未完成承诺、同一件事肯定否定两种说法、记忆臃肿、记忆里存了明文密钥。

**任务与通道**：心跳/任务文件为空转、日志里近期失败堆积、带日期的待办已过期未闭环。

**臃肿**：技能数量过多、指令+技能描述每轮固定占用上下文过高、MCP 服务过多。

## 示例输出

```
Agent 体检 — 体检报告
   检出 Agent：Claude Code、DeepSeek Harness、Kimi Code
   家底：37 个技能 · 9 个 MCP 服务 · 固定上下文约 4200 tokens/轮

   综合评分 78/100 — 基本健康
   安全　　　　 ████████████████░░░░ 75
   配置　　　　 ██████████████░░░░░░ 64
   ...

   🟠 [SEC02·中] Claude Code — MCP 服务「demo」用 npx 拉取但未锁定版本
      位置：./.mcp.json
      建议：把包名写成 name@x.y.z 锁定版本
```

仓库 `examples/` 里有一套带问题的演示环境，可以直接跑：
`node src/cli.mjs examples/demo-project --home examples/demo-home --html`

## 设计原则

- **宁缺毋滥**：每条规则都要有证据路径，误报比漏报更伤口碑。
- **只读到底**：不提供 `--fix` 自动修复。体检报告负责指出问题，改不改、怎么改由你决定。
- **覆盖面广**：19 个主流 Agent 一次检完（Claude Code、Codex、Cursor、OpenCode、Gemini CLI、Cline、Kilo Code、Windsurf、Goose、Copilot、Qoder、DeepSeek Harness、Kimi Code、TRAE、CodeBuddy、ZCode、WorkBuddy、OpenClaw、Hermes），编程 Agent 和个人 Agent 的记忆、任务、通道问题都在检查范围内。

## 开发

```bash
npm test    # 回归测试：含每条规则的触发/不触发样例
```

零运行时依赖，Node ≥ 18。

## 路线图

- [ ] 技能试装间：把陌生 skill 放进隔离目录试运行，记录它实际读了什么、连了什么
- [ ] 会话日志回测：哪些指令规则在真实会话里被反复违反
- [ ] 更多适配器：Qwen Code、通义灵码、豆包工作、千问办公
- [ ] 体检卡 PNG 导出与 README 徽章

## License

MIT
