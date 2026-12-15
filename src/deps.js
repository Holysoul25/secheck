import { readFile } from 'node:fs/promises';
import path from 'node:path';

const OSV = 'https://api.osv.dev/v1';

async function readPackages(dir) {
  let lock;
  try {
    lock = JSON.parse(await readFile(path.join(dir, 'package-lock.json'), 'utf8'));
  } catch {
    throw new Error('No encontré package-lock.json. Ejecuta "npm install" en el proyecto primero.');
  }

  const seen = new Map();
  for (const [key, info] of Object.entries(lock.packages ?? {})) {
    if (!key || !info.version) continue; // "" es el proyecto raíz
    const name = key.split('node_modules/').pop();
    seen.set(`${name}@${info.version}`, { name, version: info.version });
  }
  return [...seen.values()];
}

async function queryBatch(pkgs) {
  const found = []; // { pkg, ids }
  for (let i = 0; i < pkgs.length; i += 500) {
    const chunk = pkgs.slice(i, i + 500);
    const res = await fetch(`${OSV}/querybatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        queries: chunk.map((p) => ({
          package: { name: p.name, ecosystem: 'npm' },
          version: p.version,
        })),
      }),
    });
    if (!res.ok) throw new Error(`OSV respondió ${res.status}`);
    const data = await res.json();
    data.results.forEach((r, idx) => {
      if (r.vulns?.length) found.push({ pkg: chunk[idx], ids: r.vulns.map((v) => v.id) });
    });
  }
  return found;
}

async function getVuln(id) {
  const res = await fetch(`${OSV}/vulns/${id}`);
  return res.ok ? res.json() : null;
}

function fixedVersion(vuln, name) {
  for (const a of vuln.affected ?? []) {
    if (a.package?.name !== name) continue;
    for (const r of a.ranges ?? []) {
      const fixed = r.events?.find((e) => e.fixed)?.fixed;
      if (fixed) return fixed;
    }
  }
  return null;
}

export async function auditDeps(dir = '.') {
  const pkgs = await readPackages(dir);
  const found = await queryBatch(pkgs);

  // Detalles de cada vulnerabilidad única (de a 10 en paralelo)
  const uniqueIds = [...new Set(found.flatMap((f) => f.ids))];
  const details = new Map();
  for (let i = 0; i < uniqueIds.length; i += 10) {
    const chunk = uniqueIds.slice(i, i + 10);
    const vulns = await Promise.all(chunk.map(getVuln));
    vulns.forEach((v, idx) => v && details.set(chunk[idx], v));
  }

  const findings = [];
  for (const { pkg, ids } of found) {
    for (const id of ids) {
      const v = details.get(id);
      if (!v) continue;
      findings.push({
        package: pkg.name,
        version: pkg.version,
        id,
        severity: (v.database_specific?.severity ?? 'UNKNOWN').toUpperCase(),
        summary: v.summary ?? 'Sin descripción',
        fixedIn: fixedVersion(v, pkg.name),
      });
    }
  }

  const order = { CRITICAL: 0, HIGH: 1, MODERATE: 2, LOW: 3, UNKNOWN: 4 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  return { scanned: pkgs.length, findings };
}