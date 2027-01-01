const { execFileSync } = require('child_process');
const path = require('path');

/** E2E tests empty every table, so only run against a database made for them. */
module.exports = function globalSetup() {
  const url = process.env.DATABASE_URL;
  const name = url ? new URL(url).pathname.slice(1) : '';
  if (!name.endsWith('_test')) {
    throw new Error(
      `E2E tests erase the database. Set DATABASE_URL to one whose name ends in "_test" (got "${name || 'nothing'}").`,
    );
  }

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: path.join(__dirname, '../..'),
    stdio: ['ignore', 'ignore', 'inherit'],
  });
};
