CREATE TABLE "Produto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "precoCentavos" INTEGER NOT NULL,
    "quantidadeEmEstoque" INTEGER NOT NULL,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL,
    CONSTRAINT "Produto_preco_check" CHECK (typeof("precoCentavos") = 'integer' AND "precoCentavos" BETWEEN 1 AND 2147483647),
    CONSTRAINT "Produto_estoque_check" CHECK (typeof("quantidadeEmEstoque") = 'integer' AND "quantidadeEmEstoque" BETWEEN 0 AND 2147483647)
);

CREATE TABLE "Cliente" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "endereco" TEXT NOT NULL,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Venda" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clienteId" TEXT NOT NULL,
    "subtotalCentavos" INTEGER NOT NULL,
    "descontoCentavos" INTEGER NOT NULL DEFAULT 0,
    "totalCentavos" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONCLUIDA',
    "dataVenda" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Venda_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Venda_status_check" CHECK ("status" IN ('CONCLUIDA', 'CANCELADA')),
    CONSTRAINT "Venda_valores_check" CHECK (
        typeof("subtotalCentavos") = 'integer' AND "subtotalCentavos" BETWEEN 0 AND 2147483647
        AND typeof("descontoCentavos") = 'integer' AND "descontoCentavos" BETWEEN 0 AND "subtotalCentavos"
        AND typeof("totalCentavos") = 'integer' AND "totalCentavos" = "subtotalCentavos" - "descontoCentavos"
    )
);

CREATE TABLE "ItemVenda" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vendaId" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "precoUnitarioCentavos" INTEGER NOT NULL,
    "subtotalCentavos" INTEGER NOT NULL,
    CONSTRAINT "ItemVenda_vendaId_fkey" FOREIGN KEY ("vendaId") REFERENCES "Venda" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ItemVenda_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ItemVenda_valores_check" CHECK (
        typeof("quantidade") = 'integer' AND "quantidade" BETWEEN 1 AND 2147483647
        AND typeof("precoUnitarioCentavos") = 'integer' AND "precoUnitarioCentavos" BETWEEN 1 AND 2147483647
        AND typeof("subtotalCentavos") = 'integer' AND "subtotalCentavos" BETWEEN 1 AND 2147483647
        AND "subtotalCentavos" = "quantidade" * "precoUnitarioCentavos"
    )
);

CREATE UNIQUE INDEX "Cliente_email_key" ON "Cliente"("email");
CREATE INDEX "Venda_clienteId_idx" ON "Venda"("clienteId");
CREATE INDEX "ItemVenda_vendaId_idx" ON "ItemVenda"("vendaId");
CREATE INDEX "ItemVenda_produtoId_idx" ON "ItemVenda"("produtoId");
