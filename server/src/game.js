import mongoose from 'mongoose';
import { namePattern, pageResult, PAGE_SIZE, RECENT_LIMIT, summarize } from './exploration.js';

export const STATES = ['Pendiente', 'Jugando', 'Terminado'];
const image = new mongoose.Schema({ publicId: String, url: String }, { _id: false });
const job = new mongoose.Schema({ publicId: String, createdAt: { type: Date, default: Date.now }, settled: { type: Boolean, default: false } }, { _id: false });
const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  platform: { type: mongoose.Schema.Types.ObjectId, ref: 'Platform', required: true },
  genre: { type: mongoose.Schema.Types.ObjectId, ref: 'Genre', required: true },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
  tags: { type: [String], default: [] },
  hours: { type: Number, min: 0, max: 100000, default: 0 },
  cover: { type: image, default: null },
  gallery: { type: [image], default: [] },
  mediaJobs: { type: [job], default: [] },
  mediaLock: { token: String, until: Date },
  deleted: { type: Boolean, default: false },
  state: { type: String, enum: STATES, required: true, default: 'Pendiente' },
}, { timestamps: true });
schema.index({ owner: 1, createdAt: -1, _id: -1 });
export const Game = mongoose.model('Game', schema);
const populate = (query) => query.populate('platform', 'name').populate('genre', 'name').lean();
export function publicGame(doc) {
  const option = (value) => value ? { id: String(value._id), name: value.name } : null;
  return { id: String(doc._id), name: doc.name, platform: option(doc.platform), genre: option(doc.genre),
    cover: doc.cover || null, gallery: doc.gallery || [], tags: doc.tags || [], hours: doc.hours || 0,
    description: doc.description, notes: doc.notes, state: doc.state, createdAt: doc.createdAt, updatedAt: doc.updatedAt };
}
export const game = {
  async list(owner, { page, q, platform, genre, state }) {
    const filter = { owner, deleted: { $ne: true } };
    if (q) filter.name = { $regex: namePattern(q), $options: 'i' };
    if (platform) filter.platform = platform;
    if (genre) filter.genre = genre;
    if (state) filter.state = state;
    const [docs, total] = await Promise.all([
      populate(Game.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE)),
      Game.countDocuments(filter),
    ]);
    return pageResult(docs.map(publicGame), total, page);
  },
  async stats(owner) {
    const [result] = await Game.aggregate([
      { $match: { owner: new mongoose.Types.ObjectId(owner), deleted: { $ne: true } } },
      { $sort: { createdAt: -1, _id: -1 } },
      { $facet: {
        states: [{ $group: { _id: '$state', count: { $sum: 1 } } }],
        platforms: [
          { $group: { _id: '$platform', count: { $sum: 1 } } },
          { $lookup: { from: 'platforms', localField: '_id', foreignField: '_id', as: 'platform' } },
          { $project: { _id: 0, name: { $ifNull: [{ $first: '$platform.name' }, 'Plataforma no disponible'] }, count: 1 } },
          { $group: { _id: '$name', count: { $sum: '$count' } } },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, name: '$_id', count: 1 } },
        ],
        hours: [{ $group: { _id: null, total: { $sum: '$hours' } } }],
        recent: [{ $limit: RECENT_LIMIT }, { $project: { name: 1, state: 1, createdAt: 1 } }],
      } },
    ]);
    return summarize(result.states, result.platforms, result.recent, result.hours[0]?.total ?? 0);
  },
  async get(owner, id) {
    const doc = await populate(Game.findOne({ _id: id, owner, deleted: { $ne: true } }));
    return doc ? publicGame(doc) : null;
  },
  async create(owner, input) {
    const doc = await Game.create({ ...input, owner });
    return this.get(owner, doc._id);
  },
  async update(owner, id, input) {
    const doc = await populate(Game.findOneAndUpdate({ _id: id, owner, deleted: { $ne: true } }, { $set: input }, { returnDocument: 'after', runValidators: true }));
    return doc ? publicGame(doc) : null;
  },
  async remove(owner, id) { return Boolean(await Game.findOneAndDelete({ _id: id, owner, deleted: { $ne: true } })); },
};
