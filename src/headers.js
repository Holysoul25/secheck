const CHECKS = [
  { header: 'strict-transport-security', label: 'HSTS', weight: 20,
    fix: 'Agrega Strict-Transport-Security: max-age=31536000; includeSubDomains' },
  { header: 'content-security-policy', label: 'CSP', weight: 25,
    fix: "Define una Content-Security-Policy, ej: default-src 'self'" },
  { header: 'x-frame-options', label: 'X-Frame-Options', weight: 15,
    fix: 'Agrega X-Frame-Options: DENY (o frame-ancestors en CSP)' },
  { header: 'x-content-type-options', label: 'X-Content-Type-Options', weight: 15,
    fix: 'Agrega X-Content-Type-Options: nosniff' },
  { header: 'referrer-policy', label: 'Referrer-Policy', weight: 10,
    fix: 'Agrega Referrer-Policy: strict-origin-when-cross-origin' },
  { header: 'permissions-policy', label: 'Permissions-Policy', weight: 5,
    fix: 'Agrega Permissions-Policy para limitar cámara, micrófono, etc.' },
];

export async function auditWeb(url) {
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  const res = await fetch(url, { redirect: 'follow' });
  const headers = res.headers;
  const results = [];
  let score = 0;

  // HTTPS
  const isHttps = new URL(res.url).protocol === 'https:';
  results.push({
    label: 'HTTPS', ok: isHttps,
    fix: 'Usa HTTPS y redirige todo el tráfico HTTP',
  });
  if (isHttps) score += 10;

  // Cabeceras de seguridad
  for (const c of CHECKS) {
    const present = headers.has(c.header);
    results.push({ label: c.label, ok: present, fix: c.fix });
    if (present) score += c.weight;
  }

  // Información expuesta
  const leaks = [];
  const server = headers.get('server');
  const powered = headers.get('x-powered-by');
  if (server && /\d/.test(server)) leaks.push(`server: ${server}`);
  if (powered) leaks.push(`x-powered-by: ${powered}`);

  results.push({
    label: 'Info del servidor oculta', ok: leaks.length === 0,
    fix: `Oculta: ${leaks.join(', ')}`,
  });

  return { url: res.url, status: res.status, score: Math.min(score, 100), results };
}