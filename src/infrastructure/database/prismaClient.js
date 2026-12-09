const { PrismaClient } = require('@prisma/client');
const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3');
const { adapterUrl } = require('./config');

let client;

function getPrismaClient() {
  // Singleton: mantém um único cliente por processo e reutiliza sua conexão SQLite.
  client ??= new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: adapterUrl }),
  });

  return client;
}

module.exports = { getPrismaClient };
