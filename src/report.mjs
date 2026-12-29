// Terminal + HTML report rendering for agent-checkup.
const DIM_LABEL = {
  security: '安全', config: '配置', memory: '记忆', tasks: '任务与通道', bloat: '臃肿',
};
const SEV_LABEL = { high: '高', medium: '中', low: '低' };
const SEV_ICON = { high: '🔴', medium: '🟠', low: '🟡' };


// Brand-tinted monogram tiles (drawn, no external assets / network).
const AGENT_ICON = {
  'claude-code': ['#D97757', 'C'], codex: ['#111827', 'Cx'], cursor: ['#1F2937', 'Cu'],
  opencode: ['#2563EB', 'OC'], gemini: ['#7C3AED', 'G'], cline: ['#0EA5E9', 'Cl'],
  kilo: ['#F59E0B', 'K'], windsurf: ['#0891B2', 'W'], goose: ['#16A34A', 'Go'],
  copilot: ['#24292F', 'Co'], qoder: ['#6D28D9', 'Q'], dsh: ['#4F46E5', 'DS'],
  'kimi-code': ['#111111', 'Ki'], trae: ['#00B4A2', 'T'], codebuddy: ['#0052D9', 'CB'],
  zcode: ['#3859FF', 'Z'], workbuddy: ['#07C160', 'WB'], openclaw: ['#DC2626', '🦞'],
  hermes: ['#B45309', 'H'], project: ['#64748B', '项'],
};
function agentIcon(id) {
  const [bg, label] = AGENT_ICON[id] || ['#0F766E', 'A'];
  const fs = label.length > 1 ? 9 : 11;
  return `<svg class="agent-icon" viewBox="0 0 20 20" aria-hidden="true"><rect width="20" height="20" rx="6" fill="${bg}"/><text x="10" y="14" text-anchor="middle" font-size="${fs}" font-weight="700" fill="#fff" font-family="inherit">${label}</text></svg>`;
}

const TYPE_LABEL = { instruction: '指令', skill: '技能', mcp: 'MCP', memory: '记忆' };

export function renderContext(r) {
  const lines = ['', 'Agent 体检 — 上下文 / token 矩阵', '   每个 Agent 每轮实际加载什么、跳过什么（token 为估算）', ''];
  if (!r.context || r.context.length === 0) {
    lines.push('   没在本机发现已知的 Agent 配置。', '');
    return lines.join('\n');
  }
  for (const ctx of r.context) {
    lines.push(`   ${ctx.name} — 固定上下文约 ${ctx.totalTokens} tokens/轮 · 加载 ${ctx.loaded} 项 · 跳过 ${ctx.skipped} 项`);
    for (const e of ctx.entries) {
      if (e.status === 'skipped') {
        lines.push(`      ✗ [${TYPE_LABEL[e.type]}] ${e.label} — 跳过：${e.reason}（${e.path}）`);
      } else if (e.tokens === null) {
        lines.push(`      ✓ [${TYPE_LABEL[e.type]}] ${e.label} — 工具清单 token 未知（不启动 server 无法测）（${e.path}）`);
      } else {
        lines.push(`      ✓ [${TYPE_LABEL[e.type]}] ${e.label} — 约 ${e.tokens} tokens（${e.path}）`);
      }
    }
    lines.push('');
  }
  lines.push('   说明：技能只算 name+description（正文触发时才加载）；MCP 工具清单需启动 server 才能测，本工具只读不启动，故不估算。');
  lines.push('');
  return lines.join('\n');
}

export function renderTerminal(r) {
  const lines = [];
  lines.push('');
  lines.push('Agent 体检 — 体检报告');
  lines.push(`   ${new Date(r.generatedAt).toLocaleString('zh-CN')}`);
  lines.push('');
  if (r.agents.length === 0) {
    lines.push('   没在本机发现已知的 Agent 配置（Claude Code / Codex / DSH / Kimi / TRAE / CodeBuddy / OpenClaw / Hermes）。');
    lines.push('   如果你的 Agent 装在别处，用 --home 指定目录再试。');
    return lines.join('\n');
  }
  lines.push(`   检出 Agent：${r.agents.map((a) => a.name).join('、')}`);
  lines.push(`   家底：${r.inventory.skills} 个技能 · ${r.inventory.mcpServers} 个 MCP 服务 · 单 Agent 固定上下文最高约 ${r.inventory.contextTokens} tokens/轮（下界）`);
  if (r.context && r.context.length) {
    lines.push('   上下文矩阵（每轮固定占用，估算）：');
    for (const ctx of r.context) {
      lines.push(`      ${ctx.name}：约 ${ctx.totalTokens} tokens · 加载 ${ctx.loaded} 项${ctx.skipped ? ` · 跳过 ${ctx.skipped} 项` : ''}`);
    }
    lines.push('      明细加 --context 看每个 Agent 加载/跳过了什么');
  }
  lines.push('');
  lines.push(`   综合评分 ${r.total}/100 — ${r.grade}`);
  for (const [dim, label] of Object.entries(DIM_LABEL)) {
    const score = r.scores[dim];
    if (score === null) { lines.push(`   ${label.padEnd(6, '　')} ${'░'.repeat(20)} N/A（无检测对象）`); continue; }
    const bar = '█'.repeat(Math.round(score / 5)) + '░'.repeat(20 - Math.round(score / 5));
    lines.push(`   ${label.padEnd(6, '　')} ${bar} ${score}`);
  }
  lines.push('');
  if (r.findings.length === 0) {
    lines.push('   ✅ 没查出问题，总体健康。');
  } else {
    lines.push(`   查出 ${r.findings.length} 处问题（按严重程度排序）：`);
    lines.push('');
    for (const f of r.findings) {
      lines.push(`   ${SEV_ICON[f.severity]} [${f.rule}·${SEV_LABEL[f.severity]}] ${f.agent} — ${f.message}`);
      lines.push(`      位置：${f.path}`);
      lines.push(`      建议：${f.fix}`);
    }
  }
  lines.push('');
  lines.push('   本报告只读生成：扫描阶段不发起网络请求、未修改任何配置、未展示任何密钥原文。');
  lines.push('');
  return lines.join('\n');
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const scoreColor = (s) => (s >= 90 ? '#14B8A6' : s >= 75 ? '#F59E0B' : s >= 60 ? '#F97316' : '#EF4444');
const SEV_COLOR = { high: '#EF4444', medium: '#F59E0B', low: '#EAB308' };
const warnIcon = (color) => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none;margin-top:2px"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.5"/></svg>`;

export function renderHtml(r) {
  const date = new Date(r.generatedAt);
  const dateStr = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
  const healthy = r.total >= 90;
  const circ = 2 * Math.PI * 58;
  const offset = (circ * (1 - r.total / 100)).toFixed(1);
  const dimRows = Object.entries(DIM_LABEL).map(([dim, label]) => {
    const score = r.scores[dim];
    if (score === null) return `<div class="dim"><div class="dim-head"><span>${label}</span><b>N/A</b></div><div class="bar"></div></div>`;
    return `<div class="dim"><div class="dim-head"><span>${label}</span><b>${score}</b></div><div class="bar"><div class="fill" style="width:${score}%;background:${scoreColor(score)}"></div></div></div>`;
  }).join('');
  const maxSev = r.findings.some((f) => f.severity === 'high') ? 'high'
    : r.findings.some((f) => f.severity === 'medium') ? 'medium'
    : r.findings.length ? 'low' : null;
  const riskBadge = maxSev
    ? `<span class="risk" style="color:${SEV_COLOR[maxSev]};background:${SEV_COLOR[maxSev]}14;border-color:${SEV_COLOR[maxSev]}40">${r.findings.length} 项 · ${SEV_LABEL[maxSev]}风险</span>`
    : '<span class="risk ok-badge">无风险项</span>';
  const maxCtx = Math.max(1, ...(r.context || []).map((c) => c.totalTokens));
  const ctxRows = (r.context || []).map((ctx) => `
      <div class="dim"><div class="dim-head"><span>${esc(ctx.name)}<span class="ctx-meta">加载 ${ctx.loaded} 项${ctx.skipped ? ` · 跳过 ${ctx.skipped} 项` : ''}</span></span><b>约 ${ctx.totalTokens} tokens/轮</b></div>
      <div class="bar"><div class="fill" style="width:${Math.round(ctx.totalTokens / maxCtx * 100)}%;background:#14B8A6"></div></div></div>`).join('');
  const findingRows = r.findings.length === 0
    ? '<div class="ok">未发现问题，你的 Agent 状态很好。</div>'
    : r.findings.map((f) => `
      <div class="finding">
        ${warnIcon(SEV_COLOR[f.severity])}
        <div>
          <div class="f-msg">${esc(f.message)} <span class="f-tag">${esc(f.rule)} · ${esc(f.agent)}</span></div>
          <div class="f-meta">${esc(f.fix)}</div>
          <div class="f-path"><code>${esc(f.path)}</code></div>
        </div>
      </div>`).join('');
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agent 体检报告 ${r.total}/100</title>
<style>
  *{box-sizing:border-box}
  body{font-family:"Noto Sans SC",-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#EDF2F6;color:#0F172A;margin:0;padding:36px 20px}
  .card{max-width:820px;margin:0 auto;background:linear-gradient(160deg,#FFFFFF,#F4F8FB);border:1px solid #E2E8F0;border-radius:24px;padding:32px;box-shadow:0 32px 80px rgba(15,23,42,.12)}
  .top{display:flex;justify-content:space-between;align-items:center}
  .brand{display:flex;align-items:center;gap:12px}
  .logo{width:38px;height:38px;border-radius:11px;background:linear-gradient(145deg,#0F766E,#14B8A6);display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(20,184,166,.35)}
  .brand-name{font-size:17px;font-weight:700;letter-spacing:.5px}
  .brand-sub{font-size:11px;color:#94A3B8;letter-spacing:2px;margin-top:1px}
  .status{display:flex;align-items:center;gap:7px;background:#F0FDF9;border:1px solid #99F6E4;color:#0F766E;font-size:12px;padding:6px 12px;border-radius:99px}
  .status.warn{background:#FFFBEB;border-color:#FDE68A;color:#B45309}
  .dot{width:6px;height:6px;border-radius:50%;background:#14B8A6}
  .status.warn .dot{background:#F59E0B}
  .grid{display:grid;grid-template-columns:200px 1fr;gap:16px;margin-top:26px}
  @media(max-width:640px){.grid{grid-template-columns:1fr}}
  .panel{background:#fff;border:1px solid #E8EEF4;border-radius:18px;padding:20px 22px;box-shadow:0 12px 32px rgba(15,23,42,.06)}
  .score-panel{text-align:center;padding:22px 16px}
  .inventory{font-size:12px;color:#64748B;margin-top:8px;line-height:1.7}
  .agents{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
  .agent-chip{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:#134E4A;background:#F0FDF9;border:1px solid #99F6E4;padding:4px 12px 4px 5px;border-radius:99px}
  .agent-icon{width:20px;height:20px;flex:none}
  .panel-title{font-size:11px;letter-spacing:2.5px;color:#94A3B8;margin-bottom:14px}
  .dim{margin:11px 0}
  .dim-head{display:flex;justify-content:space-between;font-size:13px;color:#334155}
  .dim-head b{color:#0F172A;font-variant-numeric:tabular-nums}
  .bar{height:6px;background:#EEF2F7;border-radius:99px;margin-top:6px;overflow:hidden}
  .fill{height:100%;border-radius:99px}
  .ctx-meta{color:#94A3B8;font-size:11px;margin-left:8px}
  .findings{margin-top:16px}
  .findings-head{display:flex;justify-content:space-between;align-items:center}
  .findings-head .panel-title{margin-bottom:0}
  .risk{font-size:11px;padding:3px 9px;border-radius:99px;border:1px solid}
  .ok-badge{color:#0F766E;background:#F0FDF9;border-color:#99F6E4}
  .finding{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #F1F5F9}
  .finding:last-child{border-bottom:none;padding-bottom:2px}
  .f-msg{font-size:13.5px;line-height:1.55}
  .f-tag{font-size:11px;color:#94A3B8;margin-left:4px}
  .f-meta{font-size:12px;color:#94A3B8;margin-top:2px}
  .f-path{margin-top:4px}
  code{font-size:11px;color:#64748B;background:#F4F8FB;border:1px solid #E8EEF4;padding:2px 6px;border-radius:6px;word-break:break-all}
  .ok{font-size:13.5px;color:#0F766E;padding:10px 0 2px}
  footer{display:flex;justify-content:space-between;color:#94A3B8;font-size:11px;margin-top:20px;letter-spacing:1px}
</style></head><body><div class="card">
  <div class="top">
    <div class="brand">
      <div class="logo"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.5-6 4 12L16 12h5"/></svg></div>
      <div><div class="brand-name">Agent 体检</div><div class="brand-sub">HEALTH REPORT</div></div>
    </div>
    <div class="status${healthy ? '' : ' warn'}"><span class="dot"></span>${esc(r.grade)}</div>
  </div>
  <div class="grid">
    <div class="panel score-panel">
      <svg viewBox="0 0 140 140" style="width:132px;height:132px">
        <defs><linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2DD4BF"/><stop offset="1" stop-color="#0D9488"/></linearGradient></defs>
        <circle cx="70" cy="70" r="58" fill="none" stroke="#E8EEF4" stroke-width="10"/>
        <circle cx="70" cy="70" r="58" fill="none" stroke="url(#ring)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset}" transform="rotate(-90 70 70)"/>
        <text x="70" y="76" text-anchor="middle" font-size="42" font-weight="700" fill="#0F172A">${r.total}</text>
        <text x="70" y="96" text-anchor="middle" font-size="10" fill="#94A3B8" letter-spacing="2">/ 100</text>
      </svg>
      <div class="inventory">${r.inventory.skills} 个技能 · ${r.inventory.mcpServers} 个 MCP<br>单 Agent 固定上下文最高约 ${r.inventory.contextTokens} tokens/轮（下界）</div>
    </div>
    <div class="panel">
      <div class="panel-title">五维评分</div>
      ${dimRows}
    </div>
  </div>
  <div class="panel findings"><div class="panel-title">检出 ${r.agents.length} 个 Agent</div><div class="agents">${r.agents.length ? r.agents.map((a) => `<span class="agent-chip">${agentIcon(a.id)}${esc(a.name)}</span>`).join('') : '<span class="agent-chip">未检出 Agent</span>'}</div></div>
  ${ctxRows ? `<div class="panel findings"><div class="panel-title">上下文矩阵 · 每轮固定占用（估算）</div>${ctxRows}</div>` : ''}
  <div class="panel findings">
    <div class="findings-head"><span class="panel-title">待处理问题</span>${riskBadge}</div>
    ${findingRows}
  </div>
  <footer><span>只读扫描 · 扫描不联网 · 不展示密钥 · agent-physical</span><span>${dateStr}</span></footer>
</div></body></html>`;
}
