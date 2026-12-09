const { z } = require('zod');

const vazio = z.strictObject({});

function validar({ params = vazio, body = vazio.optional() } = {}) {
  // A API ainda não oferece filtros. A consulta deve estar vazia.
  const schema = z.object({ params, body, query: vazio });

  return (req, res, next) => {
    res.locals.entrada = schema.parse({
      params: req.params,
      body: req.body,
      query: req.query,
    });
    next();
  };
}

module.exports = validar;
