const path = require('path');
const unit = require('../jest.config');

module.exports = {
  ...unit,
  // Keep the unit rootDir so the path aliases resolve the same way
  rootDir: path.join(__dirname, '../src'),
  roots: [__dirname],
  testRegex: '\\.e2e-spec\\.ts$',
  setupFiles: [path.join(__dirname, 'support/env.ts')],
  globalSetup: path.join(__dirname, 'support/global-setup.js'),
  testTimeout: 30000,
};
