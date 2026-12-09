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
