# Repositórios da JN Rações API

O padrão Repository oferece operações de persistência com entidades de domínio. Os contratos em `src/domain/repositories` descrevem as assinaturas em JSDoc. Os adaptadores em `src/infrastructure/repositories` consultam o SQLite via Prisma e convertem os registros em entidades.

## Operações

| Contrato            | Métodos                                                                                                                                             |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ProdutoRepository` | `criar(produto)`, `listar()`, `buscarPorId(id)`, `atualizar(produto)`, `excluir(id)`, `consultarEstoque(id)`, `atualizarEstoque(id, variacao)`      |
| `ClienteRepository` | `criar(cliente)`, `listar()`, `buscarPorId(id)`, `buscarPorEmail(email)`, `atualizar(cliente)`, `excluir(id)`                                       |
| `VendaRepository`   | `registrar(venda, itens, ajustesEstoque?)`, `listar()`, `buscarPorId(id)`, `consultarPorCliente(clienteId)`, `atualizarStatus(id, status, opcoes?)` |

As buscas individuais e a consulta de estoque retornam `null` quando o registro está ausente. As listagens retornam uma lista vazia quando não há resultados. As operações de venda devolvem `{ venda, itens }`, com entidades `Venda` e `ItemVenda`.

A atualização cadastral usa uma entidade com o mesmo ID para gravar os campos editáveis. O estoque é atualizado por variação inteira. Uma variação de `-2` baixa duas unidades e uma de `2` acrescenta duas. A operação retorna o novo saldo.

As escritas reportam falhas esperadas por meio de `ErroRepositorio`, identificado pelos códigos `NAO_ENCONTRADO`, `DUPLICIDADE`, `INTEGRIDADE`, `ESTOQUE_INSUFICIENTE`, `LIMITE_ESTOQUE`, `CONFLITO_STATUS` e `CONFLITO_CONCORRENCIA`. Chaves estrangeiras impedem a exclusão de clientes e produtos referenciados pelo histórico.

## Transações e concorrência

`registrar` grava a venda e seus itens com as alterações de estoque fornecidas pelo chamador. Cada ajuste contém `{ produtoId, variacao }`. O preço histórico vem da entidade `ItemVenda` e fica armazenado junto com seu subtotal.

`atualizarStatus` aceita `{ statusEsperado, ajustesEstoque }`. Para alterar estoque, o status esperado deve ser informado e diferir do novo. A escrita condicionada ao status evita aplicar o mesmo ajuste novamente se a chamada for repetida. Qualquer falha reverte todas as escritas da transação, inclusive os ajustes já executados.

O banco verifica o limite de estoque e aplica a variação na mesma instrução. Duas baixas concorrentes disputam o saldo disponível, com proteção adicional pela restrição `CHECK` da migration. Os futuros casos de uso fornecem os ajustes de estoque e decidem quais transições de status são permitidas em cada fluxo.

## Princípios SOLID

- **Responsabilidade única.** Cada adaptador cuida da persistência de sua entidade. Os cálculos monetários pertencem ao domínio.
- **Inversão de dependência.** Os casos de uso podem depender dos contratos do domínio. Os adaptadores recebem o cliente por injeção no construtor e usam o Singleton existente como padrão.
- **Segregação de interfaces.** Cada entidade tem um contrato próprio. Um componente que consulta produtos pode depender somente de `ProdutoRepository`.

## Verificação

Execute `npm run prisma:generate` após instalar as dependências. `npm test` e `npm run test:coverage` executam os testes de integração com o esquema aplicado em um banco SQLite temporário.
