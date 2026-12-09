import { Text } from '../models.js';

const originals = {
  quotes: [
    'The city wakes slowly. A shutter opens, a kettle starts to sing, and somewhere a bicycle rolls into the first quiet street of the morning.',
    'Progress rarely arrives with a drum roll. It is usually a small decision, made again tomorrow, until the difficult thing begins to feel familiar.',
    'Take the longer road home sometimes. Notice the trees leaning over the pavement and the little bookshop that keeps its light on after sunset.',
    'A good idea needs room to breathe. Close the extra tabs, put your phone away, and give one interesting question your undivided attention.',
    'The rain had stopped by the time we reached the station. Every surface held a little light, and the platform smelled of coffee and wet stone.',
    'Learning a new skill is a conversation with your past self. Some days you explain patiently; other days you simply show up and try once more.',
    'Leave a little space in the day for something unplanned. A conversation, a sketch, or a walk can change the shape of an otherwise ordinary afternoon.',
    'There is no perfect pace for everyone. Find a rhythm you can return to, keep your shoulders loose, and let your attention settle on the next step.',
    'The best teams make difficult things feel possible. They ask clear questions, share what they know, and leave enough room for someone else to surprise them.',
    'We built a small table from the wood left in the shed. It was not perfectly straight, but it held our books and our cups and all our Sunday plans.',
    'Write the first sentence before worrying about the last. A blank page becomes less mysterious when there is something on it that you can improve.',
    'The garden grew a little wild while we were away. Between the tall grass and the crooked fence, a bright yellow flower had found its own place.',
    'On a clear evening the river becomes a second sky. The buildings soften at their edges, and even the busiest bridge seems to pause for a moment.',
    'Keep a notebook for the questions you cannot answer yet. One day a passing thought might connect two pages that once seemed to have nothing in common.',
    'The old radio still worked if you turned the dial slowly. We listened to the weather, then stayed for a song neither of us had heard in years.',
    'Small improvements are easy to overlook. Measure the distance from where you began, then take another careful step toward the place you want to reach.',
  ],
  code: Array.from(
    { length: 16 },
    (_, i) =>
      `const ${['scores', 'races', 'players', 'results'][i % 4]} = Array.from({ length: ${i + 3} }, (_, index) => index + 1); const total = ${['scores', 'races', 'players', 'results'][i % 4]}.reduce((sum, value) => sum + value, 0); console.log({ total, ready: true });`,
  ),
  hinglish: Array.from(
    { length: 16 },
    (_, i) =>
      [
        'Aaj ka plan simple hai: thoda sa practice karo, phir chai ke saath break lo. Har roz ki chhoti mehnat se confidence badhta hai aur typing ka rhythm bhi sahi hota hai.',
        'Doston ke saath race ka maza hi alag hai. Koi tez type karta hai, koi accuracy par dhyan deta hai, lekin sab milkar ek dusre se kuch naya seekhte hain.',
        'Subah ki thandi hawa aur ek garam cup chai. Laptop kholo, shoulders relax karo, aur bina jaldi kiye apne agle personal best ki taraf badhte raho.',
        'Kal se behtar hona hi asli competition hai. Galti ho toh backspace dabao, ek gehri saans lo, aur agla word araam se type karo. Speed apne aap aa jayegi.',
      ][i % 4] + ` Round ${i + 1}: taiyaar ho?`,
  ),
  numbers: Array.from(
    { length: 16 },
    (_, i) =>
      `Order #${2048 + i}: 12 notebooks, 8 pens & 4 folders. Subtotal: $48.50; tax (5%): $2.43; total: $50.93. Confirm by 09:30 on 12/09. Reference: [TR-${100 + i}]. Status: ready!`,
  ),
};
export async function seedPassages() {
  await Text.init();
  const texts = [];
  for (const [mode, bodies] of Object.entries(originals))
    for (const [i, body] of bodies.entries())
      texts.push(
        await Text.findOneAndUpdate(
          { body, mode },
          {
            $setOnInsert: {
              body,
              mode,
              difficulty: i % 3 === 0 ? 'easy' : i % 3 === 1 ? 'medium' : 'hard',
              status: 'ACTIVE',
            },
          },
          { upsert: true, returnDocument: 'after' },
        ),
      );
  return texts;
}
