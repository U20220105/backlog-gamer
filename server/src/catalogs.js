import mongoose from 'mongoose';

export const PLATFORM_NAMES = ['PC', 'PlayStation 5', 'PlayStation 4', 'Xbox Series X/S', 'Xbox One', 'Nintendo Switch', 'Móvil', 'Otra'];
export const GENRE_NAMES = ['Acción', 'Aventura', 'RPG', 'Estrategia', 'Shooter', 'Deportes', 'Carreras', 'Puzzle', 'Simulación', 'Terror', 'Plataformas', 'Indie', 'Otro'];
const catalogSchema = () => new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  order: { type: Number, required: true },
}, { versionKey: false });
export const Platform = mongoose.model('Platform', catalogSchema());
export const Genre = mongoose.model('Genre', catalogSchema());
export async function seedCatalogs() {
  await Promise.all([Platform.init(), Genre.init()]);
  for (const [Model, names] of [[Platform, PLATFORM_NAMES], [Genre, GENRE_NAMES]]) {
    await Model.bulkWrite(names.map((name, order) => ({ updateOne: {
      filter: { name }, update: { $set: { order }, $setOnInsert: { name } }, upsert: true,
    } })));
  }
}
const option = (doc) => ({ id: String(doc._id), name: doc.name });
export const catalogs = {
  async list() {
    const [platforms, genres] = await Promise.all([
      Platform.find().sort({ order: 1, _id: 1 }).lean(),
      Genre.find().sort({ order: 1, _id: 1 }).lean(),
    ]);
    return { platforms: platforms.map(option), genres: genres.map(option) };
  },
  async valid(platform, genre) {
    const found = await Promise.all([Platform.exists({ _id: platform }), Genre.exists({ _id: genre })]);
    return found.every(Boolean);
  },
};
