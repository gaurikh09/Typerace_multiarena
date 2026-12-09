import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { config, validateConfig } from '../src/config.js';
import { User, Race, Keystroke, PersonalBest, Flag } from '../src/models.js';
import { seedPassages } from '../src/services/seedPassages.js';
import { reconstruct } from '../src/services/scoring.js';
validateConfig();
await mongoose.connect(config.mongo);
if (process.argv.includes('--if-empty') && (await User.exists({}))) {
  console.log('Using existing local data.');
  await mongoose.disconnect();
  process.exit(0);
}
const passwordHash = await bcrypt.hash(process.env.DEMO_PASSWORD || 'DemoRace@123', 12);
const names = ['neha', 'arjun', 'gauri', 'kabir', 'meera', 'ishaan', 'zoya', 'dev', 'admin'];
const users = [];
for (const name of names) {
  users.push(
    await User.findOneAndUpdate(
      { email: `${name}@demo.com` },
      {
        $setOnInsert: { username: name, passwordHash, role: name === 'admin' ? 'ADMIN' : 'RACER' },
      },
      { upsert: true, returnDocument: 'after' },
    ),
  );
}
const texts = await seedPassages();
if (!(await Race.exists({ roomId: 'DEMO' }))) {
  for (let i = 0; i < 160; i++) {
    const user = users[i % 8],
      text = texts[i % texts.length],
      wpm = 42 + ((i * 7) % 59),
      step = 12000 / wpm;
    const keys = [];
    let t = 350;
    for (const [j, k] of [...text.body].entries()) {
      if (j > 0 && (j + i) % (17 + (i % 13)) === 0) {
        keys.push({ k: k === 'x' ? 'z' : 'x', t: Math.round(t) });
        t += 80;
        keys.push({ k: 'Backspace', t: Math.round(t) });
        t += 90;
      }
      keys.push({ k, t: Math.round(t) });
      t += step + (j % 3) * 13;
    }
    const result = reconstruct(text.body, keys);
    const date = new Date(Date.now() - Math.floor(i / 16) * 86400000 - (i % 16) * 120000);
    const race = await Race.create({
      roomId: 'DEMO',
      textId: text._id,
      mode: text.mode,
      startAt: date,
      endedAt: new Date(date.getTime() + result.timeMs),
      practice: false,
      participants: [
        {
          userId: String(user._id),
          username: user.username,
          guest: false,
          place: 1,
          ...result,
          flagged: false,
          dnf: false,
          reasons: [],
        },
      ],
    });
    await Keystroke.create({
      raceId: race._id,
      userId: String(user._id),
      keys,
      checksum: createHash('sha256').update(JSON.stringify(keys)).digest('hex'),
    });
    const best = await PersonalBest.findOne({ userId: String(user._id), textId: text._id });
    if (!best || best.netWpm < result.netWpm)
      await PersonalBest.findOneAndUpdate(
        { userId: String(user._id), textId: text._id },
        { raceId: race._id, netWpm: result.netWpm },
        { upsert: true },
      );
  }
  for (let i = 0; i < 2; i++) {
    const user = users[i],
      text = texts[i];
    const keys = [...text.body].map((k, j) => ({ k, t: 50 + j * 30 }));
    const result = reconstruct(text.body, keys);
    const race = await Race.create({
      roomId: 'DEMO',
      textId: text._id,
      mode: text.mode,
      startAt: new Date(),
      endedAt: new Date(),
      participants: [
        {
          userId: String(user._id),
          username: user.username,
          guest: false,
          place: 1,
          ...result,
          flagged: true,
          dnf: false,
          reasons: ['SPEED_CEILING', 'LOW_VARIANCE', 'IMPOSSIBLE_FIRST_KEY'],
        },
      ],
    });
    await Keystroke.create({ raceId: race._id, userId: String(user._id), keys });
    await Flag.create({
      raceId: race._id,
      userId: String(user._id),
      username: user.username,
      reasons: ['SPEED_CEILING', 'LOW_VARIANCE'],
      score: 0.9,
    });
  }
}
console.log(
  `Seed ready: ${users.length} users, ${texts.length} texts, ${await Race.countDocuments()} races. Demo data is labelled in the README.`,
);
await mongoose.disconnect();
