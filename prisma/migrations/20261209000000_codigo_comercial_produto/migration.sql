PRAGMA foreign_keys = OFF;
BEGIN IMMEDIATE;

CREATE TABLE "new_Produto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "codigo" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "precoCentavos" INTEGER NOT NULL,
    "quantidadeEmEstoque" INTEGER NOT NULL,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL,
    CONSTRAINT "Produto_codigo_check" CHECK (typeof("codigo") = 'integer' AND "codigo" BETWEEN 1 AND 2147483647),
    CONSTRAINT "Produto_preco_check" CHECK (typeof("precoCentavos") = 'integer' AND "precoCentavos" BETWEEN 1 AND 2147483647),
    CONSTRAINT "Produto_estoque_check" CHECK (typeof("quantidadeEmEstoque") = 'integer' AND "quantidadeEmEstoque" BETWEEN 0 AND 2147483647)
);

INSERT INTO "new_Produto" (
    "id", "codigo", "nome", "descricao", "categoria", "precoCentavos",
    "quantidadeEmEstoque", "criadoEm", "atualizadoEm"
)
SELECT "id", ROW_NUMBER() OVER (ORDER BY "criadoEm", "id"), "nome", "descricao",
       "categoria", "precoCentavos", "quantidadeEmEstoque", "criadoEm", "atualizadoEm"
FROM "Produto";

DROP TABLE "Produto";
ALTER TABLE "new_Produto" RENAME TO "Produto";

CREATE UNIQUE INDEX "Produto_codigo_key" ON "Produto"("codigo");

CREATE TRIGGER "Produto_codigo_permanente"
BEFORE UPDATE OF "codigo" ON "Produto"
WHEN NEW."codigo" <> OLD."codigo"
BEGIN
    SELECT RAISE(ABORT, 'O código comercial do produto não pode ser alterado.');
END;

CREATE TABLE "SequenciaProduto" (
    "id" INTEGER NOT NULL PRIMARY KEY CHECK ("id" = 1),
    "ultimoCodigo" INTEGER NOT NULL CHECK (typeof("ultimoCodigo") = 'integer' AND "ultimoCodigo" BETWEEN 0 AND 2147483647)
);

INSERT INTO "SequenciaProduto" ("id", "ultimoCodigo")
SELECT 1, COALESCE(MAX("codigo"), 0) FROM "Produto";

COMMIT;
PRAGMA foreign_keys = ON;
