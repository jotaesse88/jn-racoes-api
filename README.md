# JN Rações API

API REST e painel administrativo para o cadastro de produtos e clientes, o controle de estoque e o registro de vendas de uma loja de rações. O projeto é um protótipo acadêmico.

**Integrantes:** Júlio Sárney da Silva Silveira e Pablo Samuel Oliveira do Nascimento.

## Tema, problema e objetivos

O tema escolhido é a gestão de vendas e estoque no varejo de rações. A cada venda, a loja precisa conhecer o saldo disponível, registrar os preços praticados e manter o histórico coerente com as movimentações de estoque. Um cancelamento precisa devolver as unidades uma única vez, sem apagar o registro original.

O sistema centraliza esses dados e oferece uma interface para operações administrativas. O projeto também demonstra a separação entre regras de negócio, API HTTP e persistência, com testes automatizados e documentação dos contratos.

## Funcionalidades

- Cadastrar, listar, pesquisar, consultar, editar e excluir produtos e clientes.
- Identificar produtos por código comercial e consultar o estoque atual e os produtos com estoque baixo.
- Montar um carrinho, selecionar o cliente e a modalidade de desconto e confirmar a venda.
- Consultar o histórico por cliente, status ou período, ver detalhes e cancelar vendas.
- Acompanhar indicadores e vendas recentes no painel e consultar os endpoints no Swagger UI.

Os fluxos do sistema estão descritos na documentação de [casos de uso](docs/casos-de-uso.md).

## Regras de negócio

| Regra             | Comportamento                                                                                                                                                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Produtos          | O preço é um inteiro positivo em centavos. O estoque inicial é opcional e começa em zero quando omitido. A edição cadastral preserva o saldo. O código comercial é gerado na persistência e apresentado como texto com pelo menos três dígitos. |
| Estoque baixo     | O filtro considera baixos os saldos de até cinco unidades.                                                                                                                                                                                      |
| Clientes          | O e-mail é normalizado e deve ser único. Clientes e produtos vinculados a vendas têm sua exclusão bloqueada.                                                                                                                                    |
| Registro de venda | Exige cliente e produtos existentes, pelo menos um item, quantidades inteiras positivas e produtos sem repetição. O preço unitário consultado no registro fica gravado no item.                                                                 |
| Desconto          | O padrão é `SEM_DESCONTO`. `PERCENTUAL` aceita de 0 a 100%. `POR_QUANTIDADE` aplica 5% sobre o subtotal quando a soma das quantidades atinge dez unidades. Os valores persistidos são expressos em centavos.                                    |
| Baixa de estoque  | O caso de uso verifica o saldo e a persistência repete a proteção com uma atualização condicional. A venda, seus itens e as baixas são gravados em uma única transação.                                                                         |
| Cancelamento      | A transição de `CONCLUIDA` para `CANCELADA` e a reposição das unidades ocorrem em uma única transação. Repetir o cancelamento gera conflito e preserva o saldo já reposto.                                                                      |

## Tecnologias e organização

| Componente               | Tecnologias                                                     |
| ------------------------ | --------------------------------------------------------------- |
| Servidor e API           | Node.js, JavaScript CommonJS, Express e Zod                     |
| Interface administrativa | HTML, CSS e JavaScript com módulos ES e `fetch`                 |
| Persistência             | Prisma ORM, adaptador `@prisma/adapter-better-sqlite3` e SQLite |
| Documentação HTTP        | OpenAPI 3.0.3, Swagger UI e swagger-autogen                     |
| Qualidade                | Jest, Supertest, ESLint e Prettier                              |
| Versionamento            | Git e GitHub                                                    |

```text
docs/                       Documentação acadêmica e diagramas
prisma/                     Esquema, migrations e comando de migração
public/                     Interface administrativa
scripts/swagger/             Geração da especificação OpenAPI
src/
  application/useCases/      Orquestração das operações
  domain/
    entities/                Entidades e validações de domínio
    repositories/            Contratos de persistência e erros
    strategies/              Algoritmos de desconto
  infrastructure/
    database/                Configuração e cliente Prisma
    repositories/            Implementações dos contratos com Prisma
  interfaces/
    controllers/             Entrada e saída HTTP
    middlewares/             Validação e tratamento de erros
    routes/                  Rotas da API, saúde e documentação
    validators/              Esquemas de validação com Zod
  app.js                     Configuração do Express
  comporControllers.js       Composição das dependências
  server.js                  Inicialização do servidor
tests/                       Suítes automatizadas
swagger.json                 Especificação OpenAPI
```

## Arquitetura e padrões

A organização segue a Clean Architecture. Os controllers chamam casos de uso, que coordenam entidades e estratégias e recebem repositórios por injeção. Os contratos de repositório ficam no domínio e são descritos em JSDoc. Os adaptadores Prisma implementam esses contratos na infraestrutura. O domínio é independente de Express, Zod e Prisma, e a composição conecta as implementações concretas às operações da aplicação.

Os padrões GoF encontrados são **Singleton**, no cliente Prisma compartilhado por processo, e **Strategy**, nas modalidades de desconto. As responsabilidades dos controllers, entidades e casos de uso exemplificam **Controller**, **Information Expert**, **Low Coupling** e **High Cohesion** de GRASP. A documentação detalhada discute **SRP**, **OCP**, **LSP**, **ISP** e **DIP** com exemplos e limites do código, além de Repository, injeção de dependências, separação de responsabilidades e conceitos de DDD. [Justificativa dos padrões](docs/padroes-de-projeto.md) · [Contratos dos repositórios](docs/repositories.md)

## Instalação e execução

Use Git, npm, um navegador moderno e Node.js 22.13 ou posterior da série 22, ou Node.js 24. Essas versões atendem à interseção dos requisitos de Prisma, ESLint e `better-sqlite3` registrados no lockfile. O SQLite é acessado pelo adaptador da aplicação e dispensa um servidor de banco separado.

Na raiz do clone, instale as dependências e copie o exemplo de configuração. Em PowerShell, use `Copy-Item .env.example .env` no lugar de `cp`. Se o PowerShell bloquear `npm.ps1`, execute os mesmos comandos com `npm.cmd`.

```sh
git clone https://github.com/jotaesse88/jn-racoes-api.git
cd jn-racoes-api
npm ci
cp .env.example .env
npm run prisma:generate
npm run prisma:migrate:deploy
npm start
```

O `.env.example` define `DATABASE_URL="file:./prisma/dev.db"`. A aplicação resolve esse caminho a partir da raiz do projeto. A configuração do Prisma aponta para `prisma/schema.prisma` e `prisma/migrations`. O comando `npm run prisma:migrate:deploy` aplica as migrations versionadas ao banco local. Para desenvolver alterações no esquema, use `npm run prisma:migrate`, que executa `prisma migrate dev` por meio do script do projeto. [Configuração de exemplo](.env.example) · [Configuração Prisma](prisma.config.js) · [Scripts do projeto](package.json)

Com o servidor ativo na porta padrão 3000:

| Serviço                              | Endereço local                                |
| ------------------------------------ | --------------------------------------------- |
| Painel administrativo                | <http://localhost:3000/>                      |
| Swagger UI                           | <http://localhost:3000/api-docs/>             |
| Especificação OpenAPI                | <http://localhost:3000/api-docs/swagger.json> |
| Verificação de saúde do serviço HTTP | <http://localhost:3000/health>                |

`npm run dev` inicia o servidor com observação de arquivos. `src/server.js` lê `PORT` do ambiente do processo antes de chamar `listen`. A rota de saúde retorna `{"status":"ok"}` e pode responder sem carregar o banco.

## Endpoints

| Métodos e caminhos                | Operação                                                                    | Sucesso |
| --------------------------------- | --------------------------------------------------------------------------- | ------- |
| `GET /health`                     | Verificar o serviço HTTP                                                    | `200`   |
| `GET /api/produtos`               | Listar e filtrar por `nome`, `codigo`, `categoria` ou `estoqueBaixo`        | `200`   |
| `POST /api/produtos`              | Cadastrar produto                                                           | `201`   |
| `GET /api/produtos/{id}`          | Consultar produto                                                           | `200`   |
| `PUT /api/produtos/{id}`          | Atualizar campos cadastrais do produto                                      | `200`   |
| `DELETE /api/produtos/{id}`       | Excluir produto                                                             | `204`   |
| `GET /api/clientes`               | Listar e filtrar por `nome`, `telefone` ou `email`                          | `200`   |
| `POST /api/clientes`              | Cadastrar cliente                                                           | `201`   |
| `GET /api/clientes/{id}`          | Consultar cliente                                                           | `200`   |
| `PUT /api/clientes/{id}`          | Atualizar campos cadastrais do cliente                                      | `200`   |
| `DELETE /api/clientes/{id}`       | Excluir cliente                                                             | `204`   |
| `GET /api/clientes/{id}/vendas`   | Consultar vendas do cliente, com filtros `status`, `dataInicio` e `dataFim` | `200`   |
| `GET /api/vendas`                 | Listar vendas, com filtros `clienteId`, `status`, `dataInicio` e `dataFim`  | `200`   |
| `POST /api/vendas`                | Registrar venda e baixar estoque                                            | `201`   |
| `GET /api/vendas/{id}`            | Consultar uma venda e seus itens                                            | `200`   |
| `PATCH /api/vendas/{id}/cancelar` | Cancelar venda e devolver estoque                                           | `200`   |

Use `Content-Type: application/json` nas requisições com corpo. Em vendas, envie `clienteId`, uma lista `itens` com `produtoId` e `quantidade`, e, opcionalmente, `desconto` com o campo `tipo` e o campo `percentual` quando aplicável. Os filtros de data aceitam `AAAA-MM-DD` e são convertidos para limites inclusivos do dia em UTC. Respostas de criação incluem `Location`. Os erros retornam `{ codigo, mensagem }`, como `400` para entrada inválida, `404` para recurso ausente e `409` para conflitos de estoque, integridade ou status. Os esquemas e exemplos estão na [especificação OpenAPI](swagger.json). O comando `npm run swagger:generate` regenera essa especificação.

## Testes, cobertura e TDD

| Comando                  | Finalidade                                                       |
| ------------------------ | ---------------------------------------------------------------- |
| `npm test`               | Executar a suíte Jest                                            |
| `npm run test:coverage`  | Executar a suíte com cobertura dos arquivos JavaScript de `src/` |
| `npm run lint`           | Verificar o código com ESLint                                    |
| `npm run format`         | Aplicar a formatação do Prettier aos arquivos elegíveis          |
| `npx prettier --check .` | Conferir a formatação sem reescrever arquivos                    |

A [configuração do Jest](jest.config.js) estabelece um limiar global de 40% em instruções, ramificações, funções e linhas. Os testes unitários cobrem entidades, estratégias e casos de uso. Os mocks de repositório com `jest.fn` permitem controlar os resultados das consultas e verificar se a gravação foi chamada. Os testes de integração exercitam persistência, migrations e rotas HTTP, com Supertest nas suítes HTTP e SQLite temporário nas suítes que precisam de banco.

| Fase     | Evidência registrada                                                                                                                           |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| RED      | O teste exigia rejeição para um pedido de três unidades com duas em estoque. Falhou porque o método vazio resolveu a promessa com `undefined`. |
| GREEN    | A verificação de saldo fez o mesmo teste passar. O mock de gravação comprovou que uma venda rejeitada não foi persistida.                      |
| REFACTOR | A validação foi extraída para `validarItens` e os ajustes passaram a ser derivados dos itens de domínio. A suíte passou após a refatoração.    |

Resultados históricos de GREEN registrados em [docs/tdd.md](docs/tdd.md): 7 suítes, 33 testes e cobertura global de 98,41% em instruções, 93,93% em ramificações, 100% em funções e 98,36% em linhas. O registro de REFACTOR também documenta 7 suítes e 33 testes aprovados. Esses números correspondem à etapa histórica de desenvolvimento.

Na verificação da revisão 5f51ea5, a execução de `npm run test:coverage -- --runInBand` em uma cópia temporária passou com 15 suítes e 169 testes. A cobertura global foi de 98,81% em instruções, 96,66% em ramificações, 100% em funções e 98,96% em linhas.

### Revisão final de 11/12/2026

Com Node.js 26.14.0 e npm 11.21.3, a execução local de `npm run test:coverage -- --runInBand` aprovou 169 testes em 15 suítes. A cobertura de `src/` atingiu 98,98% de instruções, 96,66% de ramificações, 100% de funções e 99,13% de linhas. Os testes do painel verificam a entrega dos recursos HTTP. Os scripts de `public/js/` ficam fora dessa medição.

Use `npx prettier --check .` para verificar a formatação sem alterar arquivos. O Git e o Prettier usam LF nos arquivos de texto do projeto, com exceção de scripts Windows `.bat` e `.cmd` no Git.

### Auditoria de dependências

Em 11/12/2026, `npm audit` apontou 22 entradas afetadas (3 altas e 19 moderadas), incluindo os pacotes que dependem das duas bibliotecas abaixo. Com `npm audit --omit=dev`, permaneceram as 3 entradas altas.

- **Prisma e Effect.** O npm inclui `prisma` na árvore de produção como dependência de par de `@prisma/client`, embora a CLI esteja declarada em desenvolvimento. O pacote `@prisma/config` fixa `effect@3.20.0`, afetado por [negação de serviço em expressões regulares de Schema.TemplateLiteral](https://github.com/advisories/GHSA-7589-6fvf-x4pw). A presença na árvore não comprova que uma rota acione esse código.
- **Jest e Swagger Autogen.** As ferramentas de teste, cobertura e geração da documentação dependem de `glob@7.2.3`, afetado por [falha na aplicação de padrões absolutos de exclusão](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g). Essas entradas aparecem apenas na auditoria completa.

O npm sugeriu retrocessos de versão para Prisma, Jest e Swagger Autogen. As versões foram mantidas para preservar a compatibilidade. Repetir as duas auditorias ao atualizar essas ferramentas e validar novamente migrations, testes e geração da documentação.

## Diagramas UML

### Classes

![Diagrama de classes do domínio](docs/diagramas/diagrama-classes.svg)

### Arquitetura e pacotes

![Diagrama de arquitetura e direção das dependências](docs/diagramas/diagrama-arquitetura.svg)

### Strategy

![Diagrama das estratégias de desconto](docs/diagramas/diagrama-strategy.svg)

### Sequência de registro de venda

![Diagrama de sequência do registro de venda e das respostas em caso de estoque insuficiente](docs/diagramas/sequencia-venda.svg)

As fontes Mermaid estão em [docs/diagramas](docs/diagramas). A documentação complementar detalha o [modelo de classes e Strategy](docs/diagrama-classes.md) e a [arquitetura e sequência de venda](docs/diagrama-arquitetura.md).

## Desenvolvimento colaborativo

O histórico do Git registra o desenvolvimento por branches temáticas e merges em `main`, com etapas para domínio e banco, repositórios, regras de negócio, rotas, Swagger, interface e documentação. Os commits `3d7927c`, `a89ac08` e `c3e17c5` registram, respectivamente, RED, GREEN e REFACTOR da regra de estoque. O GitHub hospeda o repositório compartilhado. Consulte as integrações locais com `git log --graph --oneline --all`.

## Limitações do protótipo

A API e o painel funcionam sem autenticação ou perfis de acesso e foram desenvolvidos para execução acadêmica local. A persistência usa um arquivo SQLite. Os fluxos cobrem cadastros, estoque e vendas, sem integração com pagamentos, emissão fiscal ou gestão de fornecedores. O painel consulta o estoque atual e permite informar o saldo inicial no cadastro, enquanto as alterações posteriores de saldo no fluxo HTTP ocorrem pelo registro e pelo cancelamento de vendas.
