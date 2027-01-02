import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';
import { ROOT } from './env';

const CRITERION_ID = /\b[A-Z]{2}-[A-Z]+-\d{3}\b/;
const EVIDENCE_TYPES = { screenshot: 'image/png', video: 'video/webm', trace: 'application/zip' };
const HTML_REPORT = path.join(ROOT, 'client/test-results/html');

const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trimEnd();

/** Keeps the newest passing and the newest failing run of a feature; each run is over 20 MB. */
function deleteOldRuns(featureFolder: string) {
  const kept = new Set<boolean>();
  const runs = readdirSync(featureFolder).filter((name) => /^\d{4}-\d\d-\d\dT/.test(name));
  for (const name of runs.sort().reverse()) {
    const folder = path.join(featureFolder, name);
    const summary = path.join(folder, 'summary.md');
    const passed = existsSync(summary) && /^# .*: PASSED$/m.test(readFileSync(summary, 'utf8'));
    if (kept.has(passed)) rmSync(folder, { recursive: true });
    else kept.add(passed);
  }
}

/** Reads the criteria from the first and third columns of the plan's table. */
function readPlan(file: string) {
  const criteria = new Map<string, string>();
  if (!existsSync(file)) return criteria;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim());
    if (new RegExp(`^${CRITERION_ID.source}$`).test(cells[1] ?? '')) {
      criteria.set(cells[1], cells[3] ?? '');
    }
  }
  return criteria;
}

/**
 * Writes testing/evidence/<feature>/<time>-<sha>/ for each feature that ran, where
 * <feature>.spec.ts is checked against testing/<feature>-test-plan.md. The run fails
 * unless every planned criterion has a passing test with complete evidence. In CI the
 * evidence must also describe exactly the commit that was checked out.
 */
export default class EvidenceReporter implements Reporter {
  private readonly results = new Map<string, { test: TestCase; result: TestResult }[]>();
  private readonly startedAt = new Date();
  private readonly commit = git('rev-parse', '--short', 'HEAD');
  private readonly changes = git(
    'status', '--porcelain', '--', 'client', 'server', 'testing', 'docker-compose.e2e.yml',
  );

  onBegin(_config: FullConfig, suite: Suite) {
    for (const test of suite.allTests()) {
      if (test.location.file.endsWith('.spec.ts')) {
        this.results.set(path.basename(test.location.file, '.spec.ts'), []);
      }
    }
  }

  onTestEnd(test: TestCase, result: TestResult) {
    this.results.get(path.basename(test.location.file, '.spec.ts'))?.push({ test, result });
  }

  async onEnd(run: FullResult) {
    let status = run.status;
    // Nothing ran: `--list`, or the app did not start. There is no evidence to write.
    if ([...this.results.values()].every((runs) => runs.length === 0)) return { status };
    for (const feature of this.results.keys()) {
      if (!this.writeFeature(feature) && status === 'passed') status = 'failed';
    }
    return { status };
  }

  printsToStdio() {
    return false;
  }

  private writeFeature(feature: string) {
    const time = this.startedAt.toISOString().slice(0, 19).replace(/:/g, '-');
    const folder = path.join(ROOT, 'testing/evidence', feature, `${time}-${this.commit}`);
    mkdirSync(folder, { recursive: true });

    const planFile = `testing/${feature}-test-plan.md`;
    const plan = readPlan(path.join(ROOT, planFile));
    const runs = this.results.get(feature)!;
    const rows: string[] = [];
    const problems: string[] = [];
    if (plan.size === 0) problems.push(`No criteria found in \`${planFile}\`.`);
    if (process.env.CI && this.changes) problems.push('The run changed or added tracked files.');

    for (const { test } of runs) {
      const id = test.title.match(CRITERION_ID)?.[0];
      if (!id || !plan.has(id)) problems.push(`Not in the plan: "${test.title}".`);
    }

    for (const [id, criterion] of plan) {
      const own = runs.filter(({ test }) => test.title.match(CRITERION_ID)?.[0] === id);
      const links: string[] = [];
      const missing = new Set<string>();
      for (const [index, { test, result }] of own.entries()) {
        const target = path.join(id, own.length > 1 ? String(index + 1) : '');
        const saved = this.saveAttachments(result, folder, target);
        links.push(...saved.links);
        for (const type of saved.missing) missing.add(type);
        if (result.error) {
          const message = (result.error.message ?? '').replace(/\u001b\[\d+m/g, '');
          problems.push(`${id}: ${test.title}\n\n  \`\`\`\n${message.replace(/^/gm, '  ')}\n  \`\`\``);
        }
      }

      let outcome = 'PASSED';
      if (own.length === 0) outcome = 'NOT COVERED';
      else if (own.some(({ result }) => result.status === 'skipped')) outcome = 'SKIPPED';
      else if (own.some(({ test, result }) => result.status !== 'passed' || !test.ok())) {
        outcome = 'FAILED';
      } else if (missing.size > 0) outcome = `EVIDENCE MISSING (${[...missing].join(', ')})`;

      if (outcome !== 'PASSED') problems.unshift(`${id}: ${outcome}`);
      rows.push(`| ${id} | ${criterion} | ${outcome} | ${links.join(', ') || '-'} |`);
    }

    if (existsSync(HTML_REPORT)) cpSync(HTML_REPORT, path.join(folder, 'html'), { recursive: true });

    const passed = problems.length === 0;
    writeFileSync(
      path.join(folder, 'summary.md'),
      [
        `# ${feature}: ${passed ? 'PASSED' : 'FAILED'}`,
        '',
        'Generated by `client/e2e/evidence-reporter.ts`. Do not edit.',
        '',
        `- Started: ${this.startedAt.toISOString()}`,
        `- Commit: ${this.commit}${this.changes ? ' **plus uncommitted changes** (listed below)' : ''}`,
        `- Plan: \`${planFile}\``,
        '- Report: [html/index.html](html/index.html)',
        '',
        '| ID | Criterion | Result | Evidence |',
        '|----|-----------|--------|----------|',
        ...rows,
        ...(passed ? [] : ['', '## Problems', '', ...problems.map((problem) => `- ${problem}`)]),
        ...(this.changes ? ['', '## Uncommitted changes', '', '```', this.changes, '```'] : []),
        '',
      ].join('\n'),
    );

    deleteOldRuns(path.dirname(folder));

    console.log(`\n[evidence] ${feature}: ${passed ? 'PASSED' : 'FAILED'}`);
    for (const problem of problems) console.log(`[evidence]   ${problem.split('\n')[0]}`);
    console.log(`[evidence] ${path.relative(ROOT, folder)}/summary.md`);
    return passed;
  }

  private saveAttachments(result: TestResult, folder: string, target: string) {
    const links: string[] = [];
    const types = new Set<string>();
    for (const { name, contentType, path: source, body } of result.attachments) {
      const extension = { 'image/png': '.png', 'video/webm': '.webm', 'application/zip': '.zip' }[
        contentType
      ];
      if (!extension || (!body && !(source && existsSync(source)))) continue;
      const file = path.join(target, `${name}${extension}`);
      mkdirSync(path.join(folder, target), { recursive: true });
      writeFileSync(path.join(folder, file), body ?? readFileSync(source!));
      links.push(`[${name}](${file})`);
      types.add(contentType);
    }
    const missing = Object.entries(EVIDENCE_TYPES)
      .filter(([, type]) => !types.has(type))
      .map(([label]) => label);
    return { links, missing };
  }
}
