#!/usr/bin/env node
// agent-physical CLI — 给所有 Agent 体检
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { scan, scoreFindings } from './scan.mjs';
import { renderTerminal, renderHtml, renderContext } from './report.mjs';

const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const RANK = { low: 1, medium: 2, high: 3 };
const args = process.argv.slice(2);
const opts = {
  project: process.cwd(), home: undefined, json: false, html: null, failOn: null,
  context: false, agent: null, ignore: [], minSeverity: null,
  baseline: null, writeBaseline: null, sarif: false,
};

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--json') opts.json = true;
  else if (a === '--sarif') opts.sarif = true;
  else if (a === '--context') opts.context = true;
  else if (a === '--html') opts.html = (args[i + 1] && !args[i + 1].startsWith('-')) ? args[++i] : 'checkup-report.html';
  else if (a === '--home') opts.home = args[++i];
  else if (a === '--fail-on') opts.failOn = args[++i];
  else if (a === '--agent') opts.agent = args[++i];
  else if (a === '--ignore') opts.ignore.push(...String(args[++i] || '').split(',').filter(Boolean));
  else if (a === '--min-severity') opts.minSeverity = args[++i];
  else if (a === '--baseline') opts.baseline = args[++i];
  else if (a === '--write-baseline') opts.writeBaseline = args[++i];
  else if (a === '-h' || a === '--help') { printHelp(); process.exit(0); }
  else if (a === '-v' || a === '--version') { console.log(`agent-physical ${VERSION}`); process.exit(0); }
  else if (!a.startsWith('-')) opts.project = path.resolve(a);
  else { console.error(`未知参数：${a}`); printHelp(); process.exit(2); }
}

function printHelp() {
  console.log(`Agent 体检 (agent-physical) — 给所有 Agent 做一次只读体检

用法：
  npx agent-physical [项目目录] [选项]

选项：
  --html [文件]        额外生成一张可截图分享的 HTML 体检卡（默认 checkup-report.html）
  --context            只看上下文/token 矩阵：每个 Agent 实际加载/跳过了什么
  --json               输出 JSON 报告（供 CI / 脚本消费，含 context 矩阵）
  --sarif              输出 SARIF 2.1.0（供 GitHub code scanning 等 CI 消费）
  --agent <名字>       只体检匹配的 Agent（如 claude、codex、kimi）
  --ignore <规则,...>  忽略指定规则（如 --ignore SEC02,CFG02）；也可在项目 .agent-physical.json 写 {"ignore":[...]}
  --min-severity <级别> 只显示 high|medium|low 及以上的问题
  --baseline <文件>    只报基线之外的新问题（CI 增量门禁）
  --write-baseline <文件> 把当前问题写成基线文件
  --home <目录>        指定用户目录（默认当前用户 $HOME，测试或多账号时用）
  --fail-on <级别>     发现 high|medium|low 及以上问题时以非零码退出（CI 门禁）
  -h, --help           帮助
  -v, --version        版本

覆盖：19 个 Agent — Claude Code · Codex · Cursor · OpenCode · Gemini CLI · Cline · Kilo Code · Windsurf · Goose · Copilot · Qoder · DeepSeek Harness · Kimi Code · TRAE · CodeBuddy · ZCode · WorkBuddy · OpenClaw · Hermes
承诺：只读扫描、扫描阶段不发起网络请求、不修改配置、不展示任何密钥原文。`);
}

for (const [flag, val] of [['--fail-on', opts.failOn], ['--min-severity', opts.minSeverity]]) {
  if (val && !RANK[val]) { console.error(`${flag} 只接受 high|medium|low，收到：${val}`); process.exit(2); }
}

// Project-level ignore config: .agent-physical.json {"ignore": ["SEC02"]}
const cfgPath = path.join(opts.project, '.agent-physical.json');
if (fs.existsSync(cfgPath)) {
  try {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (Array.isArray(cfg.ignore)) opts.ignore.push(...cfg.ignore);
  } catch (e) {
    console.error(`警告：${cfgPath} 解析失败，ignore 配置未生效（${e.message}）`);
  }
}

const report = scan({ home: opts.home, project: opts.project, agent: opts.agent, ignore: opts.ignore });
if (opts.agent && report.agents.length === 0) {
  console.error(`--agent ${opts.agent} 没有匹配到任何已检出的 Agent（可试 claude/codex/kimi/trae/codebuddy/zcode/workbuddy/openclaw/hermes/dsh）`);
  process.exit(2);
}

// Stable fingerprint: dynamic numbers in messages (line counts, token
// counts, failure counts) are normalized so minor edits don't resurrect
// baselined findings.
const findingKey = (f) => `${f.rule}|${f.agent}|${f.path}|${f.message.replace(/\d[\d,]*/g, '#')}`;
if (opts.minSeverity) {
  report.findings = report.findings.filter((f) => RANK[f.severity] >= RANK[opts.minSeverity]);
}
if (opts.writeBaseline) {
  fs.writeFileSync(opts.writeBaseline, JSON.stringify({
    generatedAt: report.generatedAt,
    findings: report.findings.map((f) => ({ key: findingKey(f), rule: f.rule, severity: f.severity, agent: f.agent, path: f.path })),
  }, null, 2));
  if (!opts.json && !opts.sarif) console.log(`   基线已写入：${opts.writeBaseline}（${report.findings.length} 条${opts.minSeverity ? '，已按 --min-severity 过滤' : ''}）`);
}
if (opts.baseline) {
  let base = [];
  try { base = JSON.parse(fs.readFileSync(opts.baseline, 'utf8')).findings || []; }
  catch { console.error(`基线文件读不了：${opts.baseline}`); process.exit(2); }
  const known = new Set(base.map((f) => f.key));
  report.findings = report.findings.filter((f) => !known.has(findingKey(f)));
}
// Rescore so displayed score/grade always matches displayed findings.
Object.assign(report, scoreFindings(report.findings, report.coverage));

function sarifUri(p) {
  if (p.startsWith('./')) return p.slice(2);
  const abs = path.resolve(p.startsWith('~/') ? path.join(opts.home || os.homedir(), p.slice(2)) : p);
  return 'file://' + abs.split(path.sep).map(encodeURIComponent).join('/');
}
function renderSarif(r) {
  const level = { high: 'error', medium: 'warning', low: 'note' };
  const rules = [...new Map(r.findings.map((f) => [f.rule, f])).values()].map((f) => ({
    id: f.rule, name: f.rule,
    shortDescription: { text: `${f.rule} (${f.dimension})` },
    defaultConfiguration: { level: level[f.severity] },
  }));
  return JSON.stringify({
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'agent-physical', version: VERSION, informationUri: 'https://github.com/huangyuheng/agent-physical', rules } },
      results: r.findings.map((f) => ({
        ruleId: f.rule, level: level[f.severity],
        message: { text: `${f.agent}: ${f.message} 建议：${f.fix}` },
        locations: [{ physicalLocation: { artifactLocation: { uri: sarifUri(f.path) } } }],
      })),
    }],
  }, null, 2);
}

if (opts.sarif) {
  console.log(renderSarif(report));
} else if (opts.json) {
  console.log(JSON.stringify(report, null, 2));
} else if (opts.context) {
  console.log(renderContext(report));
} else {
  console.log(renderTerminal(report));
}
if (opts.html) {
  fs.writeFileSync(opts.html, renderHtml(report));
  if (!opts.json && !opts.sarif) console.log(`   HTML 体检卡已生成：${opts.html}\n`);
}

if (opts.failOn && report.findings.some((f) => RANK[f.severity] >= RANK[opts.failOn])) {
  process.exit(1);
}
