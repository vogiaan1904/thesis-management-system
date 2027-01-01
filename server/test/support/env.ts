// Fixed values for every e2e run. Set before the app loads, so a local .env
// cannot override them (dotenv leaves existing variables alone).
Object.assign(process.env, {
  API_PREFIX: 'api',
  REDIS_DB: '15',
  JWT_SECRET: 'e2e-test-jwt-secret-at-least-32-characters',
  PASSWORD_AUTH_ENABLED: 'true',
  // The Microsoft strategy refuses to start without a client ID
  MICROSOFT_CLIENT_ID: 'e2e-test-client',
  MICROSOFT_CLIENT_SECRET: 'e2e-test-secret',
  GEMINI_API_KEY: '',
});
