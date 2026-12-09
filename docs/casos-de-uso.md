# Casos de uso da JN Rações API

Os casos de uso em `src/application/useCases` recebem repositórios no construtor. Seus métodos `executar` operam com entidades de domínio, valores de entrada e os contratos em `src/domain/repositories`. A persistência e as transações ficam nos adaptadores.

| Recurso | Casos de uso                                                                                  | Entrada de `executar`                                                                                                                                                 |
| ------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Produto | `CadastrarProduto`, `ListarProdutos`, `BuscarProduto`, `AtualizarProduto`, `ExcluirProduto`   | Cadastro recebe os dados do produto. Listagem recebe zero argumentos. Busca e exclusão recebem `id`. Atualização recebe `id, dados`.                                  |
| Cliente | `CadastrarCliente`, `ListarClientes`, `BuscarCliente`, `AtualizarCliente`, `ExcluirCliente`   | Cadastro recebe os dados do cliente. Listagem recebe zero argumentos. Busca e exclusão recebem `id`. Atualização recebe `id, dados`.                                  |
| Venda   | `RegistrarVenda`, `ListarVendas`, `BuscarVenda`, `ConsultarVendasPorCliente`, `CancelarVenda` | Registro recebe `{ clienteId, itens: [{ produtoId, quantidade }] }`. Listagem recebe zero argumentos. Busca e cancelamento recebem `id`. Consulta recebe `clienteId`. |

Os casos de uso de produto, cliente e consulta de venda recebem diretamente o repositório correspondente. `RegistrarVenda` recebe um objeto com `clienteRepository`, `produtoRepository`, `vendaRepository` e, opcionalmente, `estrategiaDesconto`.

O repositório gera o código comercial numérico do produto na mesma transação que cria o cadastro. O UUID continua sendo o identificador de rotas e relacionamentos. A API apresenta o código com pelo menos três dígitos, como `001`, e a exclusão de um produto preserva a sequência de códigos emitidos.

As listagens aceitam filtros combináveis. Produtos podem ser consultados por trecho do nome, código comercial exato, categoria exata e estoque. `estoqueBaixo=true` seleciona até cinco unidades e `false` seleciona mais de cinco. Clientes podem ser consultados por trechos de nome, telefone e e-mail. Nomes e categorias são comparados sem distinção de maiúsculas ou acentos, e o filtro de telefone compara os dígitos. O histórico geral de vendas aceita `status`, `clienteId`, `dataInicio` e `dataFim`. A rota de histórico de um cliente admite os mesmos filtros de status e datas. Os limites são inclusivos e consideram dias inteiros em UTC no formato `AAAA-MM-DD`.

Cadastros retornam a entidade criada. Atualizações cadastrais aceitam campos parciais e preservam identidade e data de criação. Para produto, a atualização aceita `nome`, `descricao`, `categoria` e `precoCentavos`. O cadastro aceita `quantidadeEmEstoque`, que tem valor inicial zero por padrão. A atualização cadastral rejeita uma tentativa de alterar o estoque, que segue as operações de ajuste atômico do repositório. Para cliente, a entidade normaliza o e-mail. O caso de uso consulta sua disponibilidade no cadastro e na troca de endereço de e-mail. O índice único protege contra escritas concorrentes.

Buscas por ID reportam `NAO_ENCONTRADO` para registros ausentes. Exclusões usam os erros do repositório. As chaves estrangeiras impedem exclusões de produtos e clientes presentes no histórico de vendas, inclusive canceladas, com o código `INTEGRIDADE`. Listagens retornam arrays. `ConsultarVendasPorCliente` devolve `[]` quando o ID informado não possui histórico.

## Vendas e estoque

`RegistrarVenda` valida cliente, itens e quantidades, rejeita IDs de produto repetidos e verifica o saldo. `ItemVenda` registra o preço consultado e calcula seu subtotal. O registro envia a venda, os itens e as baixas em uma transação. A baixa condicionada ao estoque disponível protege contra concorrência. Os casos de uso de venda retornam `{ venda, itens }` ou listas desse formato.

`CancelarVenda` lê a venda com os itens históricos, recusa uma venda já cancelada e solicita a transição de `CONCLUIDA` para `CANCELADA`. Cada item fornece a quantidade que retorna ao estoque. `atualizarStatus` condiciona a escrita ao status `CONCLUIDA`, e só aplica os ajustes após a mudança de status. Duas chamadas que leem o mesmo status inicial disputam a transição, e só uma restaura o estoque. Uma falha na devolução reverte também a mudança de status. O histórico mantém preços, quantidades, descontos e valores originais.

## GoF Strategy

O cálculo de desconto varia independentemente do registro da venda. O contrato `EstrategiaDesconto`, em `src/domain/strategies`, define `calcular({ subtotalCentavos, itens })`. O chamador injeta uma implementação no construtor de `RegistrarVenda`. O caso de uso valida o desconto retornado e `Venda` impõe o limite do subtotal e calcula o total. A omissão da estratégia equivale a zero centavos, mantendo a compatibilidade com os chamadores existentes.

- `SemDesconto` devolve zero centavos.
- `DescontoPercentual` aceita percentuais numéricos finitos de 0 a 100, inclusive. Usa a representação decimal do percentual e arredonda ao centavo mais próximo, com os empates para cima.
- `DescontoPorQuantidade` soma as quantidades dos itens. A partir de 10 unidades, aplica 5% ao subtotal com o mesmo arredondamento.

## SOLID, DDD e GRASP

| Princípio                | Exemplo                                                                                                                                                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Single Responsibility    | `CancelarVenda` coordena o cancelamento. `Venda` protege os valores monetários. O repositório executa a transação.                                                                                                         |
| Open/Closed              | Uma nova política promocional implementa `calcular` e pode ser injetada sem editar `RegistrarVenda`.                                                                                                                       |
| Liskov Substitution      | As três estratégias aceitam o mesmo contexto válido e retornam descontos inteiros dentro do limite do subtotal. O caso de uso pode trocar uma pela outra pela mesma interface.                                             |
| Interface Segregation    | `ListarProdutos` usa apenas `listar`. `RegistrarVenda` usa apenas `buscarPorId` dos repositórios de cliente e produto e `registrar` do repositório de vendas. Os mocks implementam somente as operações usadas no cenário. |
| Dependency Inversion     | Os casos de uso recebem repositórios e desconto por injeção, conforme os contratos do domínio. A infraestrutura implementa a persistência.                                                                                 |
| GRASP Information Expert | `ItemVenda` possui preço unitário e quantidade e calcula o subtotal do item. `Venda` possui subtotal e desconto e calcula o total.                                                                                         |
| GRASP Low Coupling       | A aplicação solicita ao repositório uma transição condicional e os ajustes. O adaptador decide como executar a escrita e a transação no banco.                                                                             |
| GRASP High Cohesion      | Cada módulo de aplicação coordena uma operação. A normalização do e-mail fica na entidade e a consulta de disponibilidade é reutilizada pelos dois fluxos que gravam e-mail.                                               |

## Formatação no Windows

A configuração do Prettier exige LF e o checkout usa `core.autocrlf=true`. A reprodução com a API do Prettier confirmou que 23 dos 24 avisos anteriores desaparecem ao normalizar CRLF em memória. O teste RED já usa LF, mas o Prettier propõe reformatar duas declarações de mocks. O teste foi preservado integralmente. Em uma mudança exclusiva de formatação, o projeto pode declarar `* text=auto eol=lf` em `.gitattributes`, alinhar o editor a LF e verificar um checkout novo com Prettier. A formatação do teste RED pode ser tratada nessa mudança, preservando suas expectativas e as evidências históricas.
