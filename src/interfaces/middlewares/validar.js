const { z } = require('zod');

const vazio = z.strictObject({});

function validar({
  params = vazio,
  body = vazio.optional(),
  query = vazio,
} = {}) {
  const schema = z.object({ params, body, query });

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
