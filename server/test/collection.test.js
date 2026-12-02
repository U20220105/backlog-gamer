import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers.js';
import { memoryCollection } from './collection-helpers.js';
import { IDLE_MS } from '../src/app.js';
async function setup(t) {
  const f = await fixture(memoryCollection()); t.after(f.close);
  async function account(suffix) {
    const c = f.client(); await c.call('/auth/csrf');
    assert.equal((await c.call('/auth/register', { method: 'POST', body: { username: 'piloto_' + suffix, email: suffix + '@example.com', password: 'Clave de prueba 123!' } })).status, 201);
    return c;
  }
  const a = await account('a'), b = await account('b');
  const { data } = await a.call('/catalogs');
  const input = { name: 'RX-78-2', platform: data.platforms[1].id, genre: data.genres[0].id };
  return { ...f, a, b, input };
}
test('catálogos protegidos, completos y ordenados; colección vacía', async (t) => {
  const f = await setup(t);
  assert.equal((await f.client().call('/catalogs')).status, 401);
  assert.equal((await f.client().call('/games')).status, 401);
  const { data } = await f.a.call('/catalogs');
  assert.equal(data.platforms.length, 8); assert.equal(data.genres.length, 13);
  assert.equal(data.platforms[0].name, 'PC'); assert.equal(data.platforms[7].name, 'Otra');
  assert.deepEqual(data.genres.slice(0, 3).map((s) => s.name), ['Acción', 'Aventura', 'RPG']);
  assert.equal((await f.a.call('/games')).data.total, 0);
});
test('crear, consultar, editar y eliminar; estado inicial y textos recortados', async (t) => {
  const { a, input } = await setup(t);
  const created = await a.call('/games', { method: 'POST', body: { ...input, name: ' RX-78-2 ' } });
  assert.equal(created.status, 201); const item = created.data.game;
  assert.equal(item.name, 'RX-78-2'); assert.equal(item.state, 'Pendiente'); assert.equal(item.owner, undefined);
  assert.ok(item.createdAt); assert.ok(item.updatedAt);
  assert.equal((await a.call('/games/' + item.id)).data.game.platform.name, 'PlayStation 5');
  assert.equal((await a.call('/games/' + item.id, { method: 'PUT', body: { ...input, state: 'Terminado', notes: ' Listo ' } })).data.game.notes, 'Listo');
  assert.equal((await a.call('/games/' + item.id, { method: 'DELETE' })).status, 204);
  assert.equal((await a.call('/games/' + item.id)).status, 404);
});
test('un segundo usuario no lista, consulta, edita ni elimina registros ajenos', async (t) => {
  const { a, b, input } = await setup(t);
  const id = (await a.call('/games', { method: 'POST', body: input })).data.game.id;
  assert.equal((await b.call('/games')).data.total, 0);
  for (const method of ['GET', 'PUT', 'DELETE']) assert.equal((await b.call('/games/' + id, { method, ...(method === 'PUT' ? { body: { ...input, name: 'Robado' } } : {}) })).status, 404);
  assert.equal((await a.call('/games/' + id)).data.game.name, input.name);
});
test('rechaza referencias inexistentes, tipos y campos adicionales, textos largos y estados inválidos', async (t) => {
  const { a, input } = await setup(t);
  for (const body of [{}, { ...input, name: ' ' }, { ...input, name: 'x'.repeat(121) }, { ...input, platform: 'bad' }, { ...input, genre: 'f'.repeat(24) }, { ...input, platform: { $ne: null } }, { ...input, state: 'Pintado' }, { ...input, description: 'x'.repeat(1001) }, { ...input, notes: [] }, { ...input, owner: '1' }, { ...input, createdAt: 'ayer' }, { ...input, cover: 'url' }]) {
    assert.equal((await a.call('/games', { method: 'POST', body })).status, 400);
  }
  assert.equal((await a.call('/games/no-es-id')).status, 400);
  for (const query of ['page=0','page=-1','page=1.5','page=abc','page=1&page=2','owner=otro']) assert.equal((await a.call('/games?' + query)).status, 400);
  assert.equal((await a.call('/games')).data.total, 0);
});
test('paginación de 12 sin registros de otro usuario', async (t) => {
  const { a, b, input } = await setup(t);
  for (let i = 0; i < 13; i++) await a.call('/games', { method: 'POST', body: { ...input, name: 'Modelo ' + i } });
  await b.call('/games', { method: 'POST', body: input });
  const first = (await a.call('/games')).data, second = (await a.call('/games?page=2')).data;
  assert.equal(first.total, 13); assert.equal(first.items.length, 12); assert.equal(first.pages, 2); assert.equal(second.items.length, 1);
  assert.equal(first.items[0].name, 'Modelo 12'); assert.equal(second.items[0].name, 'Modelo 0');
});
test('CSRF, origen, caducidad y revocación protegen las operaciones nuevas', async (t) => {
  const f = await setup(t); const { a, input } = f;
  const id = (await a.call('/games', { method: 'POST', body: input })).data.game.id;
  for (const headers of [{ 'x-csrf-token': '' }, { origin: 'https://ajeno.example' }]) {
    for (const [method, path] of [['POST', '/games'], ['PUT', '/games/' + id], ['DELETE', '/games/' + id]]) assert.equal((await a.call(path, { method, body: input, headers })).status, 403);
  }
  f.advance(IDLE_MS - 1); assert.equal((await a.call('/games')).status, 200);
  f.advance(1); assert.equal((await a.call('/games/' + id)).status, 401);
  await f.b.call('/auth/logout', { method: 'POST' });
  assert.equal((await f.b.call('/games')).status, 401);
});

test('busca literalmente y combina filtros antes de paginar; dashboard privado tras CRUD', async (t) => {
  const { a, b, input, client } = await setup(t);
  const { data: { platforms, genres } } = await a.call('/catalogs');
  const stats = async (user) => (await user.call('/dashboard')).data;
  const create = async (user, fields) => {
    const result = await user.call('/games', { method: 'POST', body: { ...input, ...fields } });
    assert.equal(result.status, 201);
    return result.data.game;
  };
  assert.equal((await client().call('/dashboard')).status, 401);
  assert.deepEqual(await stats(a), { total: 0, byState: { 'Pendiente': 0, 'Jugando': 0, Terminado: 0 }, byPlatform: [], totalHours: 0, recent: [] });
  const first = await create(a, { name: 'Modelo [RX] 0', state: 'Terminado' });
  for (let index = 1; index < 13; index++) await create(a, { name: 'Modelo [RX] ' + index, state: 'Terminado' });
  await create(a, { name: 'Modelo [RX] plataforma', state: 'Terminado', platform: platforms[2].id });
  await create(a, { name: 'Modelo [RX] género', state: 'Terminado', genre: genres[1].id });
  await create(a, { name: 'Modelo [RX] estado', state: 'Jugando' });
  await create(a, { name: 'Modelo RX sin corchetes', state: 'Terminado' });
  const other = await create(b, { name: 'Modelo [RX] ajeno', state: 'Terminado' });

  const query = new URLSearchParams({ q: ' [rx] ', platform: input.platform, genre: input.genre, state: 'Terminado' });
  const list = async (page) => (await a.call('/games?' + query + '&page=' + page)).data;
  assert.equal((await list(1)).total, 13);
  assert.equal((await list(1)).items.length, 12);
  assert.deepEqual((await list(2)).items.map(({ id }) => id), [first.id]);
  for (const invalid of ['q=a&q=b', 'q=' + 'a'.repeat(121), 'state=Listo', 'platform=invalido', 'genre=1/144']) {
    assert.equal((await a.call('/games?' + invalid)).status, 400);
  }

  const before = await stats(a);
  assert.equal(before.total, 17);
  assert.deepEqual(before.byState, { 'Pendiente': 0, 'Jugando': 1, Terminado: 16 });
  assert.deepEqual(before.byPlatform.map(({ count }) => count), [1, 16]);
  assert.equal(before.recent.length, 5);
  assert.equal(before.recent[0].name, 'Modelo RX sin corchetes');
  assert.deepEqual((await stats(b)).recent.map(({ id }) => id), [other.id]);

  const stored = await a.call('/games/' + first.id, { method: 'PUT', body: { ...input, state: 'Jugando', platform: platforms[2].id } });
  assert.equal(stored.status, 200);
  assert.equal((await list(1)).total, 12);
  assert.deepEqual((await stats(a)).byPlatform.map(({ count }) => count), [2, 15]);
  assert.deepEqual((await stats(a)).recent, before.recent);
  assert.equal((await a.call('/games/' + first.id, { method: 'DELETE' })).status, 204);
  const after = await stats(a);
  assert.equal(after.total, 16);
  assert.deepEqual(after.byState, { 'Pendiente': 0, 'Jugando': 1, Terminado: 15 });
  assert.equal((await stats(b)).total, 1);
});
test('horas jugadas: se guardan, se suman en el dashboard y rechazan valores inválidos', async (t) => {
  const { a, input } = await setup(t);
  const created = await a.call('/games', { method: 'POST', body: { ...input, name: 'Hollow Knight', hours: '12.5' } });
  assert.equal(created.status, 201); assert.equal(created.data.game.hours, 12.5);
  await a.call('/games', { method: 'POST', body: { ...input, name: 'Celeste', hours: 7.5 } });
  assert.equal((await a.call('/dashboard')).data.totalHours, 20);
  const edited = await a.call('/games/' + created.data.game.id, { method: 'PUT', body: { ...input, name: 'Hollow Knight', hours: 30 } });
  assert.equal(edited.data.game.hours, 30);
  for (const hours of [-1, 'abc', 100001]) assert.equal((await a.call('/games', { method: 'POST', body: { ...input, hours } })).status, 400);
});
