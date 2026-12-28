// Terminal + HTML report rendering for agent-haomai.
const DIM_LABEL = {
  security: '安全', config: '配置', memory: '记忆', tasks: '任务与通道', bloat: '臃肿',
};
const SEV_LABEL = { high: '高', medium: '中', low: '低' };
const SEV_ICON = { high: '🔴', medium: '🟠', low: '🟡' };

export function renderTerminal(r) {
  const lines = [];
  lines.push('');
  lines.push('🩺 Agent 号脉 — 体检报告');
  lines.push(`   ${new Date(r.generatedAt).toLocaleString('zh-CN')}`);
  lines.push('');
  if (r.agents.length === 0) {
    lines.push('   没在本机发现已知的 Agent 配置（Claude Code / Codex / DSH / Kimi / TRAE / CodeBuddy / OpenClaw / Hermes）。');
    lines.push('   如果你的 Agent 装在别处，用 --home 指定目录再试。');
    return lines.join('\n');
  }
  lines.push(`   检出 Agent：${r.agents.map((a) => a.name).join('、')}`);
  lines.push(`   家底：${r.inventory.skills} 个技能 · ${r.inventory.mcpServers} 个 MCP 服务 · 固定上下文约 ${r.inventory.contextTokens} tokens/轮`);
  lines.push('');
  lines.push(`   综合评分 ${r.total}/100 — ${r.grade}`);
  for (const [dim, label] of Object.entries(DIM_LABEL)) {
    const score = r.scores[dim];
    const bar = '█'.repeat(Math.round(score / 5)) + '░'.repeat(20 - Math.round(score / 5));
    lines.push(`   ${label.padEnd(6, '　')} ${bar} ${score}`);
  }
  lines.push('');
  if (r.findings.length === 0) {
    lines.push('   ✅ 没查出问题，脉象平稳。');
  } else {
    lines.push(`   查出 ${r.findings.length} 处问题（按严重程度排序）：`);
    lines.push('');
    for (const f of r.findings) {
      lines.push(`   ${SEV_ICON[f.severity]} [${f.rule}·${SEV_LABEL[f.severity]}] ${f.agent} — ${f.message}`);
      lines.push(`      位置：${f.path}`);
      lines.push(`      调理：${f.fix}`);
    }
  }
  lines.push('');
  lines.push('   本报告只读生成：未联网、未修改任何配置、未展示任何密钥原文。');
  lines.push('');
  return lines.join('\n');
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderHtml(r) {
  const dimRows = Object.entries(DIM_LABEL).map(([dim, label]) => {
    const score = r.scores[dim];
    const color = score >= 90 ? '#2e9e5b' : score >= 75 ? '#d9a514' : score >= 60 ? '#e07b24' : '#d64545';
    return `<div class="dim"><span class="dim-label">${label}</span><div class="bar"><div class="fill" style="width:${score}%;background:${color}"></div></div><span class="dim-score">${score}</span></div>`;
  }).join('');
  const findingRows = r.findings.length === 0
    ? '<p class="ok">✅ 没查出问题，脉象平稳。</p>'
    : r.findings.map((f) => `
      <div class="finding sev-${f.severity}">
        <div class="f-head">${SEV_ICON[f.severity]} <b>${esc(f.rule)}</b> · ${esc(f.agent)}</div>
        <div class="f-msg">${esc(f.message)}</div>
        <div class="f-meta">位置：<code>${esc(f.path)}</code></div>
        <div class="f-meta">调理：${esc(f.fix)}</div>
      </div>`).join('');
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agent 号脉 — 体检报告 ${r.total}/100</title>
<style>
  body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#f4f1ea;color:#26221c;margin:0;padding:24px}
  .card{max-width:760px;margin:0 auto;background:#fffdf8;border:1px solid #e3dccb;border-radius:16px;padding:28px 32px;box-shadow:0 4px 24px rgba(60,50,20,.08)}
  h1{font-size:22px;margin:0 0 4px} .sub{color:#8a8171;font-size:13px;margin-bottom:20px}
  .total{display:flex;align-items:baseline;gap:12px;margin:8px 0 18px}
  .total .num{font-size:56px;font-weight:700;line-height:1} .total .grade{font-size:18px;color:#8a6d1f}
  .dim{display:flex;align-items:center;gap:12px;margin:6px 0;font-size:14px}
  .dim-label{width:84px} .bar{flex:1;height:10px;background:#eee7d6;border-radius:5px;overflow:hidden}
  .fill{height:100%;border-radius:5px} .dim-score{width:32px;text-align:right;font-variant-numeric:tabular-nums}
  .inventory{color:#6b6353;font-size:13px;margin:16px 0 4px}
  h2{font-size:16px;margin:24px 0 10px}
  .finding{border-left:4px solid #ccc;padding:10px 14px;margin:10px 0;background:#faf7ef;border-radius:0 8px 8px 0}
  .sev-high{border-color:#d64545}.sev-medium{border-color:#e07b24}.sev-low{border-color:#d9a514}
  .f-head{font-size:13px;color:#6b6353}.f-msg{margin:4px 0;font-size:15px}
  .f-meta{font-size:13px;color:#6b6353} code{background:#f0ead9;padding:1px 5px;border-radius:4px}
  .ok{color:#2e9e5b} footer{color:#a39a86;font-size:12px;margin-top:24px}
</style></head><body><div class="card">
<h1>🩺 Agent 号脉 — 体检报告</h1>
<div class="sub">${esc(new Date(r.generatedAt).toLocaleString('zh-CN'))} · 只读扫描 · 未联网 · 未展示密钥原文</div>
<div class="total"><span class="num">${r.total}</span><span>/100</span><span class="grade">${esc(r.grade)}</span></div>
${dimRows}
<div class="inventory">检出 Agent：${esc(r.agents.map((a) => a.name).join('、') || '无')} · ${r.inventory.skills} 个技能 · ${r.inventory.mcpServers} 个 MCP 服务 · 固定上下文约 ${r.inventory.contextTokens} tokens/轮</div>
<h2>病灶清单（${r.findings.length}）</h2>
${findingRows}
<footer>由 agent-haomai 生成 · github.com/agent-haomai</footer>
</div></body></html>`;
}
