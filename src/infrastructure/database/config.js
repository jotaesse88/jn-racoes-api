const { existsSync } = require('node:fs');
const { resolve } = require('node:path');
const { loadEnvFile } = require('node:process');

const root = resolve(__dirname, '../../..');
const envFile = resolve(root, '.env');

if (existsSync(envFile)) {
  loadEnvFile(envFile);
}

const databaseUrl = process.env.DATABASE_URL || 'file:./prisma/dev.db';
if (!databaseUrl.startsWith('file:') || databaseUrl.length === 'file:'.length) {
  throw new Error(
    'DATABASE_URL deve apontar para um arquivo SQLite com o prefixo file:.',
  );
}

const databasePath = resolve(root, databaseUrl.slice('file:'.length));

module.exports = { databaseUrl, adapterUrl: `file:${databasePath}` };
