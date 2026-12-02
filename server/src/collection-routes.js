import { Router } from 'express';
import { z, ZodError } from 'zod';
import { STATES } from './game.js';

const id = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Identificador inválido.');
const input = z.strictObject({
  name: z.string().trim().min(1).max(120), platform: id, genre: id,
  description: z.string().trim().max(1000).default(''),
  notes: z.string().trim().max(1000).default(''),
  tags: z.array(z.string().trim().min(1).max(30)).max(20).default([]).transform((tags) => [...new Map(tags.map((tag) => [tag.toLocaleLowerCase('es'), tag])).values()]),
  hours: z.coerce.number().min(0).max(100000).default(0),
  state: z.enum(STATES).default('Pendiente'),
});
const collectionQuery = z.strictObject({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).optional().default(1),
  q: z.string().trim().max(120).optional(),
  platform: id.transform((value) => value.toLowerCase()).optional(),
  genre: id.transform((value) => value.toLowerCase()).optional(),
  state: z.enum(STATES).optional(),
});
const missing = (res) => res.status(404).json({ message: 'Juego no encontrado.' });
export function collectionRoutes({ catalogs, game, media }) {
  const router = Router();
  router.get('/catalogs', async (_req, res) => res.json(await catalogs.list()));
  router.get('/games', async (req, res) => {
    const query = collectionQuery.safeParse(req.query);
    if (!query.success) return res.status(400).json({ message: 'Revisa la búsqueda, los filtros y el número de página.' });
    res.json(await game.list(String(req.user._id), query.data));
  });
  router.get('/dashboard', async (req, res) => res.json(await game.stats(String(req.user._id))));
  router.get('/games/:id', async (req, res) => {
    const record = await game.get(String(req.user._id), id.parse(req.params.id));
    return record ? res.json({ game: record }) : missing(res);
  });
  async function readInput(body) {
    const data = input.parse(body);
    if (!await catalogs.valid(data.platform, data.genre)) throw new ZodError([{ code: 'custom', path: ['platform'], message: 'Selecciona una plataforma y un género existentes.' }]);
    return data;
  }
  router.post('/games', async (req, res) => {
    const record = await game.create(String(req.user._id), await readInput(req.body));
    res.status(201).json({ game: record });
  });
  router.put('/games/:id', async (req, res) => {
    const recordId = id.parse(req.params.id);
    const owner = String(req.user._id);
    if (!await game.get(owner, recordId)) return missing(res);
    const record = await game.update(owner, recordId, await readInput(req.body));
    return record ? res.json({ game: record }) : missing(res);
  });
  router.delete('/games/:id', async (req, res) => {
    const removed = await (media ? media.remove.bind(media) : game.remove.bind(game))(String(req.user._id), id.parse(req.params.id));
    return removed ? res.sendStatus(204) : missing(res);
  });
  router.use((error, _req, res, next) => {
    if (error instanceof ZodError) return res.status(400).json({ message: 'Revisa los datos: nombre de 1 a 120 caracteres, plataforma y género válidos, estado permitido y textos de hasta 1000 caracteres. Etiquetas: hasta 20 de 1–30 caracteres. Horas jugadas: un número entre 0 y 100000. No se admiten campos adicionales ni una página inválida.' });
    next(error);
  });
  return router;
}
