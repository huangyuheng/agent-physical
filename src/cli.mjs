#!/usr/bin/env node
// agent-checkup CLI — 给所有 Agent 体检
import fs from 'node:fs';
import path from 'node:path';
import { scan } from './scan.mjs';
import { renderTerminal, renderHtml, renderContext } from './report.mjs';

const args = process.argv.slice(2);
const opts = { project: process.cwd(), home: undefined, json: false, html: null, failOn: null, context: false };

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--json') opts.json = true;
  else if (a === '--context') opts.context = true;
  else if (a === '--html') opts.html = (args[i + 1] && !args[i + 1].startsWith('-')) ? args[++i] : 'checkup-report.html';
  else if (a === '--home') opts.home = args[++i];
  else if (a === '--fail-on') opts.failOn = args[++i];
  else if (a === '-h' || a === '--help') { printHelp(); process.exit(0); }
  else if (a === '-v' || a === '--version') { console.log('agent-physical ' + JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version); process.exit(0); }
  else if (!a.startsWith('-')) opts.project = path.resolve(a);
  else { console.error(`未知参数：${a}`); printHelp(); process.exit(2); }
}

function printHelp() {
  console.log(`Agent 体检 (agent-checkup) — 给所有 Agent 做一次只读体检

用法：
  node src/cli.mjs [项目目录] [选项]

选项：
  --html [文件]     额外生成一张可截图分享的 HTML 体检卡（默认 checkup-report.html）
  --context         只看上下文/token 矩阵：每个 Agent 实际加载/跳过了什么
  --json            输出 JSON 报告（供 CI / 脚本消费，含 context 矩阵）
  --home <目录>     指定用户目录（默认当前用户 $HOME，测试或多账号时用）
  --fail-on <级别>  发现 high|medium|low 及以上问题时以非零码退出（CI 门禁）
  -h, --help        帮助
  -v, --version     版本

覆盖：Claude Code · Codex · DeepSeek Harness · Kimi Code · TRAE · CodeBuddy · OpenClaw · Hermes
承诺：只读扫描、不联网、不修改配置、不展示任何密钥原文。`);
}

const report = scan({ home: opts.home, project: opts.project });

if (opts.json) {
  console.log(JSON.stringify(report, null, 2));
} else if (opts.context) {
  console.log(renderContext(report));
} else {
  console.log(renderTerminal(report));
}
if (opts.html) {
  fs.writeFileSync(opts.html, renderHtml(report));
  if (!opts.json) console.log(`   HTML 体检卡已生成：${opts.html}\n`);
}

if (opts.failOn) {
  const rank = { low: 1, medium: 2, high: 3 };
  if (!rank[opts.failOn]) { console.error(`--fail-on 只接受 high|medium|low，收到：${opts.failOn}`); process.exit(2); }
  const threshold = rank[opts.failOn];
  if (report.findings.some((f) => rank[f.severity] >= threshold)) process.exit(1);
}
