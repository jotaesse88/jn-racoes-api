const { z } = require('zod');

const id = z.string().trim().pipe(z.uuid());
const texto = z.string().trim().min(1);
const inteiro = z.number().int().max(2_147_483_647);
const paramsId = z.strictObject({ id });

module.exports = { id, texto, inteiro, paramsId };
