const { defineConfig } = require('prisma/config');
const { databaseUrl } = require('./src/infrastructure/database/config');

module.exports = defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: databaseUrl },
});
