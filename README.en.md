# Agent Checkup

**One command to give all your AI agents a health checkup.**

You probably run several agents at once: Claude Code, Codex, DeepSeek Harness or Kimi Code for coding, plus a personal agent like OpenClaw or Hermes for life admin. Skills pile up, MCP servers multiply, memory files bloat, scheduled jobs fail silently — and nobody tells you.

`agent-checkup` read-only scans every agent on your machine — config, skills, memory, tasks — and produces a five-dimension health report: **Security · Config · Memory · Tasks & Channels · Bloat**. Every finding comes with an evidence path and a concrete fix.

> **Privacy promise**: read-only, no network requests during scanning, never modifies config, never prints secret values. Credential files are only `stat`-ed for permissions, never read. Zero dependencies; audit the code line by line.

[中文 README](README.md)

![Agent Checkup report card](https://raw.githubusercontent.com/huangyuheng/agent-physical/main/docs/report-card.png?v=20261229c)

## Quick start

```bash
npx agent-physical                    # check current project + all local agents
npx agent-physical --html             # also emit a shareable HTML report card
npx agent-physical --context          # context/token matrix: what each agent loads or skips
npx agent-physical --json             # JSON output for CI / scripts
npx agent-physical --sarif            # SARIF output (GitHub code scanning)
npx agent-physical --agent kimi       # only check matching agents
npx agent-physical --ignore SEC02     # ignore rules (or .agent-physical.json)
npx agent-physical --min-severity medium
npx agent-physical --write-baseline base.json  # then --baseline base.json reports only new findings
npx agent-physical --fail-on medium   # CI gate: fail on medium+ findings
```

Requires Node.js ≥ 18. Zero dependencies. Works with any agent setup: coding agents and personal agents alike — whatever is installed gets checked, the rest is skipped; a project with only config files can be checked on its own.

### Without npm

```bash
# Option 1: clone and run (no dependencies to install)
git clone https://github.com/huangyuheng/agent-physical.git
cd agent-physical
node src/cli.mjs .              # same flags as the npx form
node src/cli.mjs /path/to/project --html

# Option 2: run straight from GitHub, bypassing the npm registry
npx github:huangyuheng/agent-physical
```

## Supported agents

| Agent | Type | Checked |
|---|---|---|
| <img src="docs/agent-icons/claude-code.svg" width="20" height="20" align="absmiddle" alt=""> Claude Code | coding | skills、`.mcp.json`、settings、CLAUDE.md |
| <img src="docs/agent-icons/codex.svg" width="20" height="20" align="absmiddle" alt=""> Codex | coding | skills、`config.toml`、AGENTS.md、credential permissions |
| <img src="docs/agent-icons/dsh.png" width="20" height="20" align="absmiddle" alt=""> DeepSeek Harness | coding | `.dsh/skills` nested dirs、AGENTS.md、credential permissions |
| <img src="docs/agent-icons/kimi-code.png" width="20" height="20" align="absmiddle" alt=""> Kimi Code | coding | skills、`mcp.json`、`config.toml` |
| <img src="docs/agent-icons/trae.png" width="20" height="20" align="absmiddle" alt=""> TRAE | coding | skills、`.trae/mcp.json` |
| <img src="docs/agent-icons/codebuddy.svg" width="20" height="20" align="absmiddle" alt=""> CodeBuddy | coding | skills、`.mcp.json` |
| <img src="docs/agent-icons/zcode.png" width="20" height="20" align="absmiddle" alt=""> ZCode | coding | skills、`cli/config.json` `mcp.servers`、AGENTS.md |
| <img src="docs/agent-icons/workbuddy.svg" width="20" height="20" align="absmiddle" alt=""> WorkBuddy | personal | skills、`mcp.json`、`models.json` permissions |
| <img src="docs/agent-icons/cursor.svg" width="20" height="20" align="absmiddle" alt=""> Cursor | coding | skills、`mcp.json`、AGENTS.md |
| <img src="docs/agent-icons/opencode.png" width="20" height="20" align="absmiddle" alt=""> OpenCode | coding | skills、`opencode.json(c)` `mcp`、AGENTS.md |
| <img src="docs/agent-icons/gemini.png" width="20" height="20" align="absmiddle" alt=""> Gemini CLI | coding | skills、`settings.json` `mcpServers`、GEMINI.md |
| <img src="docs/agent-icons/cline.svg" width="20" height="20" align="absmiddle" alt=""> Cline | coding | skills、`cline_mcp_settings.json`、`.clinerules` |
| <img src="docs/agent-icons/kilo.svg" width="20" height="20" align="absmiddle" alt=""> Kilo Code | coding | skills、`kilo.jsonc` `mcp`、AGENTS.md |
| <img src="docs/agent-icons/windsurf.svg" width="20" height="20" align="absmiddle" alt=""> Windsurf / Devin Desktop | coding | skills、`mcp_config.json`、global_rules |
| <img src="docs/agent-icons/goose.png" width="20" height="20" align="absmiddle" alt=""> Goose | coding | skills、`config.yaml` extensions、`.goosehints` |
| <img src="docs/agent-icons/copilot.svg" width="20" height="20" align="absmiddle" alt=""> GitHub Copilot | coding | `.github/skills`、`.vscode/mcp.json`、muse-instructions |
| <img src="docs/agent-icons/qoder.png" width="20" height="20" align="absmiddle" alt=""> Qoder | coding | skills、`settings.json` `mcpServers`、AGENTS.md |
| <img src="docs/agent-icons/openclaw.svg" width="20" height="20" align="absmiddle" alt=""> OpenClaw | personal | memory、HEARTBEAT、cron、SOUL/AGENTS |
| <img src="docs/agent-icons/hermes.png" width="20" height="20" align="absmiddle" alt=""> Hermes | personal | memory、skills、config、`.env` permissions |
| Generic workspace | personal | `MEMORY.md`、`TODO.md`、`memory/`、`logs/` |

## What it checks (24 rules)

- **Security**: plaintext secrets in config, unpinned `npx`/`uvx` MCP packages, `curl | sh`, overly broad permissions, loose credential-file permissions, skills containing instruction-override / credential-reading / exfiltration language.
- **Config**: skills missing frontmatter (silently ignored), skills nested one directory too deep, duplicate skill installs, overlong instruction files, self-contradicting instructions, broken `@imports`, invalid MCP JSON, duplicate MCP servers.
- **Memory**: stale memory with open commitments, the same fact asserted and negated, bloated memory files, secrets stored in memory.
- **Tasks & channels**: empty heartbeat/task files burning tokens, recent failure pile-ups in logs, overdue dated TODOs.
- **Bloat**: too many skills, fixed per-turn context cost of instructions + skill descriptions, too many MCP servers.

## Design principles

- **Precision over recall**: every rule ships with an evidence path; false positives hurt more than misses.
- **Read-only, always**: no `--fix`. The report diagnoses; you decide the treatment.
- **Broad coverage**: 19 mainstream agents in one pass (Claude Code, Codex, Cursor, OpenCode, Gemini CLI, Cline, Kilo Code, Windsurf, Goose, Copilot, Qoder, DeepSeek Harness, Kimi Code, TRAE, CodeBuddy, ZCode, WorkBuddy, OpenClaw, Hermes) — coding agents and personal-agent memory/task/channel health alike.

## Development

```bash
npm test
```

Zero runtime dependencies. MIT licensed.
