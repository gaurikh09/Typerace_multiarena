import mongoose from 'mongoose';
const { Schema } = mongoose;
const options = { timestamps: true };
const userSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true },
    passwordHash: {
      type: String,
      required() {
        return !this.googleSub;
      },
      select: false,
    },
    googleSub: { type: String, unique: true, sparse: true },
    role: { type: String, enum: ['RACER', 'ADMIN'], default: 'RACER' },
    isBanned: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    settings: {
      theme: { type: String, default: 'carbon' },
      sound: { type: Boolean, default: false },
      fontSize: { type: Number, default: 24 },
    },
  },
  options,
);
export const User = mongoose.model('User', userSchema);
export const GuestRevocation = mongoose.model(
  'GuestRevocation',
  new Schema({
    _id: String,
    expiresAt: { type: Date, required: true, expires: 0 },
  }),
);
export const GoogleChallenge = mongoose.model(
  'GoogleChallenge',
  new Schema({
    _id: String,
    expiresAt: { type: Date, required: true, expires: 0 },
  }),
);
export const Text = mongoose.model(
  'Text',
  new Schema(
    {
      body: { type: String, required: true },
      mode: { type: String, enum: ['quotes', 'code', 'hinglish', 'numbers'], required: true },
      difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
      source: { type: String, default: 'TypeRace originals' },
      status: { type: String, enum: ['PENDING', 'ACTIVE', 'DISABLED'], default: 'PENDING' },
      submittedBy: Schema.Types.ObjectId,
      enduranceMinutes: Number,
    },
    options,
  ),
);
const participant = new Schema(
  {
    userId: String,
    username: String,
    guest: Boolean,
    place: Number,
    netWpm: Number,
    grossWpm: Number,
    acc: Number,
    timeMs: Number,
    dnf: Boolean,
    flagged: Boolean,
    reasons: [String],
    keyStats: Schema.Types.Mixed,
    wpmSeries: [{ t: Number, wpm: Number }],
  },
  { _id: false },
);
const raceSchema = new Schema(
  {
    roomId: String,
    textId: { type: Schema.Types.ObjectId, ref: 'Text' },
    mode: String,
    startAt: Date,
    endedAt: Date,
    practice: Boolean,
    durationMinutes: Number,
    participants: [participant],
  },
  options,
);
raceSchema.index({ 'participants.userId': 1, startAt: -1 });
raceSchema.index({ mode: 1, startAt: -1, 'participants.netWpm': -1 });
export const Race = mongoose.model('Race', raceSchema);
const strokeSchema = new Schema(
  {
    raceId: { type: Schema.Types.ObjectId, ref: 'Race' },
    userId: String,
    keys: [{ k: String, t: Number, _id: false }],
    checksum: String,
    expiresAt: Date,
  },
  options,
);
strokeSchema.index({ raceId: 1, userId: 1 }, { unique: true });
strokeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Keystroke = mongoose.model('Keystroke', strokeSchema);
const bestSchema = new Schema(
  { userId: String, textId: Schema.Types.ObjectId, netWpm: Number, raceId: Schema.Types.ObjectId },
  options,
);
bestSchema.index({ userId: 1, textId: 1 }, { unique: true });
export const PersonalBest = mongoose.model('PersonalBest', bestSchema);
export const Flag = mongoose.model(
  'Flag',
  new Schema(
    {
      raceId: Schema.Types.ObjectId,
      userId: String,
      username: String,
      reasons: [String],
      score: Number,
      status: { type: String, enum: ['OPEN', 'CONFIRMED', 'DISMISSED'], default: 'OPEN' },
      reviewedBy: String,
    },
    options,
  ),
);
export const PrivateRoom = mongoose.model(
  'Room',
  new Schema(
    {
      code: { type: String, unique: true },
      hostId: String,
      mode: String,
      maxPlayers: Number,
      durationMinutes: { type: Number, enum: [2, 5, 7] },
    },
    options,
  ),
);
