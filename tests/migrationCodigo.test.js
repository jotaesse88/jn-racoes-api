const { execFileSync } = require('node:child_process');
const {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const Database = require('better-sqlite3');

const raiz = resolve(__dirname, '..');
const inicial = '20261208000000_modelagem_inicial';
const nova = '20261209000000_codigo_comercial_produto';

test('a nova migration preserva dados legados e vínculos e atribui códigos permanentes', () => {
  const pasta = mkdtempSync(join(__dirname, 'sqlite-migration-codigo-'));
  const arquivo = join(pasta, 'legado.db');
  const migrations = join(pasta, 'migrations');
  const config = join(pasta, 'prisma.config.js');
  let db;

  function copiarMigration(nome) {
    mkdirSync(join(migrations, nome), { recursive: true });
    copyFileSync(
      join(raiz, 'prisma/migrations', nome, 'migration.sql'),
      join(migrations, nome, 'migration.sql'),
    );
  }

  function implantar() {
    execFileSync(process.execPath, [
      join(raiz, 'prisma/migrate.js'),
      'deploy',
      '--config',
      config,
    ]);
  }

  function dadosDoBanco() {
    return {
      produtos: db
        .prepare(
          'SELECT id, nome, descricao, categoria, precoCentavos, quantidadeEmEstoque, criadoEm, atualizadoEm FROM Produto ORDER BY id',
        )
        .all(),
      clientes: db.prepare('SELECT * FROM Cliente').all(),
      vendas: db.prepare('SELECT * FROM Venda').all(),
      itens: db.prepare('SELECT * FROM ItemVenda').all(),
    };
  }

  try {
    copiarMigration(inicial);
    copyFileSync(
      join(raiz, 'prisma/migrations/migration_lock.toml'),
      join(migrations, 'migration_lock.toml'),
    );
    writeFileSync(
      config,
      `module.exports = ${JSON.stringify({
        schema: join(raiz, 'prisma/schema.prisma'),
        migrations: { path: migrations },
        datasource: { url: `file:${arquivo.replaceAll('\\', '/')}` },
      })};\n`,
    );
    implantar();

    db = new Database(arquivo, { fileMustExist: true });
    db.exec(`
      INSERT INTO Produto (id, nome, descricao, categoria, precoCentavos, quantidadeEmEstoque, criadoEm, atualizadoEm)
      VALUES ('produto-b', 'Silagem', 'Fictício', 'Rações', 600, 5, '2026-01-01T12:00:00.000Z', '2026-01-03T12:00:00.000Z'),
             ('produto-a', 'Feno', 'Fictício', 'Volumosos', 400, 3, '2026-01-01T12:00:00.000Z', '2026-01-01T12:00:00.000Z'),
             ('produto-c', 'Farelo', 'Fictício', 'Farelos', 500, 8, '2026-01-02T12:00:00.000Z', '2026-01-03T12:00:00.000Z');
      INSERT INTO Cliente (id, nome, telefone, email, endereco)
      VALUES ('cliente-a', 'Cliente fictício', '00000000000', 'legado@example.com', 'Endereço fictício');
      INSERT INTO Venda (id, clienteId, subtotalCentavos, descontoCentavos, totalCentavos, status)
      VALUES ('venda-a', 'cliente-a', 1000, 50, 950, 'CANCELADA');
      INSERT INTO ItemVenda (id, vendaId, produtoId, quantidade, precoUnitarioCentavos, subtotalCentavos)
      VALUES ('item-a', 'venda-a', 'produto-b', 2, 500, 1000);
    `);
    const antes = dadosDoBanco();
    db.close();

    copiarMigration(nova);
    implantar();
    db = new Database(arquivo, { fileMustExist: true });
    expect(dadosDoBanco()).toEqual(antes);
    expect(db.pragma('foreign_key_check')).toEqual([]);
    expect(
      db
        .prepare(
          'SELECT migration_name FROM _prisma_migrations ORDER BY migration_name',
        )
        .pluck()
        .all(),
    ).toEqual([inicial, nova]);
    expect(
      db.prepare('SELECT id, codigo FROM Produto ORDER BY codigo').all(),
    ).toEqual([
      { id: 'produto-a', codigo: 1 },
      { id: 'produto-b', codigo: 2 },
      { id: 'produto-c', codigo: 3 },
    ]);
    expect(
      db.prepare('SELECT ultimoCodigo FROM SequenciaProduto').pluck().get(),
    ).toBe(3);
    expect(() =>
      db.prepare('UPDATE Produto SET codigo = 4 WHERE id = ?').run('produto-a'),
    ).toThrow(/não pode ser alterado/);
    expect(() =>
      db.prepare('DELETE FROM Produto WHERE id = ?').run('produto-b'),
    ).toThrow(/FOREIGN KEY/);
  } finally {
    if (db?.open) db.close();
    if (dirname(pasta) === __dirname)
      rmSync(pasta, { recursive: true, force: true });
  }
}, 30000);
