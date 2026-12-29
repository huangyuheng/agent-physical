# Agent Checkup

**One command to give all your AI agents a health checkup.**

You probably run several agents at once: Claude Code, Codex, DeepSeek Harness or Kimi Code for coding, plus a personal agent like OpenClaw or Hermes for life admin. Skills pile up, MCP servers multiply, memory files bloat, scheduled jobs fail silently — and nobody tells you.

`agent-checkup` read-only scans every agent on your machine — config, skills, memory, tasks — and produces a five-dimension health report: **Security · Config · Memory · Tasks & Channels · Bloat**. Every finding comes with an evidence path and a concrete fix.

> **Privacy promise**: read-only, offline, never modifies config, never prints secret values. Credential files are only `stat`-ed for permissions, never read. Zero dependencies; audit the code line by line.

[中文 README](README.md)

![Agent Checkup report card](https://raw.githubusercontent.com/huangyuheng/agent-checkup/main/docs/report-card.png)

## Quick start

```bash
npx @huangyuhengx/agent-checkup                    # check current project + all local agents
npx @huangyuhengx/agent-checkup --html             # also emit a shareable HTML report card
npx @huangyuhengx/agent-checkup --context          # context/token matrix: what each agent loads or skips
npx @huangyuhengx/agent-checkup --json             # JSON output for CI / scripts
npx @huangyuhengx/agent-checkup --fail-on medium   # CI gate: fail on medium+ findings
```

Requires Node.js ≥ 18. Zero dependencies. Or clone and run `node src/cli.mjs .`.

> Note: this project is `@huangyuhengx/agent-checkup` on npm, not the unrelated `agentcheckup`. We focus on Chinese-ecosystem agents (DeepSeek Harness, Kimi Code, TRAE, CodeBuddy) plus personal-agent checkups.

## Supported agents

Claude Code · Codex · DeepSeek Harness · Kimi Code · TRAE · CodeBuddy · OpenClaw · Hermes · generic personal-agent workspaces (`MEMORY.md`, `TODO.md`, `memory/`, `logs/`).

## What it checks (24 rules)

- **Security**: plaintext secrets in config, unpinned `npx`/`uvx` MCP packages, `curl | sh`, overly broad permissions, loose credential-file permissions, skills containing instruction-override / credential-reading / exfiltration language.
- **Config**: skills missing frontmatter (silently ignored), skills nested one directory too deep, duplicate skill installs, overlong instruction files, self-contradicting instructions, broken `@imports`, invalid MCP JSON, duplicate MCP servers.
- **Memory**: stale memory with open commitments, the same fact asserted and negated, bloated memory files, secrets stored in memory.
- **Tasks & channels**: empty heartbeat/task files burning tokens, recent failure pile-ups in logs, overdue dated TODOs.
- **Bloat**: too many skills, fixed per-turn context cost of instructions + skill descriptions, too many MCP servers.

## Design principles

- **Precision over recall**: every rule ships with an evidence path; false positives hurt more than misses.
- **Read-only, always**: no `--fix`. The report diagnoses; you decide the treatment.
- **Chinese-ecosystem first**: DeepSeek Harness, Kimi Code, TRAE and CodeBuddy — plus personal-agent memory/task/channel health — are blind spots of existing English-language tools.

## Development

```bash
npm test
```

Zero runtime dependencies. MIT licensed.
