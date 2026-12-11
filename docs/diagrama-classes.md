# JN Rações API — Diagrama de classes UML

**Integrantes**
Júlio Sárney da Silva Silveira e Pablo Samuel Oliveira do Nascimento

## 1. Domínio de vendas

![Diagrama UML com as associações de Cliente e Produto e a composição entre Venda e ItemVenda](diagramas/diagrama-classes.svg)

[Fonte Mermaid](diagramas/diagrama-classes.mmd) · [Abrir o SVG](diagramas/diagrama-classes.svg)

Cada classe apresenta nome, atributos e operações. O sinal `+` indica visibilidade pública. As quatro entidades expõem apenas o construtor, que recebe um objeto com propriedades nomeadas, valida os dados e congela a instância com `Object.freeze`. As funções auxiliares de [validação](../src/domain/entities/validacao.js) pertencem ao módulo.

`UUID` representa um identificador armazenado como `String`. Os novos identificadores são gerados por padrão com `randomUUID()` no domínio ou `uuid()` no Prisma. Quando recebem IDs explícitos, as entidades validam texto não vazio. `Int` indica um `number` inteiro e `Date` corresponde a `DateTime` no [schema Prisma](../prisma/schema.prisma). Valores monetários são inteiros em centavos.

### Responsabilidades das entidades

| Entidade                                         | Dados e regras                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Produto](../src/domain/entities/Produto.js)     | Mantém nome, descrição, categoria, preço positivo, estoque não negativo e datas de criação e atualização. O código comercial é um inteiro positivo, independente do UUID. Pode estar ausente antes do cadastro. O [repositório](../src/infrastructure/repositories/PrismaProdutoRepository.js) incrementa a sequência e atribui o código, obrigatório e único no banco. |
| [Cliente](../src/domain/entities/Cliente.js)     | Reúne nome, telefone, e-mail, endereço e data de criação. O construtor converte o e-mail para minúsculas e valida seu formato. O banco garante a unicidade.                                                                                                                                                                                                             |
| [Venda](../src/domain/entities/Venda.js)         | Registra cliente, data, valores e situação. O subtotal soma os subtotais dos itens. O construtor rejeita descontos superiores ao subtotal e calcula `totalCentavos = subtotalCentavos - descontoCentavos`. Os estados aceitos são `CONCLUIDA` (padrão) e `CANCELADA`.                                                                                                   |
| [ItemVenda](../src/domain/entities/ItemVenda.js) | Registra a quantidade e o preço unitário vigente na venda. Calcula `subtotalCentavos = quantidade × precoUnitarioCentavos`. Uma mudança posterior no preço do produto preserva o valor registrado no item.                                                                                                                                                              |

### Relacionamentos e cardinalidades

A multiplicidade junto a cada classe indica quantas instâncias dela podem se relacionar com uma instância da outra extremidade.

| Relação             | Tipo       | Leitura                                                                                                                                                |
| ------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cliente — Venda     | Associação | Um cliente pode realizar de zero a muitas vendas (`0..*`). Cada venda referencia exatamente um cliente por `clienteId`.                                |
| Venda ◆— ItemVenda  | Composição | Uma venda registrada contém um ou mais itens (`1..*`). Cada item pertence exclusivamente a uma venda por `vendaId`. O losango preenchido marca o todo. |
| Produto — ItemVenda | Associação | Um produto pode aparecer em zero ou muitos itens (`0..*`). Cada item referencia exatamente um produto por `produtoId`.                                 |

[RegistrarVenda](../src/application/useCases/RegistrarVenda.js) exige pelo menos um item e rejeita produtos repetidos na mesma venda. Assim, dez unidades de um produto ocupam um único item com quantidade dez. A coleção do Prisma, isoladamente, admite zero itens. A multiplicidade mínima do diagrama expressa a regra do caso de uso.

A composição representa o vínculo exclusivo do item com a venda. O Prisma usa `onDelete: Restrict` nas três relações e impede excluir registros ainda referenciados. As entidades JavaScript guardam os IDs das referências. As coleções de navegação do Prisma aparecem como relações no desenho. O [contrato do repositório](../src/domain/repositories/VendaRepository.js) reúne a venda e seus itens no resultado `VendaComItens`.

## 2. Padrão GoF Strategy no cálculo de descontos

![RegistrarVenda utiliza o contrato EstrategiaDesconto, realizado por três estratégias](diagramas/diagrama-strategy.svg)

[Fonte Mermaid](diagramas/diagrama-strategy.mmd) · [Abrir o SVG](diagramas/diagrama-strategy.svg)

O padrão **Strategy** encapsula algoritmos intercambiáveis. [RegistrarVenda](../src/application/useCases/RegistrarVenda.js) atua como contexto do padrão. A [composição dos controladores](../src/comporControllers.js) seleciona a estratégia e a injeta pelo construtor. O desenho omite os três repositórios para destacar o cálculo. A multiplicidade `0..1` indica que o caso de uso também aceita a ausência de estratégia e, nesse caso, aplica desconto zero.

[**EstrategiaDesconto**](../src/domain/strategies/EstrategiaDesconto.js) é um contrato estrutural definido em JSDoc. O estereótipo `«interface»` e as linhas tracejadas com triângulo vazio representam a conformidade das classes com esse contrato. Em JavaScript, basta fornecer o método `calcular` compatível.

Ao executar a venda, o caso de uso passa um objeto `ContextoDesconto` com o subtotal em centavos e uma lista somente para leitura dos itens. O resultado deve ser um número inteiro entre zero e o subtotal.

| Estratégia                                                                 | Regra de cálculo                                                                                                                                                                       |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [SemDesconto](../src/domain/strategies/SemDesconto.js)                     | Ignora o contexto e retorna zero. Por isso, a assinatura concreta não declara parâmetros.                                                                                              |
| [DescontoPercentual](../src/domain/strategies/DescontoPercentual.js)       | Recebe um percentual de 0 a 100, inclusive. Usa apenas o subtotal do contexto e uma fração com numerador e denominador em `bigint` para arredondar o desconto ao centavo mais próximo. |
| [DescontoPorQuantidade](../src/domain/strategies/DescontoPorQuantidade.js) | Soma as unidades de todos os itens. A partir de dez unidades, delega o cálculo a uma instância de `DescontoPercentual` configurada com 5%. Abaixo desse limite, retorna zero.          |

A seta tracejada entre as duas últimas estratégias indica uma dependência. A instância de 5% fica no escopo do módulo. Por exemplo, uma venda com seis unidades de um produto e quatro de outro atinge o limite. Para um subtotal de R$ 120,00, o desconto é de R$ 6,00 e o total é de R$ 114,00.

Uma nova política pode implementar `calcular` e ser registrada na seleção de estratégias, com os ajustes de entrada necessários. O fluxo de consulta do cliente, verificação do estoque, criação dos itens e registro da venda permanece o mesmo.
