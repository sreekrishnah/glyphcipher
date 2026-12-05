# Glyph Cipher

A daily language-decoding puzzle for Reddit, built on Devvit Web for the *Game of the Day 2026* hackathon.

Each day's post carries a new carved-stone language. Three examples show how it writes a sentence; you work out its grammar (word order, plural, negation) and decode a fourth row. Fastest, cleanest decode wins the day.

## How it plays

- **Decode** – read the examples, toggle noun / many / verb / not, press Check. Score = seconds + 20s per wrong answer + 30s per hint (lower is better).
- **Fastest board** – per-language leaderboard with your rank and time.
- **My Summary** – your times, streak and riddle stats in one place.
- **Scribe & Riddles** – write a glyph sentence in today's language and let other players decode it (5 riddles per player per day).
- **Atlas** – 14 hand-authored languages. A language opens on its calendar day, or earlier when the community decodes the previous one enough times (10 solves; 3 in `*_dev` subreddits).
- **Share** – a spoiler-free result card image.
- **Streak** – consecutive UTC days with at least one solve.

## Stack

React 19, Tailwind 4, Vite · Hono + Redis on Devvit Web · shared grammar engine in `src/shared/glyphs.ts` (brute-force parser/formatter; unit tests prove each language's examples identify a unique grammar).

## Develop

```
npm install
npm run dev          # devvit playtest
npm run test:types && npm run lint && npm run test:unit && npm run build
```

In a `*_dev` subreddit the mod menu has two testing helpers: reset my progress, unlock next language.

## Known limits

- Answer space is small (48 meanings); fairness comes from the time/wrong/hint penalties, not secrecy.
- Server routes are exercised in playtest only; the unit tests cover the shared grammar engine.
- After the 14th language the daily cycles; progress is keyed per language.
