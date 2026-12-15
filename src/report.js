import { writeFileSync } from 'node:fs';
import path from 'node:path';

// Escapa todo texto externo (URLs, descripciones de OSV, respuesta de la IA)
const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const CSS = `
:root{--bg:#f6f7f9;--card:#fff;--text:#1c2330;--muted:#667085;--border:#e4e7ec;
--ok:#12805c;--warn:#b7791f;--bad:#c0392b;--crit:#8e1b10}
@media(prefers-color-scheme:dark){:root{--bg:#0f1319;--card:#171c25;--text:#e6e9ef;
--muted:#98a2b3;--border:#2a3140;--ok:#3ecf9a;--warn:#f0b84a;--bad:#ff7a6b;--crit:#ff5a48}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,sans-serif;padding:24px}
main{max-width:820px;margin:0 auto}
h1{font-size:1.4rem;margin:0 0 4px}
.sub{color:var(--muted);margin:0 0 24px;word-break:break-all}
.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:20px;margin-bottom:16px}
.score{font-size:3rem;font-weight:700;line-height:1}
.score small{font-size:1rem;color:var(--muted);font-weight:400}
.ok{color:var(--ok)}.warn{color:var(--warn)}.bad{color:var(--bad)}.crit{color:var(--crit)}
.row{padding:10px 0;border-top:1px solid var(--border)}
.row:first-child{border-top:0}
.fix{color:var(--muted);font-size:.9rem;margin-top:2px}
.tag{display:inline-block;font-size:.75rem;font-weight:700;padding:2px 8px;border-radius:999px;
border:1px solid currentColor;margin-right:8px}
.id{color:var(--muted);font-size:.85rem}
pre{white-space:pre-wrap;font:inherit;margin:0}
footer{color:var(--muted);font-size:.8rem;text-align:center;margin-top:24px}
`;

const scoreClass = (n) => (n >= 80 ? 'ok' : n >= 50 ? 'warn' : 'bad');
const sevClass = { CRITICAL: 'crit', HIGH: 'bad', MODERATE: 'warn', LOW: 'ok', UNKNOWN: 'muted' };

function webBody(r) {
  const rows = r.results
    .map(
      (c) => `<div class="row">
  <span class="${c.ok ? 'ok' : 'bad'}">${c.ok ? '✔' : '✘'}</span> <strong>${esc(c.label)}</strong>
  ${c.ok ? '' : `<div class="fix">→ ${esc(c.fix)}</div>`}
</div>`
    )
    .join('');
  return `<div class="card">
  <div class="score ${scoreClass(r.score)}">${r.score}<small> / 100</small></div>
</div>
<div class="card">${rows}</div>`;
}

function depsBody(r) {
  const summary = `<div class="card"><strong>${r.scanned}</strong> paquetes analizados ·
  <strong class="${r.findings.length ? 'bad' : 'ok'}">${r.findings.length}</strong> hallazgos</div>`;
  if (!r.findings.length)
    return summary + '<div class="card ok">✔ No se encontraron vulnerabilidades conocidas</div>';

  const rows = r.findings
    .map(
      (f) => `<div class="row">
  <span class="tag ${sevClass[f.severity] ?? ''}">${esc(f.severity)}</span>
  <strong>${esc(f.package)}@${esc(f.version)}</strong> <span class="id">${esc(f.id)}</span>
  <div>${esc(f.summary)}</div>
  ${f.fixedIn ? `<div class="fix ok">→ Actualiza a ${esc(f.fixedIn)} o superior</div>` : ''}
</div>`
    )
    .join('');
  return summary + `<div class="card">${rows}</div>`;
}

export function saveHtml(report, kind, aiText, file = 'secheck-report.html') {
  const title = kind === 'web' ? 'Auditoría web' : 'Auditoría de dependencias';
  const target = kind === 'web' ? report.url : 'Proyecto npm';
  const ai = aiText
    ? `<div class="card"><h2 style="margin-top:0;font-size:1.1rem">Análisis con IA</h2><pre>${esc(aiText)}</pre></div>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>secheck · ${esc(title)}</title><style>${CSS}</style></head>
<body><main>
<h1>${esc(title)}</h1>
<p class="sub">${esc(target)} · ${new Date().toLocaleString('es-CL')}</p>
${kind === 'web' ? webBody(report) : depsBody(report)}
${ai}
<footer>Generado con secheck</footer>
</main></body></html>`;

  const out = path.resolve(file);
  writeFileSync(out, html, 'utf8');
  return out;
}