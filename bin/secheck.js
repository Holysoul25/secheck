#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import { auditWeb } from '../src/headers.js';
import { auditDeps } from '../src/deps.js';
import { explain } from '../src/ai.js';
import { saveHtml } from '../src/report.js';

const program = new Command();
program.name('secheck').description('Auditor de seguridad web').version('0.1.0');

async function aiSection(report, kind, opts) {
  if (!opts.explain) return null;
  const text = await explain(report, kind);
  console.log(chalk.bold.cyan('Análisis con IA\n'));
  console.log(text + '\n');
  return text;
}

function htmlOut(report, kind, ai, opts) {
  if (!opts.html) return;
  const name = typeof opts.html === 'string' ? opts.html : 'secheck-report.html';
  console.log(chalk.green(`Reporte guardado en ${saveHtml(report, kind, ai, name)}\n`));
}

program
  .command('web <url>')
  .description('Audita cabeceras y configuración de una URL')
  .option('--json', 'Salida en JSON')
  .option('--explain', 'Explicación y prioridades con IA')
  .option('--html [archivo]', 'Guarda un reporte HTML')
  .action(async (url, opts) => {
    try {
      const report = await auditWeb(url);
      if (opts.json) return console.log(JSON.stringify(report, null, 2));

      console.log(chalk.bold(`\nAuditoría: ${report.url}\n`));
      for (const r of report.results) {
        console.log(r.ok ? chalk.green(`✔ ${r.label}`) : chalk.red(`✘ ${r.label}`));
        if (!r.ok) console.log(chalk.gray(`   → ${r.fix}`));
      }
      const color = report.score >= 80 ? chalk.green : report.score >= 50 ? chalk.yellow : chalk.red;
      console.log(`\nPuntaje: ${color.bold(report.score + '/100')}\n`);

      const ai = await aiSection(report, 'web', opts);
      htmlOut(report, 'web', ai, opts);
    } catch (err) {
      console.error(chalk.red(`Error: ${err.message}`));
      process.exit(1);
    }
  });

program
  .command('deps [dir]')
  .description('Busca dependencias npm con vulnerabilidades conocidas')
  .option('--json', 'Salida en JSON')
  .option('--explain', 'Explicación y prioridades con IA')
  .option('--html [archivo]', 'Guarda un reporte HTML')
  .action(async (dir = '.', opts) => {
    try {
      const report = await auditDeps(dir);
      if (opts.json) return console.log(JSON.stringify(report, null, 2));

      const paint = {
        CRITICAL: chalk.red.bold, HIGH: chalk.red, MODERATE: chalk.yellow,
        LOW: chalk.blue, UNKNOWN: chalk.gray,
      };

      console.log(chalk.bold(`\nPaquetes analizados: ${report.scanned}\n`));
      if (report.findings.length === 0) {
        console.log(chalk.green('✔ No se encontraron vulnerabilidades conocidas\n'));
      } else {
        for (const f of report.findings) {
          console.log(`${paint[f.severity](`[${f.severity}]`)} ${f.package}@${f.version}  ${chalk.gray(f.id)}`);
          console.log(`   ${f.summary}`);
          if (f.fixedIn) console.log(chalk.green(`   → Actualiza a ${f.fixedIn} o superior`));
        }
        console.log(chalk.bold(`\nTotal: ${report.findings.length} hallazgos\n`));
      }

      const ai = report.findings.length ? await aiSection(report, 'deps', opts) : null;
      htmlOut(report, 'deps', ai, opts);

      // Útil para CI: falla si hay algo grave
      if (report.findings.some((f) => ['CRITICAL', 'HIGH'].includes(f.severity))) process.exit(1);
    } catch (err) {
      console.error(chalk.red(`Error: ${err.message}`));
      process.exit(1);
    }
  });

program.parse();