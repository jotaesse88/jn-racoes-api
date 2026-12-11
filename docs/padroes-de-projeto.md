# Padrões de projeto e princípios na JN Rações API

O documento relaciona os padrões às responsabilidades, contratos e chamadas observáveis no repositório. Os casos de uso de venda são o exemplo recorrente porque envolvem validação, regras do negócio e uma transação de persistência.

## Padrões GoF

### Singleton

**Definição.** Centraliza a criação de uma instância compartilhada e fornece um ponto de acesso a ela.

**Implementação e justificativa.** `getPrismaClient()` mantém a variável `client` no escopo do módulo. A expressão `client ??= new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: adapterUrl }) })` inicializa o cliente sob demanda. Os construtores dos repositórios reutilizam esse cliente por padrão, centralizando a abertura da conexão e a configuração do adaptador. [Cliente Prisma](../src/infrastructure/database/prismaClient.js) · [Repositório de vendas](../src/infrastructure/repositories/PrismaVendaRepository.js)

**Limite.** O compartilhamento vale para a instância carregada do módulo em um processo. Os repositórios também aceitam um cliente explícito, o que permite isolar testes e usar conexões diferentes quando necessário.

### Strategy

**Definição.** Representa algoritmos intercambiáveis por um contrato comum e delega a escolha ao componente que configura a operação.

**Implementação e justificativa.** `EstrategiaDesconto` define `calcular(contexto)` em JSDoc. `SemDesconto`, `DescontoPercentual` e `DescontoPorQuantidade` oferecem cálculos distintos. A fábrica `criarRegistro` escolhe a implementação com base em `desconto.tipo`. `RegistrarVenda` fornece o subtotal e os itens e recebe um desconto em centavos. A regra por quantidade, por exemplo, usa 5% quando a soma das unidades chega a dez. A troca da política fica localizada e os cálculos podem ser testados isoladamente. [Estratégias](../src/domain/strategies) · [Composição](../src/comporControllers.js) · [Caso de uso](../src/application/useCases/RegistrarVenda.js) · [Testes](../tests/descontos.test.js)

**Limite.** A API aceita um conjunto explícito de tipos no esquema Zod. Um novo tipo precisa ser exposto pelo validador e associado a uma fábrica na composição.

## Padrões GRASP

### Controller

**Definição.** Atribui a recepção de uma operação do sistema a um objeto que a encaminha aos responsáveis pelo processamento.

**Implementação e justificativa.** Após a validação da rota, `VendaController.registrar` lê `res.locals.entrada.body`, obtém o caso de uso por `criarRegistro(desconto)` e chama `executar(pedido)`. Depois da gravação, monta o JSON com `201` e `Location`. Essa divisão concentra a tradução HTTP no adaptador e mantém a coordenação da venda na aplicação. [Rotas da API](../src/interfaces/routes/api.js) · [VendaController](../src/interfaces/controllers/VendaController.js)

**Limite.** Esse controller é um adaptador acoplado à interface de requisição e resposta do Express. Outros canais podem invocar o caso de uso por adaptadores próprios.

### Information Expert

**Definição.** Atribui uma responsabilidade a quem possui os dados necessários para executá-la.

**Implementação e justificativa.** `ItemVenda` calcula e valida `subtotalCentavos` a partir da quantidade e do preço unitário que a própria entidade armazena. `Venda` calcula `totalCentavos` com seu subtotal e desconto e verifica se o desconto cabe nesse subtotal. Assim, o cálculo permanece junto dos dados e das invariantes correspondentes. [ItemVenda](../src/domain/entities/ItemVenda.js) · [Venda](../src/domain/entities/Venda.js)

**Limite.** As informações vêm de fontes diferentes. O caso de uso reúne os itens e calcula o subtotal da venda. A infraestrutura confirma o saldo na escrita porque a consulta anterior pode ficar desatualizada.

### Low Coupling

**Definição.** Reduz o conhecimento que um componente precisa ter sobre implementações vizinhas.

**Implementação e justificativa.** `RegistrarVenda` recebe objetos com `buscarPorId` e `registrar`; os testes fornecem mocks em memória com esses métodos. O caso de uso pode ser exercitado sem carregar Express, Prisma ou SQLite. [RegistrarVenda](../src/application/useCases/RegistrarVenda.js) · [Teste de saldo insuficiente](../tests/registrarVenda.test.js)

**Limite.** O acoplamento restante inclui assinaturas, dados de domínio e códigos de erro. A composição conhece implementações concretas para conectá-las.

### High Cohesion

**Definição.** Agrupa responsabilidades próximas em torno de uma finalidade clara.

**Implementação e justificativa.** `RegistrarVenda` reúne as etapas da operação de venda. A função local `validarItens` concentra as garantias sobre a entrada dos itens, e o repositório mantém juntas as operações que precisam participar da mesma transação. Isso torna mais fácil localizar a ordem do fluxo e a unidade de persistência. [Caso de uso](../src/application/useCases/RegistrarVenda.js) · [Repositório](../src/infrastructure/repositories/PrismaVendaRepository.js)

**Limite.** A coesão do fluxo requer coordenação entre consulta ao estoque e atualização condicional. A primeira produz uma rejeição antecipada, enquanto a segunda protege a transação diante de alterações concorrentes.

## Princípios SOLID

### Single Responsibility Principle (SRP)

**Definição.** Um módulo deve ter uma razão principal para mudar.

**Implementação e justificativa.** Uma mudança de status ou cabeçalho HTTP pertence a `VendaController`, uma mudança na coordenação do registro a `RegistrarVenda` e uma mudança na implementação da transação a `PrismaVendaRepository`. Por exemplo, o controller usa `res.location(...).status(201).json(...)` e a chamada a `$transaction` fica no repositório. Essa distribuição reduz a propagação de alterações técnicas. [Controller](../src/interfaces/controllers/VendaController.js) · [Caso de uso](../src/application/useCases/RegistrarVenda.js) · [Repositório](../src/infrastructure/repositories/PrismaVendaRepository.js)

**Limite.** Uma mudança que afete o contrato público de venda pode envolver o esquema Zod, a documentação OpenAPI e o caso de uso.

### Open/Closed Principle (OCP)

**Definição.** Permite ampliar um comportamento com mudanças localizadas e preservar o algoritmo estável.

**Implementação e justificativa.** `RegistrarVenda` chama `estrategiaDesconto.calcular(contexto)`. As políticas existentes adotam o mesmo ponto de extensão, de forma que uma nova política pode ser injetada sem reescrever as etapas de consulta, montagem e gravação da venda. [Contrato de estratégia](../src/domain/strategies/EstrategiaDesconto.js) · [Caso de uso](../src/application/useCases/RegistrarVenda.js)

**Limite.** A extensão do conjunto público de descontos exige atualizar a composição, o esquema de entrada e a especificação OpenAPI correspondente.

### Liskov Substitution Principle (LSP)

**Definição.** Implementações de uma abstração devem poder substituí-la preservando as garantias esperadas pelo consumidor.

**Implementação e justificativa.** O contrato de `EstrategiaDesconto` espera um valor inteiro em centavos entre zero e o subtotal. `SemDesconto` devolve zero. As outras estratégias devolvem valores segundo suas regras usando o mesmo contexto de subtotal e itens. `RegistrarVenda` valida o retorno e `Venda` protege o limite superior. Os testes exercitam cálculos e a integração da estratégia com o caso de uso, evidenciando substituição nesse ponto de extensão. [Contrato](../src/domain/strategies/EstrategiaDesconto.js) · [Entidade Venda](../src/domain/entities/Venda.js) · [Testes de desconto](../tests/descontos.test.js)

**Limite.** As assinaturas são estruturais e documentadas em JSDoc. As validações de execução e os testes cobrem as implementações conhecidas. A compatibilidade de um novo adaptador depende do respeito às mesmas garantias.

### Interface Segregation Principle (ISP)

**Definição.** Consumidores devem depender apenas das operações de que precisam.

**Implementação e justificativa.** O domínio separa os contratos de cliente, produto e venda. No construtor de `RegistrarVenda`, anotações JSDoc com `Pick` limitam as dependências a `buscarPorId` nos dois primeiros repositórios e `registrar` no terceiro. O teste de saldo insuficiente fornece somente esses métodos, o que reduz o contrato necessário ao cenário. [Contratos de persistência](../src/domain/repositories) · [Assinatura do construtor](../src/application/useCases/RegistrarVenda.js) · [Exemplo com mocks](../tests/registrarVenda.test.js)

**Limite.** O recorte é documental e os adaptadores concretos continuam reunindo operações de persistência por recurso.

### Dependency Inversion Principle (DIP)

**Definição.** As políticas da aplicação dependem de abstrações e os detalhes de infraestrutura se ajustam a elas.

**Implementação e justificativa.** `RegistrarVenda` usa assinaturas definidas no domínio. `PrismaVendaRepository` documenta a implementação de `VendaRepository` e converte os dados lidos do ORM em entidades. `comporControllers` injeta o adaptador no caso de uso. Assim, a aplicação usa o contrato de gravação e a infraestrutura resolve como executá-lo. [Contrato VendaRepository](../src/domain/repositories/VendaRepository.js) · [Implementação Prisma](../src/infrastructure/repositories/PrismaVendaRepository.js) · [Composição](../src/comporControllers.js)

**Limite.** A abstração cobre as operações empregadas pelos casos de uso. Outro mecanismo de persistência teria de reproduzir semânticas como atomicidade, baixa condicional e erros reconhecidos.

## Arquitetura e conceitos complementares

### Clean Architecture

**Definição.** Organiza o sistema de modo que as dependências de código apontem para as políticas internas.

**Implementação e justificativa.** O domínio contém entidades, estratégias e contratos. Os casos de uso dependem desses elementos. Express e Zod estão na interface HTTP, e Prisma e SQLite nas fronteiras de persistência. Por exemplo, `RegistrarVenda` cria `ItemVenda` e `Venda` e chama o repositório injetado. O código de domínio pode ser testado isoladamente e o fluxo HTTP tem pontos explícitos de adaptação. [Arquitetura e sequência](diagrama-arquitetura.md) · [Caso de uso](../src/application/useCases/RegistrarVenda.js)

**Limite.** A fronteira usa objetos JavaScript e JSDoc. O middleware HTTP conhece erros de domínio para traduzi-los em respostas.

### Repository

**Definição.** Expõe operações de obtenção e persistência alinhadas ao modelo de domínio e encapsula o acesso às fontes de dados.

**Implementação e justificativa.** `PrismaVendaRepository.registrar(venda, itens, ajustesEstoque)` executa a criação de venda e itens com as baixas na mesma `$transaction`. `mapearVenda` devolve objetos `Venda` e `ItemVenda`. O caso de uso trabalha com uma única operação persistente e a transação protege a integridade do estoque. [Contratos e transações](repositories.md) · [Repositório Prisma](../src/infrastructure/repositories/PrismaVendaRepository.js)

**Limite.** Os contratos precisam descrever o comportamento da operação transacional. Alterar o mecanismo de persistência requer um adaptador que preserve esse comportamento.

### Injeção de dependências

**Definição.** Entrega a um objeto suas dependências a partir de uma composição externa.

**Implementação e justificativa.** `comporControllers` instancia os repositórios e os entrega aos construtores dos casos de uso. `criarRegistro` também fornece a estratégia selecionada. Os controllers recebem os casos de uso e, em testes, as mesmas assinaturas aceitam mocks. A criação das dependências fica visível em um ponto de composição. [Composição](../src/comporControllers.js) · [Teste de cenários](../tests/registrarVenda.cenarios.test.js)

**Limite.** A composição é manual. Uma nova operação usada por um controller precisa ser conectada explicitamente.

### Separação de responsabilidades

**Definição.** Distribui preocupações do sistema entre módulos com funções próprias.

**Implementação e justificativa.** O painel coleta dados e chama a API. `validar` aplica o esquema Zod e grava a entrada processada, o controller delega a operação, e `tratarErros` traduz falhas para respostas HTTP. Por exemplo, `ESTOQUE_INSUFICIENTE` vira `409` no middleware. A regra permanece na aplicação e na persistência, e a decisão sobre o status HTTP fica centralizada. [Painel](../public/js/nova-venda.js) · [Validação HTTP](../src/interfaces/middlewares/validar.js) · [Tratamento de erros](../src/interfaces/middlewares/tratarErros.js)

**Limite.** O painel faz verificações de usabilidade e apresenta uma prévia de preços. O servidor valida a entrada e resolve o valor e o saldo usados no registro.

### Conceitos de DDD

**Definição.** Domain-Driven Design orienta o modelo pela linguagem do negócio e coloca suas regras perto dos conceitos que elas descrevem.

**Implementação e justificativa.** `Cliente`, `Produto`, `Venda` e `ItemVenda` são entidades com identidade. Termos como estoque, baixa, desconto e cancelamento aparecem em entidades, casos de uso e contratos. Por exemplo, `Venda` preserva as invariantes de status e desconto, e `CancelarVenda` descreve a transição e a devolução das quantidades. A linguagem compartilhada facilita relacionar os casos de uso ao código. [Entidades](../src/domain/entities) · [CancelarVenda](../src/application/useCases/CancelarVenda.js) · [Diagrama UML](diagrama-classes.md)

**Limite.** A evidência sustenta conceitos de modelagem tática, como entidades, identidade e invariantes. A distinção prática entre `Venda` e seus itens aparece na persistência, e a estrutura do código carece de uma fronteira explícita de agregado. O repositório também carece de evidências suficientes para atribuir contextos delimitados, eventos de domínio ou outros padrões estratégicos de DDD.
