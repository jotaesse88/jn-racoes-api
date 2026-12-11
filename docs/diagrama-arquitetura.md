# JN Rações API — Diagrama de pacotes e arquitetura

**Integrantes:** Júlio Sárney da Silva Silveira e Pablo Samuel Oliveira do Nascimento.

## Diagrama de pacotes

![Diagrama de pacotes da JN Rações API, com dependências de código apontando das camadas externas para os casos de uso e o domínio](diagramas/diagrama-arquitetura.svg)

As setas tracejadas apontam de quem usa para o componente usado. Elas representam importações JavaScript, referências de tipo em JSDoc, uso de objetos injetados e a referência de `app.js` ao diretório de arquivos estáticos. As setas grossas indicam comunicação em execução nas fronteiras do sistema, via HTTP e SQL. O diagrama de sequência detalha a ordem das chamadas e dos retornos.

[Fonte Mermaid do diagrama de pacotes](diagramas/diagrama-arquitetura.mmd)

## Responsabilidades das camadas

| Componente                                                                                       | Responsabilidade                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Interface administrativa](../public/index.html)                                                 | O Express serve o HTML, o CSS e os módulos JavaScript de `public/`. No navegador, o painel coleta dados, mantém o carrinho e chama a API por `fetch`.                                                                                                                                                          |
| [Express](../src/app.js) e [Routes](../src/interfaces/routes)                                    | Interpretam o corpo JSON, montam os endpoints de clientes, produtos e vendas em `/api`, expõem `/health` e encaminham as requisições para validação e tratamento.                                                                                                                                              |
| [Controllers](../src/interfaces/controllers)                                                     | Leem a entrada validada em `res.locals.entrada`, acionam os casos de uso injetados e montam as respostas HTTP.                                                                                                                                                                                                 |
| [Validators](../src/interfaces/validators) e [Middlewares](../src/interfaces/middlewares)        | Os esquemas Zod validam corpo, parâmetros e consultas. `validar` registra a entrada já processada em `res.locals.entrada`. `tratarErros` traduz erros em códigos e mensagens HTTP.                                                                                                                             |
| [Application / Use Cases](../src/application/useCases)                                           | Coordenam cada operação. `RegistrarVenda` consulta os cadastros, confere o estoque, calcula o subtotal, aciona a estratégia de desconto e solicita a gravação da venda com as baixas.                                                                                                                          |
| [Domain / Entities](../src/domain/entities)                                                      | `Cliente`, `Produto`, `Venda` e `ItemVenda` representam os conceitos do negócio e validam os próprios dados.                                                                                                                                                                                                   |
| [Domain / Strategies](../src/domain/strategies)                                                  | `EstrategiaDesconto` define em JSDoc a operação `calcular`. `SemDesconto`, `DescontoPercentual` e `DescontoPorQuantidade` implementam as regras de cálculo.                                                                                                                                                    |
| [Contratos dos repositórios](../src/domain/repositories)                                         | Descrevem em JSDoc as operações para clientes, produtos e vendas. O pacote também define `ErroRepositorio`, usado para comunicar falhas de persistência e conflitos de negócio.                                                                                                                                |
| [Infrastructure / Repositories](../src/infrastructure/repositories)                              | Os adaptadores Prisma consultam e gravam dados e mapeiam registros para entidades do domínio. `PrismaVendaRepository` delimita a transação de registro da venda.                                                                                                                                               |
| [Prisma ORM](../src/infrastructure/database/prismaClient.js) e [SQLite](../prisma/schema.prisma) | O Prisma Client é compartilhado no processo e usa o adaptador `@prisma/adapter-better-sqlite3`. O esquema define o provedor SQLite e os modelos persistidos.                                                                                                                                                   |
| [Composição e injeção](../src/comporControllers.js)                                              | `comporControllers` instancia os repositórios concretos, injeta-os nos casos de uso e injeta os casos de uso nos controllers. `app.js` inicializa essa composição na primeira requisição encaminhada a `/api`. A fábrica `criarRegistro` seleciona a estratégia e cria um `RegistrarVenda` para cada registro. |
| [Swagger](../src/interfaces/routes/documentacao.js)                                              | A rota de documentação serve o Swagger UI em `/api-docs` e disponibiliza a [especificação Swagger](../swagger.json) em `/api-docs/swagger.json`.                                                                                                                                                               |

## Decisões e padrões observados

- **Clean Architecture.** O domínio concentra entidades, validações, estratégias e contratos. Seus imports ficam dentro do próprio domínio ou usam módulos nativos do Node.js. Express e Zod ficam nos adaptadores HTTP e o Prisma fica na infraestrutura. O fluxo chega ao Prisma em execução porque a composição injeta um repositório concreto no caso de uso.
- **SOLID — responsabilidade única (SRP).** `VendaController` traduz a interação HTTP, `RegistrarVenda` coordena a operação de negócio e `PrismaVendaRepository` cuida da persistência transacional.
- **SOLID — aberto/fechado (OCP) e inversão de dependência (DIP).** Uma estratégia que implemente `calcular` pode ser injetada em `RegistrarVenda` sem alterar o algoritmo do caso de uso. Para expor um novo tipo pela API, também é preciso registrá-lo na composição e no esquema Zod. As dependências de persistência do caso de uso são descritas pelos contratos do domínio e recebidas no construtor.
- **Repository.** O contrato `VendaRepository` expõe `registrar(venda, itens, ajustesEstoque)`. `PrismaVendaRepository` implementa a operação, incluindo a transação, as baixas condicionais e o mapeamento da resposta para objetos de domínio.
- **GRASP Controller.** `VendaController.registrar` recebe a operação do sistema encaminhada pela rota e delega sua realização ao caso de uso. Ao final, devolve o estado HTTP, a localização do recurso e os dados da venda.

## Sequência de registro de venda

![Sequência de registro de venda, com respostas HTTP para sucesso, dados inválidos, cadastro ausente e estoque insuficiente](diagramas/sequencia-venda.svg)

[Fonte Mermaid do diagrama de sequência](diagramas/sequencia-venda.mmd)

No sucesso, o repositório cria a venda e seus itens e decrementa o estoque na mesma transação. Após o commit, o controller devolve `201 Created`, o cabeçalho `Location` e o JSON com venda e itens.

O saldo pode ser insuficiente em dois momentos. Se a consulta do caso de uso já revelar estoque insuficiente, a escrita nem começa. Se um produto existente ficar sem saldo suficiente entre a consulta e a baixa, a atualização condicional deixa de afetar o registro. O repositório lança `ESTOQUE_INSUFICIENTE` e a transação reverte toda a venda, os itens e as baixas já executadas. Nos dois caminhos, `tratarErros` retorna `409 Conflict` e o painel exibe a mensagem da API.
