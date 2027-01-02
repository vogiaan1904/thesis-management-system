// Starts the app on a clean, seeded, throwaway database and keeps it running until
// stopped. Playwright runs this for the tests; run it alone to explore by hand.
const { execFileSync, spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { API_URL, CLIENT_URL, ROOT, serverEnv } = require('./env');

const server = path.join(ROOT, 'server');
const client = path.join(ROOT, 'client');
const env = serverEnv();
const children = [];

const run = (command, args, cwd = ROOT, stdio = ['ignore', 'ignore', 'inherit']) =>
  execFileSync(command, args, { cwd, env, stdio });
const compose = (...args) =>
  run('docker', ['compose', '-f', 'docker-compose.e2e.yml', '--progress', 'quiet', ...args]);

async function assertPortFree(port) {
  const inUse = await new Promise((resolve) => {
    const socket = net.connect(port, 'localhost');
    socket.once('connect', () => resolve(true) || socket.destroy());
    socket.once('error', () => resolve(false));
  });
  if (inUse) {
    throw new Error(`Port ${port} is in use. Stop the other e2e stack before starting this one.`);
  }
}

function start(args, cwd, extraEnv) {
  const child = spawn(process.execPath, args, { cwd, env: extraEnv, stdio: 'inherit' });
  child.once('exit', (code) => stop(code ?? 1, `${args.at(-1)} exited`));
  children.push(child);
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${url} did not respond within a minute`);
}

// A second student, because the demo student may hold only three applications, and a topic
// for each review test, because the API creates topics only while a period is in planning.
const REVIEW_TEST_DATA = `
  INSERT INTO users (id, "userId", "fullName", email, password, role, major, program, "updatedAt")
    SELECT gen_random_uuid(), 'ITCSIU22901', 'Demo Applicant', 'applicant@example.com',
      password, role, major, program, now()
    FROM users WHERE email = 'student@example.com';
  INSERT INTO pre_thesis_topics (id, "topicCode", "periodId", "topicType", title, description,
      "maxStudents", "instructorId", "updatedAt")
    SELECT gen_random_uuid(), added.code, "periodId", "topicType", added.title, description,
      "maxStudents", "instructorId", now()
    FROM pre_thesis_topics, (VALUES
      ('S32526R005', 'Campus Room Booking System'),
      ('S32526R006', 'Library Seat Finder'),
      ('S32526R007', 'Shuttle Bus Tracker'),
      ('S32526R008', 'Lab Equipment Inventory')
    ) AS added (code, title)
    WHERE "topicCode" = 'S32526C001';`;

let stopping = false;
function stop(code, reason) {
  if (stopping) return;
  stopping = true;
  if (reason) console.error(`[e2e] ${reason}`);
  children.forEach((child) => child.kill());
  compose('down', '--volumes');
  process.exit(code);
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

async function main() {
  await assertPortFree(3100);
  await assertPortFree(5174);
  // New containers on in-memory disks: the clean database, with no reset command to misdirect
  compose('up', '--detach', '--wait', '--force-recreate');

  // The API tests' own setup: refuses a database not named *_test, then applies migrations
  run(process.execPath, ['-e', "require('./test/support/global-setup.js')()"], server);
  run('npx', ['ts-node', 'prisma/seed.ts'], server);
  // The seed has fixed dates, and the UI closes registration once they pass
  compose(
    'exec', '-T', 'postgres', 'psql', '-U', 'root', '-d', 'tms_e2e_test', '-v', 'ON_ERROR_STOP=1', '-c',
    `UPDATE periods SET "registrationStartDate" = now() - interval '7 days',
       "registrationEndDate" = now() + interval '7 days' WHERE code = 'SEM3-2526';
     ${REVIEW_TEST_DATA}`,
  );

  // From source, so a dev server's dist/ is left alone
  start(['-r', 'ts-node/register/transpile-only', '-r', 'tsconfig-paths/register', 'src/main.ts'], server, env);
  await waitFor(`${API_URL}/auth/oauth/status`);
  start(['node_modules/vite/bin/vite.js', '--port', '5174', '--strictPort'], client, {
    ...process.env,
    VITE_API_BASE_URL: API_URL,
  });
  await waitFor(CLIENT_URL);
  console.log(`[e2e] Ready: ${CLIENT_URL} (API ${API_URL}). Stop with Ctrl+C.`);
}

main().catch((error) => stop(1, error.message));
