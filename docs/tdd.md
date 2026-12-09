# TDD da validação de estoque na venda

## RED

O teste em `tests/registrarVenda.test.js` usa entidades de domínio e mocks dos três repositórios. O cliente e o produto existem. O produto tem duas unidades em estoque e o pedido solicita três. O teste exige uma rejeição com o código `ESTOQUE_INSUFICIENTE` e, após a rejeição, verifica que o repositório de vendas não recebeu uma chamada de gravação.

O teste foi escrito primeiro. Antes da execução, foi criada a classe `RegistrarVenda` com um método assíncrono vazio para permitir que o Jest importe e invoque o caso de uso. O teste usa apenas dependências em memória.

```powershell
npm.cmd test -- --runInBand --runTestsByPath tests/registrarVenda.test.js
```

Saída real relevante (código de saída `1`):

```text
FAIL tests/registrarVenda.test.js
  × rejeita a venda quando a quantidade solicitada excede o estoque (3 ms)

  ● rejeita a venda quando a quantidade solicitada excede o estoque

    expect(received).rejects.toMatchObject()

    Received promise resolved instead of rejected
    Resolved to value: undefined
```

```text
Test Suites: 1 failed, 1 total
Tests:       1 failed, 1 total
```

O Jest chegou à asserção de rejeição na linha 28. O método resolveu a promessa com `undefined`, pois a regra de estoque ainda não foi implementada. A asserção sobre a gravação será alcançada quando a rejeição esperada ocorrer. A execução foi encerrada na fase RED.

## GREEN

`RegistrarVenda` recebe os três repositórios por injeção de dependência. A consulta inicial rejeita saldo insuficiente antes de chamar `registrar`. Para uma venda válida, o caso de uso cria os itens com os preços consultados e envia todos os ajustes de estoque na mesma chamada de gravação. O repositório revalida o saldo ao baixá-lo na transação, inclusive diante de alterações concorrentes. Produtos repetidos são rejeitados após a normalização dos IDs. Nesta fase, a venda usa o desconto padrão de zero centavos da entidade `Venda`.

O teste original passou sem alterações, antes de acrescentar os demais cenários.

```powershell
npm.cmd test -- --runInBand --runTestsByPath tests/registrarVenda.test.js
```

Trecho da saída real (código de saída `0`).

```text
PASS tests/registrarVenda.test.js
  √ rejeita a venda quando a quantidade solicitada excede o estoque (3 ms)

Test Suites: 1 passed, 1 total
Tests:       1 passed, 1 total
```

```powershell
npm.cmd test -- --runInBand
npm.cmd run test:coverage -- --runInBand
npm.cmd run lint
.\node_modules\.bin\prettier.cmd --check .
.\node_modules\.bin\prettier.cmd --check docs/tdd.md src/application/useCases/RegistrarVenda.js tests/registrarVenda.cenarios.test.js
git diff --check
```

- A suíte completa e a execução com cobertura retornaram código `0`, com `Test Suites: 7 passed, 7 total` e `Tests: 33 passed, 33 total` em ambas. Os testes de integração usam bancos SQLite temporários.
- O relatório global registrou `98.41` em instruções, `93.93` em ramificações, `100` em funções e `98.36` em linhas. `RegistrarVenda.js` atingiu `100` nas quatro métricas.
- O ESLint retornou código `0`. A verificação global do Prettier retornou código `1` e informou `Code style issues found in 24 files`. Os 24 arquivos apontados já existiam e estão sem alterações nesta fase, incluindo o teste RED. A verificação dos três arquivos desta fase retornou código `0`.
- `git diff --check` retornou código `0`.

## REFACTOR

A validação dos itens foi extraída para `validarItens`, deixando `executar` responsável por coordenar as consultas, a montagem e a gravação da venda. As baixas passaram a ser derivadas dos itens de domínio já construídos. Cada ajuste usa a quantidade do item persistido e a ordem dos ajustes continua sendo a ordem dos itens.

Após a refatoração e antes de acrescentar novas funcionalidades, foi executado:

```powershell
npm.cmd test -- --runInBand
```

Trecho da saída real (código de saída `0`).

```text
PASS tests/registrarVenda.cenarios.test.js
PASS tests/entities.test.js
PASS tests/registrarVenda.test.js

Test Suites: 7 passed, 7 total
Tests:       33 passed, 33 total
Snapshots:   0 total
Time:        8.815 s
```

Os testes das fases RED e GREEN foram preservados integralmente.
