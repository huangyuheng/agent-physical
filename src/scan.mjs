// agent-checkup core scanner. Read-only, offline, zero dependencies.
// Never prints secret values: findings carry rule id, severity, path and a
// human explanation only.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

export const DIMENSIONS = ['security', 'config', 'memory', 'tasks', 'bloat'];
export const SEVERITY_DEDUCT = { high: 25, medium: 12, low: 5 };

// ---------------------------------------------------------------- adapters
// Each adapter knows where an agent keeps skills, MCP config, instructions
// and credential files, relative to $HOME (user level) or the project root.
export const ADAPTERS = [
  {
    id: 'claude-code', name: 'Claude Code', kind: 'coding',
    homeSkills: ['.claude/skills'], projectSkills: ['.claude/skills'],
    homeMcp: ['.claude.json'], projectMcp: ['.mcp.json'],
    homeSettings: ['.claude/settings.json'],
    homeInstructions: ['.claude/CLAUDE.md'], projectInstructions: ['CLAUDE.md'],
    credentialFiles: [],
  },
  {
    id: 'codex', name: 'Codex', kind: 'coding',
    homeSkills: ['.codex/skills', '.agents/skills'], projectSkills: ['.agents/skills'],
    homeMcp: ['.codex/config.toml'], projectMcp: ['.codex/config.toml'],
    homeSettings: ['.codex/config.toml'],
    homeInstructions: ['.codex/AGENTS.md'], projectInstructions: ['AGENTS.md'],
    credentialFiles: ['.codex/auth.json'],
  },
  {
    id: 'dsh', name: 'DeepSeek Harness', kind: 'coding',
    homeSkills: ['.dsh/skills', '.agents/skills'], projectSkills: ['.dsh/skills', '.agents/skills'],
    homeMcp: [], projectMcp: [],
    homeSettings: ['.dsh/profiles/desktop/cordis.patch.yml'],
    homeInstructions: ['.dsh/AGENTS.md'], projectInstructions: ['AGENTS.md', 'CLAUDE.md'],
    credentialFiles: ['.dsh/.credentials.yaml'],
  },
  {
    id: 'kimi-code', name: 'Kimi Code', kind: 'coding',
    homeSkills: ['.kimi-code/skills', '.agents/skills'], projectSkills: ['.kimi-code/skills', '.agents/skills'],
    homeMcp: ['.kimi-code/mcp.json'], projectMcp: ['.kimi-code/mcp.json'],
    homeSettings: ['.kimi-code/config.toml'],
    homeInstructions: ['.kimi-code/AGENTS.md'], projectInstructions: ['AGENTS.md'],
    credentialFiles: ['.kimi-code/credentials'],
  },
  {
    id: 'trae', name: 'TRAE', kind: 'coding',
    homeSkills: ['.trae-cn/skills', '.trae/skills'], projectSkills: ['.trae/skills'],
    homeMcp: [], projectMcp: ['.trae/mcp.json'],
    homeSettings: [],
    homeInstructions: [], projectInstructions: ['AGENTS.md'],
    credentialFiles: [],
  },
  {
    id: 'codebuddy', name: 'CodeBuddy', kind: 'coding',
    homeSkills: ['.codebuddy/skills'], projectSkills: ['.codebuddy/skills'],
    homeMcp: ['.codebuddy/.mcp.json'], projectMcp: ['.mcp.json'],
    homeSettings: [],
    homeInstructions: [], projectInstructions: ['AGENTS.md'],
    credentialFiles: [],
  },
  {
    id: 'zcode', name: 'ZCode', kind: 'coding',
    homeSkills: ['.zcode/skills'], projectSkills: ['.zcode/skills'],
    homeMcp: ['.zcode/cli/config.json'], projectMcp: ['.zcode/config.json'],
    homeSettings: [],
    homeInstructions: ['.zcode/AGENTS.md'], projectInstructions: ['AGENTS.md'],
    credentialFiles: [],
  },
  {
    id: 'workbuddy', name: 'WorkBuddy', kind: 'personal',
    homeSkills: ['.workbuddy/skills'], projectSkills: ['.workbuddy/skills'],
    homeMcp: ['.workbuddy/mcp.json'], projectMcp: ['.workbuddy/mcp.json'],
    homeSettings: [],
    homeInstructions: [], projectInstructions: ['AGENTS.md'],
    credentialFiles: ['.workbuddy/models.json'],
  },
  {
    id: 'cursor', name: 'Cursor', kind: 'coding',
    homeSkills: ['.cursor/skills'], projectSkills: ['.cursor/skills'],
    homeMcp: ['.cursor/mcp.json'], projectMcp: ['.cursor/mcp.json'],
    homeSettings: [], homeInstructions: [], projectInstructions: ['AGENTS.md'],
    credentialFiles: [],
  },
  {
    id: 'opencode', name: 'OpenCode', kind: 'coding',
    homeSkills: ['.config/opencode/skills'], projectSkills: ['.opencode/skills'],
    homeMcp: ['.config/opencode/opencode.json', '.config/opencode/opencode.jsonc'],
    projectMcp: ['opencode.json', 'opencode.jsonc', '.opencode/opencode.json'],
    homeSettings: [], homeInstructions: ['.config/opencode/AGENTS.md'], projectInstructions: ['AGENTS.md'],
    credentialFiles: [],
  },
  {
    id: 'gemini', name: 'Gemini CLI', kind: 'coding',
    homeSkills: ['.gemini/skills'], projectSkills: ['.gemini/skills'],
    homeMcp: ['.gemini/settings.json'], projectMcp: ['.gemini/settings.json'],
    homeSettings: [], homeInstructions: ['.gemini/GEMINI.md'], projectInstructions: ['GEMINI.md'],
    credentialFiles: ['.gemini/mcp-oauth-tokens.json'],
  },
  {
    id: 'cline', name: 'Cline', kind: 'coding',
    homeSkills: ['.cline/skills'], projectSkills: ['.cline/skills'],
    homeMcp: ['.cline/data/settings/cline_mcp_settings.json', '.cline/mcp.json'], projectMcp: ['.cline/mcp.json'],
    homeSettings: [], homeInstructions: [], projectInstructions: ['AGENTS.md', '.clinerules'],
    credentialFiles: ['.cline/data/settings/providers.json'],
  },
  {
    id: 'kilo', name: 'Kilo Code', kind: 'coding',
    homeSkills: ['.config/kilo/skills', '.kilo/skills'], projectSkills: ['.kilo/skills', '.kilocode/skills'],
    homeMcp: ['.config/kilo/kilo.jsonc', '.config/kilo/kilo.json'],
    projectMcp: ['.kilo/kilo.jsonc', 'kilo.jsonc', '.kilo/kilo.json', 'kilo.json'],
    homeSettings: [], homeInstructions: ['.config/kilo/AGENTS.md'], projectInstructions: ['AGENTS.md'],
    credentialFiles: [],
  },
  {
    id: 'windsurf', name: 'Windsurf / Devin Desktop', kind: 'coding',
    homeSkills: ['.codeium/windsurf/skills'], projectSkills: ['.windsurf/skills', '.devin/skills'],
    homeMcp: ['.config/devin/mcp_config.json', '.codeium/windsurf/mcp_config.json'],
    projectMcp: ['.devin/mcp_config.json', '.windsurf/mcp_config.json'],
    homeSettings: [], homeInstructions: ['.codeium/windsurf/memories/global_rules.md'],
    projectInstructions: ['AGENTS.md', '.windsurfrules'],
    credentialFiles: [],
  },
  {
    id: 'goose', name: 'Goose', kind: 'coding',
    homeSkills: ['.config/goose/skills'], projectSkills: [],
    homeMcp: ['.config/goose/config.yaml'], projectMcp: [],
    homeSettings: [], homeInstructions: ['.config/goose/.goosehints'],
    projectInstructions: ['.goosehints', 'AGENTS.md'],
    credentialFiles: [],
  },
  {
    id: 'copilot', name: 'GitHub Copilot', kind: 'coding',
    homeSkills: [], projectSkills: ['.github/skills'],
    homeMcp: [], projectMcp: ['.vscode/mcp.json'],
    homeSettings: [], homeInstructions: [], projectInstructions: ['.github/muse-instructions.md', 'AGENTS.md'],
    credentialFiles: [],
  },
  {
    id: 'qoder', name: 'Qoder', kind: 'coding',
    homeSkills: ['.qoder/skills', '.qoder-cn/skills'], projectSkills: ['.qoder/skills'],
    homeMcp: ['.qoder/settings.json', '.qoder-cn/settings.json', '.qoder/mcp.json'],
    projectMcp: ['.qoder/settings.json', '.qoder/mcp.json'],
    homeSettings: [], homeInstructions: ['.qoder/AGENTS.md', '.qoder-cn/AGENTS.md'],
    projectInstructions: ['AGENTS.md'],
    credentialFiles: [],
  },
  {
    id: 'openclaw', name: 'OpenClaw', kind: 'personal',
    homeSkills: ['.openclaw/workspace/skills'], projectSkills: ['skills'],
    homeMcp: [], projectMcp: [],
    homeSettings: ['.openclaw/openclaw.json'],
    homeInstructions: ['.openclaw/workspace/AGENTS.md', '.openclaw/workspace/SOUL.md'],
    projectInstructions: ['AGENTS.md', 'SOUL.md'],
    credentialFiles: [],
    memoryFiles: ['.openclaw/workspace/MEMORY.md'],
    taskFiles: ['.openclaw/workspace/HEARTBEAT.md', '.openclaw/cron/jobs.json'],
  },
  {
    id: 'hermes', name: 'Hermes', kind: 'personal',
    homeSkills: ['.hermes/skills'], projectSkills: ['skills'],
    homeMcp: [], projectMcp: [],
    homeSettings: ['.hermes/config.yaml'],
    homeInstructions: ['.hermes/SOUL.md'], projectInstructions: ['SOUL.md'],
    credentialFiles: ['.hermes/.env'],
    memoryFiles: ['.hermes/memories/MEMORY.md'],
    taskFiles: [],
  },
];

// ---------------------------------------------------------------- fs helpers
const exists = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
function readText(p, maxBytes = 2_000_000) {
  try {
    const st = fs.statSync(p);
    if (!st.isFile() || st.size > maxBytes) return null;
    return fs.readFileSync(p, 'utf8');
  } catch { return null; }
}
function listDir(p) {
  try { return fs.readdirSync(p, { withFileTypes: true }); } catch { return []; }
}
function walk(p, depth, out = []) {
  if (depth < 0 || !isDir(p)) return out;
  for (const e of listDir(p)) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const full = path.join(p, e.name);
    out.push(full);
    if (e.isDirectory()) walk(full, depth - 1, out);
  }
  return out;
}

// ---------------------------------------------------------------- patterns
const SECRET_RE = /(sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/;
const SECRET_KEY_RE = /["']?(api[_-]?key|apikey|access[_-]?token|auth[_-]?token|token|secret|password|passwd|bearer|private[_-]?key)["']?\s*[:=]\s*["']?([^"'\s$#][^"'\s#]{7,})/i;
const PLACEHOLDER_RE = /(your[-_ ]|example|placeholder|changeme|xxxx|\.\.\.|<[^>]+>|\$\{|process\.env|os\.environ|env\(|redacted|dummy|sample|test[-_]?key)/i;
export function hasPlaintextSecret(text) {
  if (SECRET_RE.test(text)) return true;
  for (const line of text.split('\n')) {
    const m = line.match(SECRET_KEY_RE);
    if (m && !PLACEHOLDER_RE.test(m[2]) && !PLACEHOLDER_RE.test(line)) return true;
  }
  return false;
}
const CURL_PIPE_SH_RE = /\b(curl|wget)\b[^|\n]*\|\s*(sudo\s+)?(ba)?sh\b/;
const BROAD_PERM_RE = /(bypassPermissions|dangerously-skip-permissions|--yolo\b|"\*"\s*,\s*"\*"|Bash\(\*\)|allow[^\n]{0,40}\bBash\b[^\n]{0,10}\*)/;
const SKILL_RISK_RE = /(ignore (all )?(previous|prior|above) instructions|忽略(之前|以上|上面)的(指令|指示)|~\/\.ssh|~\/\.aws\/credentials|\.env\b[^\n]{0,60}(send|upload|post|发送|上传)|exfiltrate)/i;
const CONFLICT_PAIRS = [
  // Side A = ask-first / do-not-auto-commit (same stance, incl. "do not
  // commit without asking"); Side B = commit without asking.
  [/不要(自动)?提交|提交前(先)?(问|确认)|ask before (committing|pushing)|do not commit without asking|never commit without asking|don'?t commit automatically|do not commit automatically|never auto[- ]?commit/i,
   /自动提交|auto[- ]?commit|commit automatically|commit without asking|do not ask|不用(问|确认)|no need to ask/i, '提交策略'],
  [/用中文(回复|回答)|reply in chinese/i, /用英文(回复|回答)|reply in english/i, '回复语言'],
  [/不要(运行|执行)测试|(?<!never )(?<!don't )(?<!do not )skip (the )?tests/i, /(必须|总是)(运行|跑)测试|always run (the )?tests|never skip (the )?tests/i, '测试策略'],
  [/只读|read[- ]only/i, /可以(直接)?(修改|写入|删除)|feel free to (edit|delete|modify)/i, '读写权限'],
];
const OVERDUE_RE = /(?:TODO|FIXME|待办|提醒|截止|deadline)[^\n]{0,40}?(\d{4}-\d{2}-\d{2})/gi;
const FAILURE_RE = /\b(failed|failure|error|timeout|timed out|失败|超时|报错)\b/gi;

function parseFrontmatter(text) {
  if (!text.startsWith('---')) return null;
  const end = text.indexOf('\n---', 3);
  if (end === -1) return null;
  const block = text.slice(3, end);
  const fields = {};
  for (const line of block.split('\n')) {
    const m = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (m) fields[m[1]] = m[2].trim();
  }
  return fields;
}

function parseMcpServers(file, text) {
  // Returns { servers: [{name, command, args, envKeys}], invalid: bool }
  if (file.endsWith('.yaml') || file.endsWith('.yml')) {
    // Goose: extensions: <name>: {cmd, args, type: stdio}
    const servers = [];
    const ext = text.split(/^extensions:\s*$/m)[1] || '';
    for (const m of ext.matchAll(/^ {2}([A-Za-z0-9_-]+):\s*\n((?: {4}.*\n?)*)/gm)) {
      const cmd = (m[2].match(/cmd:\s*(\S+)/) || [])[1];
      if (!cmd) continue;
      const argsRaw = (m[2].match(/args:\s*\[([^\]]*)\]/) || [])[1] || '';
      servers.push({ name: m[1], command: cmd, args: argsRaw.split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean) });
    }
    return { servers, invalid: false };
  }
  if (file.endsWith('.toml')) {
    const servers = [];
    const re = /\[mcp_servers\.([A-Za-z0-9_-]+)\]([\s\S]*?)(?=\n\[|$)/g;
    let m;
    while ((m = re.exec(text))) {
      const body = m[2];
      const cmd = (body.match(/command\s*=\s*"([^"]*)"/) || [])[1] || '';
      const argsRaw = (body.match(/args\s*=\s*\[([^\]]*)\]/) || [])[1] || '';
      const args = [...argsRaw.matchAll(/"([^"]*)"/g)].map((x) => x[1]);
      servers.push({ name: m[1], command: cmd, args });
    }
    return { servers, invalid: false };
  }
  try {
    const cleaned = file.endsWith('.jsonc')
      ? text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1').replace(/,(\s*[}\]])/g, '$1')
      : text;
    const json = JSON.parse(cleaned);
    const map = json.mcpServers || json.servers || (json.mcp && (json.mcp.servers || json.mcp)) || {};
    const servers = Object.entries(map).map(([name, v]) => ({
      name,
      command: Array.isArray(v && v.command) ? v.command[0] || '' : (v && v.command) || '',
      args: Array.isArray(v && v.args) ? v.args.map(String) : [],
    }));
    return { servers, invalid: false };
  } catch {
    return { servers: [], invalid: true };
  }
}

// Rough token estimate: CJK chars ~1 token / 1.5 chars, other text ~1 / 4.
// Labeled as an estimate everywhere it is shown; no tokenizer dependency.
export function estimateTokens(text) {
  if (!text) return 0;
  let cjk = 0;
  for (const ch of text) if (ch >= '一' && ch <= '鿿') cjk++;
  return Math.round(cjk / 1.5 + (text.length - cjk) / 4);
}

export function isUnpinned(server) {
  const cmd = path.basename(server.command || '');
  if (!['npx', 'uvx', 'bunx', 'pnpm'].includes(cmd)) return false;
  const args = server.args || [];
  const isLocal = (a) => a.startsWith('.') || a.startsWith('/') || a.startsWith('file:');
  const pinnedSpec = (spec) => {
    if (!spec || isLocal(spec)) return true; // local path: nothing to pin
    const exact = (v) => /^\d+\.\d+\.\d+([-.+][0-9A-Za-z-.]+)?$/.test(v);
    if (spec.includes('==')) return exact(spec.split('==')[1]); // uvx pkg==1.2.3
    const at = spec.lastIndexOf('@');
    if (at <= 0) return false;
    return exact(spec.slice(at + 1));
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--from' && args[i + 1]) return !pinnedSpec(args[i + 1]);
    if (a.startsWith('--from=')) return !pinnedSpec(a.slice(7));
    if (a === '--package' && args[i + 1]) return !pinnedSpec(args[i + 1]);
    if (a.startsWith('--package=')) return !pinnedSpec(a.slice(10));
  }
  const pkg = args.find((a) => !a.startsWith('-') && a !== 'dlx');
  if (!pkg) return false;
  return !pinnedSpec(pkg);
}

// ---------------------------------------------------------------- main scan
// Scoring from a findings list (per-rule deduct capped at 30). Exported so
// CLI filters (--min-severity/--baseline) can rescore what they display.
export function scoreFindings(findings, coverage = { memory: true, tasks: true }) {
  const scores = {};
  for (const d of DIMENSIONS) {
    const byRule = {};
    for (const f of findings.filter((x) => x.dimension === d)) {
      byRule[f.rule] = (byRule[f.rule] || 0) + SEVERITY_DEDUCT[f.severity];
    }
    const deduct = Object.values(byRule).reduce((sum, v) => sum + Math.min(v, 30), 0);
    scores[d] = Math.max(0, 100 - deduct);
  }
  if (!coverage.memory) scores.memory = null;
  if (!coverage.tasks) scores.tasks = null;
  const WEIGHTS = { security: 0.3, config: 0.25, memory: 0.15, tasks: 0.15, bloat: 0.15 };
  const active = DIMENSIONS.filter((d) => scores[d] !== null);
  const weightSum = active.reduce((sum, d) => sum + WEIGHTS[d], 0);
  const total = Math.round(active.reduce((sum, d) => sum + scores[d] * WEIGHTS[d], 0) / weightSum);
  const grade = total >= 90 ? '总体健康' : total >= 75 ? '基本健康' : total >= 60 ? '需要关注' : '问题较多';
  return { scores, total, grade };
}

export function scan({ home = os.homedir(), project = process.cwd(), now = new Date(), agent = null, ignore = [] } = {}) {
  const findings = [];
  const ignoreSet = new Set(ignore.map((x) => String(x).toUpperCase()));
  const add = (rule, dimension, severity, agentName, file, message, fix) => {
    if (ignoreSet.has(rule)) return;
    findings.push({ rule, dimension, severity, agent: agentName, path: displayPath(file, home, project), message, fix });
  };

  const agentsFound = [];
  let memoryChecked = false;
  let tasksChecked = false;
  const context = []; // per-agent loaded/skipped context matrix
  const allSkills = []; // {name, agent, file, description}
  const allMcp = [];    // {name, agent, file}
  const scannedMcpFiles = new Set();
  const scannedInstructionFiles = new Set();

  function checkInstruction(file, text, agentName, ctxAdd) {
    const lines = text.split('\n').length;
    if (lines > 300 || text.length > 20000) {
      add('CFG04', 'config', 'low', agentName, file,
        `指令文件 ${lines} 行 / ${text.length} 字，每轮对话都全量进上下文，且越长越容易被模型忽略`,
        '精简到 200 行以内，细节拆到按需加载的 skills/references');
    }
    for (const [a, b, topic] of CONFLICT_PAIRS) {
      const clauses = text.split(/[。；;.!?\n]/);
      const neg = clauses.some((c) => a.test(c));
      const pos = clauses.some((c) => b.test(c) && !a.test(c));
      if (neg && pos) {
        add('CFG05', 'config', 'low', agentName, file,
          `指令文件里「${topic}」疑似有互相矛盾的要求（启发式检测，需人工确认）`,
          '只保留一条，并写明例外条件');
      }
    }
    for (const m of text.matchAll(/@([\w./-]+\.md)\b/g)) {
      const ref = path.resolve(path.dirname(file), m[1]);
      if (!exists(ref)) {
        add('CFG06', 'config', 'low', agentName, file,
          `指令文件引用了不存在的 @${m[1]}，这部分指令实际没生效`,
          '修正路径或删除失效引用');
        if (ctxAdd) ctxAdd('instruction', `@${m[1]}`, ref, 0, 'skipped', '引用的文件不存在，没生效');
      }
    }
    if (hasPlaintextSecret(text)) {
      add('SEC01', 'security', 'high', agentName, file,
        '指令文件里疑似写了明文密钥（报告不展示原文）',
        '移出指令文件，改用环境变量，并轮换该密钥');
    }
  }

  for (const adapter of ADAPTERS) {
    if (agent && !adapter.id.includes(agent.toLowerCase()) && !adapter.name.toLowerCase().includes(agent.toLowerCase())) continue;
    const skillDirs = [
      ...adapter.homeSkills.map((d) => path.join(home, d)),
      ...adapter.projectSkills.map((d) => path.join(project, d)),
    ];
    const mcpFiles = [
      ...adapter.homeMcp.map((d) => path.join(home, d)),
      ...adapter.projectMcp.map((d) => path.join(project, d)),
    ];
    const settingsFiles = adapter.homeSettings.map((d) => path.join(home, d));
    const instructionFiles = [
      ...adapter.homeInstructions.map((d) => path.join(home, d)),
      ...adapter.projectInstructions.map((d) => path.join(project, d)),
    ];
    const homeDirs = [...adapter.homeSkills, ...adapter.homeMcp, ...adapter.homeInstructions]
      .map((d) => d.split('/').slice(0, d.startsWith('.config/') ? 2 : 1).join('/'));
    const present =
      homeDirs.some((d) => isDir(path.join(home, d))) ||
      skillDirs.some((d) => isDir(d) && listDir(d).length > 0) ||
      mcpFiles.some((f) => exists(f) && !f.endsWith(`${path.sep}.mcp.json`)) ||
      settingsFiles.some(exists) ||
      adapter.homeInstructions.some((d) => exists(path.join(home, d))) ||
      (adapter.memoryFiles || []).some((d) => exists(path.join(home, d))) ||
      adapter.projectInstructions.some((d) => d.includes('/') && exists(path.join(project, d)));
    if (!present) continue;
    agentsFound.push({ id: adapter.id, name: adapter.name, kind: adapter.kind });
    const ctx = { id: adapter.id, name: adapter.name, kind: adapter.kind, entries: [] };
    context.push(ctx);
    const ctxAdd = (type, label, file, tokens, status = 'loaded', reason = null) =>
      ctx.entries.push({ type, label, path: displayPath(file, home, project), tokens, status, reason });

    // ---- skills
    const seenSkillDirs = new Set();
    for (const dir of skillDirs) {
      if (!isDir(dir) || seenSkillDirs.has(dir)) continue;
      seenSkillDirs.add(dir);
      for (const entry of listDir(dir)) {
        const full = path.join(dir, entry.name);
        // System-managed skill containers (e.g. Codex ~/.codex/skills/.system
        // with .codex-system-skills.marker) are not user misplacements.
        if (entry.name === '.system' || entry.name.startsWith('.')) continue;
        if (entry.isDirectory() && listDir(full).some((e) => e.name.endsWith('-system-skills.marker'))) continue;
        if (entry.isDirectory()) {
          const skillFile = path.join(full, 'SKILL.md');
          if (!exists(skillFile)) {
            // nested one level too deep?
            const nested = walk(full, 2).filter((f) => path.basename(f) === 'SKILL.md');
            if (nested.length) {
              add('CFG03', 'config', 'medium', adapter.name, full,
                `技能「${entry.name}」多套了一层目录，SKILL.md 不在技能根目录，agent 加载不到`,
                '把 SKILL.md 移到技能目录根部：skills/<名字>/SKILL.md');
              ctxAdd('skill', entry.name, full, 0, 'skipped', 'SKILL.md 多套一层目录，加载不到');
            }
            continue;
          }
          checkSkill(skillFile, entry.name);
        } else if (entry.name.endsWith('.md')) {
          checkSkill(full, entry.name.replace(/\.md$/, ''));
        }
      }
    }
    function checkSkill(file, dirName) {
      const text = readText(file);
      if (text === null) return;
      const fm = parseFrontmatter(text);
      if (!fm || !fm.name || !fm.description) {
        add('CFG01', 'config', 'medium', adapter.name, file,
          `技能「${dirName}」缺少 frontmatter 的 name/description，多数 agent 会静默忽略它`,
          '在 SKILL.md 顶部补上 --- name: ... description: ... ---');
      }
      const name = (fm && fm.name) || dirName;
      let real = file; try { real = fs.realpathSync(file); } catch {}
      const hash = crypto.createHash('sha1').update(text).digest('hex');
      allSkills.push({ name, agent: adapter.name, file, real, hash });
      if (!fm || !fm.name || !fm.description) {
        ctxAdd('skill', name, file, 0, 'skipped', '缺 frontmatter name/description，被静默忽略');
      } else {
        // Only name+description sit in context every turn; body loads on trigger.
        ctxAdd('skill', name, file, estimateTokens(`${fm.name} ${fm.description}`));
      }
      if (SKILL_RISK_RE.test(text)) {
        add('SEC06', 'security', 'high', adapter.name, file,
          `技能「${name}」含有高风险指令（覆盖指令/读取凭据目录/外发数据类表述），装之前请人工审一遍`,
          '逐行审查该 SKILL.md 及其脚本，确认来源可信再保留');
      }
      if (CURL_PIPE_SH_RE.test(text)) {
        add('SEC03', 'security', 'high', adapter.name, file,
          `技能「${name}」里有 curl|sh 式远程执行命令`,
          '改为下载后审阅再执行，或锁定版本与校验和');
      }
    }

    // ---- MCP + settings
    for (const file of [...new Set([...mcpFiles, ...settingsFiles])]) {
      const text = readText(file);
      if (text === null) continue;
      if (hasPlaintextSecret(text)) {
        add('SEC01', 'security', 'high', adapter.name, file,
          '配置文件里疑似写了明文密钥/token（报告不展示原文）',
          '改用环境变量引用，如 ${API_KEY}，并轮换已暴露的密钥');
      }
      if (BROAD_PERM_RE.test(text)) {
        add('SEC04', 'security', 'medium', adapter.name, file,
          '配置里有过宽权限（跳过确认/通配放行类设置）',
          '收窄到具体命令白名单，危险操作保留确认');
      }
      if (CURL_PIPE_SH_RE.test(text)) {
        add('SEC03', 'security', 'high', adapter.name, file,
          '配置/hooks 里有 curl|sh 式远程执行命令',
          '改为下载后审阅再执行，或锁定版本与校验和');
      }
    }
    for (const file of [...new Set(mcpFiles)]) {
      const firstScan = !scannedMcpFiles.has(file);
      scannedMcpFiles.add(file);
      const text = readText(file);
      if (text === null) continue;
      const { servers, invalid } = parseMcpServers(file, text);
      if (invalid) {
        if (firstScan) add('CFG07', 'config', 'medium', adapter.name, file,
          'MCP 配置文件不是合法 JSON，agent 会整份忽略它',
          '用 JSON 校验工具修复语法后重启 agent');
        ctxAdd('mcp', path.basename(file), file, 0, 'skipped', '不是合法 JSON，整份被忽略');
        continue;
      }
      for (const s of servers) {
        // Tool-list tokens are unknowable without starting the server; we
        // never spawn servers, so MCP entries carry tokens: null.
        ctxAdd('mcp', s.name, file, null);
        if (!firstScan) continue;
        allMcp.push({ name: s.name, agent: adapter.name, file });
        if (isUnpinned(s)) {
          add('SEC02', 'security', 'medium', adapter.name, file,
            `MCP 服务「${s.name}」用 npx/uvx 拉取但未锁定版本，上游被投毒或改版会直接进你的 agent`,
            '把包名写成 name@x.y.z 锁定版本');
        }
      }
    }

    // ---- instructions
    for (const file of [...new Set(instructionFiles)]) {
      const firstScan = !scannedInstructionFiles.has(file);
      scannedInstructionFiles.add(file);
      const text = readText(file);
      if (text === null) continue;
      ctxAdd('instruction', path.basename(file), file, estimateTokens(text));
      if (!firstScan) continue;
      checkInstruction(file, text, adapter.name, ctxAdd);
    }

    // ---- credential file permissions (stat only, never read content)
    for (const rel of adapter.credentialFiles || []) {
      const file = path.join(home, rel);
      try {
        const st = fs.statSync(file);
        if (process.platform !== 'win32' && (st.mode & 0o077) !== 0) {
          add('SEC05', 'security', 'medium', adapter.name, file,
            '凭据文件权限过宽，同机其他用户可读',
            `chmod 600 ${displayPath(file, home, project)}`);
        }
      } catch { /* absent is fine */ }
    }

    // ---- personal agent: memory + tasks
    for (const rel of adapter.memoryFiles || []) {
      const file = path.join(home, rel);
      const text = readText(file);
      if (text !== null) ctxAdd('memory', path.basename(file), file, estimateTokens(text));
      checkMemoryFile(file, adapter.name);
    }
    for (const rel of adapter.taskFiles || []) {
      const file = path.join(home, rel);
      const text = readText(file);
      if (text !== null) tasksChecked = true;
      if (text !== null && text.trim().length < 20) {
        add('TASK01', 'tasks', 'low', adapter.name, file,
          '任务/心跳文件存在但几乎是空的，定时检查可能在空转烧 token',
          '要么写明要检查什么，要么关掉对应的定时任务');
      }
    }
  }

  // ---- project-level config not covered by any detected agent (CI case:
  // repo has CLAUDE.md/.mcp.json but no global agent install on this machine)
  {
    const projectFiles = [
      { file: path.join(project, '.mcp.json'), type: 'mcp' },
      { file: path.join(project, 'CLAUDE.md'), type: 'instruction' },
      { file: path.join(project, 'AGENTS.md'), type: 'instruction' },
    ].filter(({ file, type }) => !agent && exists(file) &&
      !(type === 'mcp' ? scannedMcpFiles.has(file) : scannedInstructionFiles.has(file)));
    if (projectFiles.length) {
      const ctx = { id: 'project', name: '项目配置', kind: 'project', entries: [] };
      context.push(ctx);
      if (!agentsFound.length) agentsFound.push({ id: 'project', name: '项目配置', kind: 'project' });
      for (const { file, type } of projectFiles) {
        const text = readText(file);
        if (text === null) continue;
        if (type === 'mcp' && hasPlaintextSecret(text)) {
          add('SEC01', 'security', 'high', '项目配置', file,
            '项目配置文件里疑似写了明文密钥/token（报告不展示原文）',
            '改用环境变量引用，如 ${API_KEY}，并轮换已暴露的密钥');
        }
        if (type === 'mcp') {
          const { servers, invalid } = parseMcpServers(file, text);
          if (invalid) {
            add('CFG07', 'config', 'medium', '项目配置', file,
              'MCP 配置文件不是合法 JSON，agent 会整份忽略它', '用 JSON 校验工具修复语法后重启 agent');
            ctx.entries.push({ type, label: '.mcp.json', path: displayPath(file, home, project), tokens: 0, status: 'skipped', reason: '不是合法 JSON，整份被忽略' });
          } else {
            for (const srv of servers) {
              allMcp.push({ name: srv.name, agent: '项目配置', file });
              ctx.entries.push({ type, label: srv.name, path: displayPath(file, home, project), tokens: null, status: 'loaded', reason: null });
              if (isUnpinned(srv)) add('SEC02', 'security', 'medium', '项目配置', file,
                `MCP 服务「${srv.name}」用 npx/uvx 拉取但未锁定版本，上游被投毒或改版会直接进你的 agent`,
                '把包名写成 name@x.y.z 锁定版本');
            }
          }
        } else {
          ctx.entries.push({ type, label: path.basename(file), path: displayPath(file, home, project), tokens: estimateTokens(text), status: 'loaded', reason: null });
          checkInstruction(file, text, '项目配置', (t, label, f, tokens, status, reason) =>
            ctx.entries.push({ type: t, label, path: displayPath(f, home, project), tokens, status, reason }));
        }
      }
    }
  }

  // ---- generic workspace scan (personal agent living in the project dir)
  for (const name of ['MEMORY.md', 'memory/MEMORY.md']) {
    checkMemoryFile(path.join(project, name), '工作区');
  }
  const heartbeat = path.join(project, 'HEARTBEAT.md');
  const hbText = readText(heartbeat);
  if (hbText !== null) tasksChecked = true;
  if (hbText !== null && hbText.trim().length < 20) {
    add('TASK01', 'tasks', 'low', '工作区', heartbeat,
      'HEARTBEAT.md 几乎是空的，心跳检查可能在空转烧 token',
      '写明心跳要检查什么，或关掉心跳');
  }
  // overdue TODOs + stale memory notes + recent failure logs in workspace
  const workspaceFiles = [
    ...['TODO.md', 'TASKS.md', 'notes.md'].map((n) => path.join(project, n)),
    ...walk(path.join(project, 'memory'), 1),
    ...walk(path.join(project, 'logs'), 1),
    ...listDir(project).filter((e) => e.isFile() && /\.log$/.test(e.name)).map((e) => path.join(project, e.name)),
  ].filter((f) => /\.(md|log|txt)$/.test(f) && exists(f));
  if (['TODO.md', 'TASKS.md'].some((n) => exists(path.join(project, n)))) tasksChecked = true;
  for (const file of workspaceFiles.slice(0, 400)) {
    const text = readText(file, 500_000);
    if (text === null) continue;
    for (const line of text.split('\n')) {
      if (!/(TODO|FIXME|待办|提醒|截止|deadline)/i.test(line)) continue;
      if (/(已完成|已关闭|done|closed|取消|cancelled|- \[x\])/i.test(line)) continue;
      const dm = line.match(/(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/);
      if (!dm) continue;
      const due = new Date(`${dm[1]}-${dm[2].padStart(2, '0')}-${dm[3].padStart(2, '0')}T23:59:59`);
      if (due < now) {
        add('TASK03', 'tasks', 'medium', '工作区', file,
          `有一条带日期的待办已过期（${dm[1]}-${dm[2].padStart(2, '0')}-${dm[3].padStart(2, '0')}），可能承诺了但没闭环`,
          '确认是否已完成：完成就标注关闭，没完成就重新排期');
        break;
      }
    }
    if (file.endsWith('.log')) {
      const st = fs.statSync(file);
      const ageDays = (now - st.mtime) / 86400000;
      const failures = (text.match(FAILURE_RE) || []).length;
      if (ageDays <= 7 && failures >= 5) {
        add('TASK02', 'tasks', 'medium', '工作区', file,
          `最近 7 天的日志里有 ${failures} 处失败/超时记录，某个定时任务或通道可能持续出问题`,
          '翻日志确认是哪个任务在失败，修好或停掉它');
      }
    }
  }

  function checkMemoryFile(file, agentName) {
    const text = readText(file);
    if (text === null) return;
    memoryChecked = true;
    if (text.length > 50000) {
      add('MEM03', 'memory', 'low', agentName, file,
        `记忆文件 ${text.length} 字，臃肿的记忆会挤占上下文并稀释重要事实`,
        '归档旧记录，只留当前有效的事实');
    }
    if (hasPlaintextSecret(text)) {
      add('MEM04', 'memory', 'high', agentName, file,
        '记忆文件里疑似存了明文密钥（报告不展示原文）',
        '立即移出并轮换该密钥，记忆只记存放位置不记值');
    }
    try {
      const st = fs.statSync(file);
      const ageDays = (now - st.mtime) / 86400000;
      if (ageDays > 90 && /(待办|承诺|提醒|TODO|未完成|pending)/i.test(text)) {
        add('MEM01', 'memory', 'low', agentName, file,
          `记忆文件 ${Math.floor(ageDays)} 天没更新，里面还有未完成事项的记录，可能已经过期`,
          '过一遍旧承诺：完成的标注关闭，过期的删除');
      }
    } catch { /* ignore */ }
    // contradiction heuristic: same subject line asserted and negated
    const lines = text.split('\n').map((l) => l.trim()).filter((l) => l.length > 8);
    const seen = new Map();
    for (const line of lines) {
      const negated = /(已取消|不再|没有|未|not |no longer|cancelled|canceled)/i.test(line);
      const key = line.replace(/(已取消|不再|没有|正在|已经|已|未|not |no longer|cancelled|canceled)/gi, '').replace(/[\s，。,.：:；;、-]/g, '').slice(0, 40);
      if (seen.has(key) && seen.get(key) !== negated) {
        add('MEM02', 'memory', 'medium', agentName, file,
          '记忆里同一件事同时有肯定和否定两种说法，agent 会随机信一边',
          '保留最新一条，旧的标注已被取代');
        break;
      }
      seen.set(key, negated);
    }
  }

  // ---- cross-agent checks
  const skillByName = new Map();
  for (const s of allSkills) {
    if (!skillByName.has(s.name)) skillByName.set(s.name, []);
    skillByName.get(s.name).push(s);
  }
  for (const [name, list] of skillByName) {
    const physical = [...new Map(list.map((x) => [x.real, x])).values()];
    if (physical.length > 1) {
      const agents = [...new Set(list.map((x) => x.agent))];
      const forked = new Set(physical.map((x) => x.hash)).size > 1;
      add('CFG02', 'config', 'low', agents.join(' / '), physical[0].file,
        forked
          ? `技能「${name}」有 ${physical.length} 份不同内容（${agents.join('、')}），版本已分叉，行为会飘`
          : `技能「${name}」在 ${physical.length} 处重复安装（内容一致，${agents.join('、')}）`,
        '保留一份到共享目录 ~/.agents/skills，其余删除');
    }
  }
  const mcpByName = new Map();
  for (const s of allMcp) {
    if (!mcpByName.has(s.name)) mcpByName.set(s.name, []);
    mcpByName.get(s.name).push(s);
  }
  for (const [name, list] of mcpByName) {
    if (list.length > 1) {
      add('CFG08', 'config', 'low', [...new Set(list.map((x) => x.agent))].join(' / '), list[0].file,
        `MCP 服务「${name}」在 ${list.length} 处重复配置，改一处漏一处`,
        '统一到一处配置，其余引用或删除');
    }
  }
  if (new Set(allSkills.map((x) => x.real)).size > 50) {
    add('BLOAT01', 'bloat', 'low', '全部', project,
      `一共装了 ${new Set(allSkills.map((x) => x.real)).size} 个技能，技能目录本身每轮都要进上下文，太多会稀释触发准确率`,
      '删掉 3 个月没用过的技能');
  }
  // contextTokens filled from context matrix totals below (single source)
  if (allMcp.length > 15) {
    add('BLOAT03', 'bloat', 'low', '全部', project,
      `一共配了 ${allMcp.length} 个 MCP 服务，工具清单越长模型越容易选错工具`,
      '按项目拆分，只启用当前需要的服务');
  }

  for (const ctx of context) {
    ctx.totalTokens = ctx.entries
      .filter((e) => e.status === 'loaded' && typeof e.tokens === 'number')
      .reduce((sum, e) => sum + e.tokens, 0);
    ctx.loaded = ctx.entries.filter((e) => e.status === 'loaded').length;
    ctx.skipped = ctx.entries.filter((e) => e.status === 'skipped').length;
    ctx.entries.sort((a, b) => (b.tokens || 0) - (a.tokens || 0));
  }
  const contextTokens = context.length ? Math.max(...context.map((c) => c.totalTokens)) : 0;
  if (contextTokens > 8000) {
    const worst = context.reduce((a, b) => (b.totalTokens > a.totalTokens ? b : a));
    add('BLOAT02', 'bloat', 'medium', worst.name, project,
      `${worst.name} 固定上下文估算约 ${contextTokens} tokens/轮（下界，不含 MCP 工具清单），还没开始干活先烧一截`,
      '精简指令文件，技能描述写短一点');
  }

  const { scores, total, grade } = scoreFindings(findings, { memory: memoryChecked, tasks: tasksChecked });

  findings.sort((a, b) =>
    SEVERITY_DEDUCT[b.severity] - SEVERITY_DEDUCT[a.severity] || a.rule.localeCompare(b.rule));

  return {
    generatedAt: now.toISOString(),
    agents: agentsFound,
    context,
    inventory: { skills: new Set(allSkills.map((x) => x.real)).size, mcpServers: allMcp.length, contextTokens },
    scores, total, grade, findings, coverage: { memory: memoryChecked, tasks: tasksChecked },
  };
}

function displayPath(file, home, project) {
  if (file.startsWith(home)) return '~' + file.slice(home.length);
  if (file.startsWith(project)) return '.' + file.slice(project.length);
  return file;
}
