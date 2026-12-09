const { spawnSync } = require('node:child_process');
const { dirname, join } = require('node:path');

const manifestPath = require.resolve('prisma/package.json');
const { bin } = require(manifestPath);
const cli = join(dirname(manifestPath), bin.prisma);

const result = spawnSync(
  process.execPath,
  [cli, 'migrate', ...process.argv.slice(2)],
  {
    stdio: 'inherit',
    // O motor do Prisma pode falhar ao criar um banco SQLite sem RUST_LOG=info no ambiente.
    env: { ...process.env, RUST_LOG: 'info' },
  },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
