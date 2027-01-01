const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');

const ROOT = path.resolve(__dirname, '../..');
const API_URL = 'http://localhost:3100/api';
const CLIENT_URL = 'http://localhost:5174';

/** Passwords of the seeded accounts. They exist only in the throwaway database. */
const PASSWORDS = {
  student: 'e2e-student-password',
  instructor: 'e2e-instructor-password',
  admin: 'e2e-admin-password',
};

// Every host is local, and port 1 refuses connections: nothing may leave the machine.
const settings = {
  NODE_ENV: 'test',
  PORT: '3100',
  API_PREFIX: 'api',
  CORS_ORIGIN: CLIENT_URL,
  DATABASE_URL: 'postgresql://root:root@localhost:5433/tms_e2e_test?schema=public',
  REDIS_HOST: 'localhost',
  REDIS_PORT: '6380',
  JWT_SECRET: 'e2e-test-jwt-secret-at-least-32-characters',
  PASSWORD_AUTH_ENABLED: 'true',
  // The Microsoft strategy refuses to start without a client ID
  MICROSOFT_OAUTH_ENABLED: 'false',
  MICROSOFT_CLIENT_ID: 'e2e-test-client',
  MICROSOFT_CLIENT_SECRET: 'e2e-test-secret',
  MAIL_HOST: '127.0.0.1',
  MAIL_PORT: '1',
  STORAGE_ENDPOINT: '127.0.0.1',
  STORAGE_PORT: '1',
  GEMINI_API_KEY: '',
  SEED_STUDENT_PASSWORD: PASSWORDS.student,
  SEED_INSTRUCTOR_PASSWORD: PASSWORDS.instructor,
  SEED_ADMIN_PASSWORD: PASSWORDS.admin,
};

/**
 * Environment for the test server. The server still loads server/.env, but dotenv
 * leaves existing variables alone, so blanking every key found there keeps real
 * settings out, including ones added later.
 */
function serverEnv() {
  const file = path.join(ROOT, 'server/.env');
  const local = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
  const blanks = Object.fromEntries(Object.keys(local).map((key) => [key, '']));
  return { ...process.env, ...blanks, ...settings };
}

module.exports = { ROOT, API_URL, CLIENT_URL, PASSWORDS, serverEnv };
