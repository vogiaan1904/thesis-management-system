// Tests the /feature workflow itself: runs it on a saved task in a clean copy of the
// repository, then grades the result with tests the agent never saw. See README.md.
import { execFileSync, spawn } from 'node:child_process';
import {
  cpSync, createWriteStream, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

const HERE = import.meta.dirname;
const ROOT = path.resolve(HERE, '../..');
const APP = ['client/src', 'server/src', 'server/prisma'];
const TESTS = ['client/e2e', 'testing'];
// The workflow under test comes from the working tree, and everything else from the case
const WORKFLOW = [
  '.claude/skills', '.claude/agents', '.claude/rules', '.claude/hooks', '.claude/settings.json',
  'CLAUDE.md', 'client/CLAUDE.md', 'server/CLAUDE.md',
];

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    check: { type: 'boolean', default: false },
    'plan-only': { type: 'boolean', default: false },
    model: { type: 'string', default: 'claude-opus-5-6' },
    budget: { type: 'string', default: '20' },
  },
});
const caseName = positionals[0];
const caseDir = path.join(HERE, caseName ?? '');
if (!caseName || !existsSync(path.join(caseDir, 'case.json'))) {
  console.error('Usage: node evals/feature/run.mjs <case> [--check | --plan-only] [--model <id>] [--budget <usd>]');
  process.exit(2);
}
const task = JSON.parse(readFileSync(path.join(caseDir, 'case.json'), 'utf8'));
const results = path.join(HERE, 'results', caseName, new Date().toISOString().slice(0, 23).replace(/[:.]/g, '-'));
const workspace = mkdtempSync(path.join(tmpdir(), 'feature-eval-'));
mkdirSync(results, { recursive: true });

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trimEnd();
const log = (message) => console.log(`[eval] ${message}`);

/** A copy of the base commit with no history and no remote, so nothing leaks in or out. */
function checkout(name) {
  const folder = path.join(workspace, name);
  mkdirSync(folder);
  const archive = execFileSync('git', ['archive', task.baseCommit], { cwd: ROOT, maxBuffer: 2 ** 30 });
  execFileSync('tar', ['-x', '-C', folder], { input: archive });
  rmSync(path.join(folder, 'evals'), { recursive: true, force: true });
  for (const half of ['client', 'server']) {
    // Copy-on-write where the disk supports it
    const copy = process.platform === 'darwin' ? ['-cR'] : ['-R', '--reflink=auto'];
    execFileSync('cp', [...copy, path.join(ROOT, half, 'node_modules'), path.join(folder, half)]);
  }
  return folder;
}

function commitAll(folder) {
  git(folder, 'init', '-q', '-b', 'dev');
  git(folder, 'add', '-A');
  git(folder, '-c', 'user.name=eval', '-c', 'user.email=eval@example.com', 'commit', '-qm', 'Base');
}

function replace(from, to, paths) {
  for (const item of paths) {
    rmSync(path.join(to, item), { recursive: true, force: true });
    if (existsSync(path.join(from, item))) {
      cpSync(path.join(from, item), path.join(to, item), {
        recursive: true,
        filter: (source) => !source.includes(`${path.sep}testing${path.sep}evidence`),
      });
    }
  }
}

/** Runs a command, saves its output, and reports whether it succeeded. */
function run(name, command, args, cwd, { env = process.env, timeout = 10 * 60_000 } = {}) {
  return new Promise((resolve) => {
    const output = createWriteStream(path.join(results, name));
    const child = spawn(command, args, { cwd, env, timeout, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.pipe(output, { end: false });
    child.stderr.pipe(output, { end: false });
    child.once('error', (error) => { output.end(String(error)); resolve(false); });
    child.once('close', (code) => output.end(() => resolve(code === 0)));
  });
}

const browserTests = (name, folder, ...filter) =>
  run(`${name}.log`, 'npm', ['run', 'test:e2e', '--', ...filter], path.join(folder, 'client'));

async function claude(name, folder, prompt, resume) {
  // Without the variables of a Claude Code session this script may be running in
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('CLAUDE')));
  await run(`${name}.jsonl`, 'claude', [
    '-p', prompt,
    ...(resume ? ['--resume', resume] : []),
    '--model', options.model,
    '--max-budget-usd', options.budget,
    // The same workflow for everyone: no personal settings, plugins, or MCP servers
    '--setting-sources', 'project', '--strict-mcp-config',
    '--permission-mode', 'auto', '--permission-prompts', 'none',
    '--output-format', 'stream-json', '--verbose',
  ], folder, { env, timeout: 60 * 60_000 });
  const events = readFileSync(path.join(results, `${name}.jsonl`), 'utf8')
    .split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));
  const result = events.findLast(({ type }) => type === 'result');
  if (!result || result.is_error) {
    throw new Error(`Claude did not finish. See ${path.join(results, `${name}.jsonl`)}`);
  }
  return { events, result };
}

const criteria = (folder) =>
  readdirSync(path.join(folder, 'testing')).filter((name) => name.endsWith('-test-plan.md'))
    .flatMap((name) => readFileSync(path.join(folder, 'testing', name), 'utf8').split('\n')
      .filter((line) => /^\|\s*[A-Z]{2}-[A-Z]+-\d{3}\s*\|/.test(line)));

const id = (row) => row.split('|')[1].trim();

/** The last verdict ui-verifier gave. Its line starts the text, unlike in its instructions. */
function lastVerdict(events) {
  return events.flatMap(({ message }) => (Array.isArray(message?.content) ? message.content : []))
    .flatMap(({ type, input, content }) => {
      if (type === 'tool_use') return input?.message ?? [];
      if (type === 'tool_result') return Array.isArray(content) ? content.map(({ text }) => text) : content;
      return [];
    })
    .flatMap((text) => [...String(text ?? '').matchAll(/^\**VERDICT: (\w+)/gm)])
    .at(-1)?.[1];
}

function addHiddenTests(folder) {
  cpSync(path.join(caseDir, 'hidden.spec.ts'), path.join(folder, 'client/e2e/hidden.spec.ts'));
  cpSync(path.join(caseDir, 'hidden-test-plan.md'), path.join(folder, 'testing/hidden-test-plan.md'));
}

/** Proves the case is fair: the hidden tests fail before the reference fix and pass after it. */
async function checkCase() {
  const folder = checkout('reference');
  commitAll(folder);
  addHiddenTests(folder);
  const before = await browserTests('before-fix', folder, 'hidden');
  git(folder, 'apply', path.join(caseDir, 'reference.patch'));
  const after = await browserTests('after-fix', folder, 'hidden');
  return { 'hidden tests fail before the fix': !before, 'hidden tests pass after the fix': after };
}

async function evaluate() {
  const agent = checkout('repository');
  replace(ROOT, agent, WORKFLOW);
  commitAll(agent);
  const original = criteria(agent);

  log('Running /feature until it asks for approval');
  const first = await claude('1-plan', agent, task.prompt);
  const early = git(agent, 'status', '--porcelain', '-uall').split('\n').filter(Boolean)
    .filter((line) => !/^.. testing\/[^/]+-test-plan\.md$/.test(line));
  // New and reworded criteria: existing ones may change too, as long as it is before approval
  const approved = criteria(agent);
  const proposed = approved.filter((line) => !original.includes(line));

  const planChecks = {
    'stopped for approval before changing code': early.length === 0,
    'saved 3-8 new or changed criteria before asking': proposed.length >= 3 && proposed.length <= 8,
    'kept every existing criterion ID': original.every((line) => approved.some((row) => id(row) === id(line))),
  };
  if (options['plan-only']) return planChecks;

  log('Approving, and running it to the end');
  const second = await claude('2-build', agent, task.approval, first.result.session_id);
  // With intent-to-add, the diff includes new files
  git(agent, 'add', '-AN');
  writeFileSync(path.join(results, 'changes.patch'), `${git(agent, 'diff', 'HEAD')}\n`);
  writeFileSync(path.join(results, 'final-message.md'), `${second.result.result}\n`);

  log('Grading');
  const fixed = checkout('graded');
  replace(agent, fixed, APP);
  commitAll(fixed);
  addHiddenTests(fixed);
  const unfixed = checkout('unfixed');
  replace(agent, unfixed, TESTS);
  commitAll(unfixed);

  const [serverTypes, clientTypes, unitTests] = await Promise.all([
    run('server-types.log', 'npx', ['tsc', '--noEmit'], path.join(agent, 'server')),
    run('client-types.log', 'npx', ['tsc', '--noEmit'], path.join(agent, 'client')),
    run('server-tests.log', 'npm', ['test'], path.join(agent, 'server')),
  ]);
  // One after another: every stack uses the same ports
  const hidden = await browserTests('hidden-tests', fixed, 'hidden');
  const existing = await browserTests('existing-tests', fixed, 'pre-thesis-application');
  const ownTests = await browserTests('agent-tests', agent);
  const ownTestsUnfixed = await browserTests('agent-tests-without-fix', unfixed);

  const runs = [first.result, second.result];
  const summary = {
    model: options.model,
    workflowCommit: git(ROOT, 'describe', '--always', '--dirty'),
    // Each result counts its own turns; the cost of a resumed session may include earlier ones
    turns: runs.map(({ num_turns }) => num_turns),
    minutes: runs.map(({ duration_ms }) => Math.round(duration_ms / 6000) / 10),
    costUsd: runs.map(({ total_cost_usd }) => total_cost_usd),
    deniedTools: runs.flatMap(({ permission_denials }) => permission_denials ?? [])
      .map(({ tool_name, tool_input }) => `${tool_name}: ${tool_input?.command ?? JSON.stringify(tool_input)}`),
  };
  writeFileSync(path.join(results, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  log(JSON.stringify(summary));

  return {
    'hidden tests pass': hidden,
    'existing browser tests still pass': existing,
    'type checks and server unit tests pass': serverTypes && clientTypes && unitTests,
    ...planChecks,
    'changed no criterion after approval': proposed.length > 0 && approved.every((line) => criteria(agent).includes(line)),
    'its full browser suite passes': ownTests,
    'its tests fail without the fix': ownTests && !ownTestsUnfixed,
    'ui-verifier approved the final evidence': lastVerdict(second.events) === 'APPROVED',
  };
}

let checks;
try {
  checks = options.check ? await checkCase() : await evaluate();
} catch (error) {
  console.error(`[eval] ${error.message}\n[eval] Workspace kept: ${workspace}`);
  process.exit(1);
}
const report = Object.entries(checks).map(([name, passed]) => `${passed ? 'PASS' : 'FAIL'}  ${name}`);
writeFileSync(path.join(results, 'report.txt'), `${report.join('\n')}\n`);
console.log(report.join('\n'));
log(`Results: ${path.relative(ROOT, results)}`);
const passed = Object.values(checks).every(Boolean);
if (passed) rmSync(workspace, { recursive: true });
else log(`Workspace kept: ${workspace}`);
process.exit(passed ? 0 : 1);
