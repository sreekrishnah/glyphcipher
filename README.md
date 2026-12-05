# Glyph Cipher

> A new carved-stone language every day. Read three examples, work out the grammar, decode the fourth row. Fastest, cleanest decode wins.

A daily language-decoding puzzle for Reddit, built on Devvit Web for the _Game of the Day 2026_ hackathon.

![Glyph Cipher in a Reddit post](https://raw.githubusercontent.com/sreekrishnah/glyphcipher/main/docs/screenshots/reddit-home.webp)

## Screenshots

![Home](https://raw.githubusercontent.com/sreekrishnah/glyphcipher/main/docs/screenshots/home-sm.jpg) ![Decoded result](https://raw.githubusercontent.com/sreekrishnah/glyphcipher/main/docs/screenshots/result-sm.jpg) ![Cipher Run](https://raw.githubusercontent.com/sreekrishnah/glyphcipher/main/docs/screenshots/run-sm.jpg)

![Language Atlas](https://raw.githubusercontent.com/sreekrishnah/glyphcipher/main/docs/screenshots/atlas-sm.jpg) ![Fastest times](https://raw.githubusercontent.com/sreekrishnah/glyphcipher/main/docs/screenshots/fastest-sm.jpg) ![My Summary with streak flair switch](https://raw.githubusercontent.com/sreekrishnah/glyphcipher/main/docs/screenshots/summary-sm.jpg)

_The first image is the real post on Reddit. The others are rendered from the same client against sample data, so names and times are illustrative._

Each day's post carries a new carved-stone language. Three examples show how it writes a sentence; you work out its grammar (word order, plural, negation) and decode a fourth row. Fastest, cleanest decode wins the day.

## How to play (60 seconds)

1. Open today's **GLYPH CIPHER** post and tap **Play Today's Puzzle**.
2. Study the three example rows: each pairs a row of glyph stones with its English meaning. Every stone is either a noun (cat, bird, fish, dog) or a verb (run, sleep, eat), plus the _not_ stone.
3. Work out the grammar: word order (subject-verb or verb-subject), how _many_ is written, where _not_ goes.
4. Fill in the fourth row's meaning (noun / many / verb / not) and press **Check**. Wrong answers cost +20s, hints +30s. Lower time is better.
5. Share a spoiler-free result card, post it to the thread, then keep going with **Cipher Run** (endless), write your own riddle in **Scribe**, or come back tomorrow for a new language.

**Why it is a daily game / Reddit-native:** a new language every day (24 hand-authored, then generated forever from the day's seed), a streak counter, a per-day fastest-times board, a live stickied leaderboard comment updated by the app, results shared as a comment from the player, community riddles with likes, and a community goal that unlocks the next language when enough players decode today's.

**Built during the hackathon:** this is a new project created for _Game of the Day 2026_; there is no earlier version.

## Features

- **Decode** – read the examples, toggle noun / many / verb / not, press Check. Score = seconds + 20s per wrong answer + 30s per hint (lower is better).
- **Fastest board** – per-language leaderboard with your rank and time.
- **My Summary** – your times, streak and riddle stats in one place.
- **Scribe & Riddles** – write a glyph sentence in today's language and let other players decode it (5 riddles per player per day).
- **Atlas** – 24 hand-authored languages. A language opens on its calendar day, or earlier when the community decodes the previous one enough times (10 solves; 3 in `*_dev` subreddits).
- **Share** – a spoiler-free result card; "Post to thread" comments it on the daily post as the player (needs the `SUBMIT_COMMENT` as-user permission; falls back to copying the text).
- **Riddle likes** – heart a community riddle; likes add to the author's Scribe score (capped), and the top-liked riddle is featured on the live board.
- **Players' Pick** – the most-liked community riddle is featured on Home and the live board; with none yet, Home invites you to write one.
- **Cipher Run** – an endless ladder after Decode: rounds alternate _Write it_ (English to glyphs) and _Spot the broken sentence_, each in a different language with its rules on screen. Level up every 5 correct rounds (titles Novice → Oracle, then Oracle 2, 3, …); the round clock tightens each level and from level 3 rounds get harder (every rule at once; the intruder is a valid sentence of another language). A miss only resets the combo. The server issues each round, starts its clock, keeps the answer key and judges the answer and the time (the client never reports "correct"); progress is saved per player; there is no finish line. There is deliberately no public Run leaderboard, because the grammars ship in the client bundle and a determined player could compute answers locally.
- **Endless dailies** – languages 1–24 are hand-authored; from day 25 each daily is generated from its seed (3 examples that identify the grammar uniquely among all 24, plus a target that needs every rule), so no day repeats. Difficulty loops weekly, easy to hard and back. Tested over 1,000+ days in `src/shared/puzzle.test.ts`.
- **Moving goals** – once every language is open the community goal becomes today's decodes with milestones 10, 25, 50, 100, 250, 500, 1000 and every 1000 after; My Summary shows a rolling window of the latest 24 puzzles plus all-time totals.
- **Celebrations** – confetti and a "Decoded!" banner on a fresh solve; "Correct!" bursts in riddles and Cipher Run, with a bigger one on level-ups.
- **Live board** – a stickied app comment on the daily post, refreshed every 15 minutes: players decoded, top 5 times, community-unlock progress, Riddle of the day.
- **Snoovatars and streak flair** – the fastest-times board shows each player's Snoovatar. In My Summary, an opt-in switch sets a 'N-day streak' user flair in the subreddit (needs the app to have flair rights; play never depends on it). The daily post is tagged with a mod-only 'Daily Cipher' post flair.
- **Streak** – consecutive UTC days with at least one solve.

## Stack

React 19, Tailwind 4, Vite · Hono + Redis on Devvit Web · shared grammar engine in `src/shared/glyphs.ts` (brute-force parser/formatter; unit tests prove each language's examples identify a unique grammar).

## Develop

```
npm install
npm run dev          # devvit playtest
npm run test:types && npm run lint && npm run test:unit && npm run build
```

The routes `/internal/menu/reset-progress` and `/internal/menu/unlock-next` are testing helpers (`*_dev` subreddits only). They are not listed in `devvit.json` so the submitted app shows no testing menus; to use them locally, add two `menu.items` entries (location `subreddit`, `forUserType` `moderator`) pointing at those endpoints.

## Known limits

- Answer space is small (48 meanings); fairness comes from the time/wrong/hint penalties, not secrecy.
- **Live Reddit behaviour is checked by reading, not by running.** `src/server/routes/api.test.ts` drives the real Hono routes and core modules against an in-memory fake of Redis and Reddit (gating, scoring, streaks, likes, share comment, flair, the live board, daily-post races, server-judged Cipher Run). Beyond that, `devvit.json` was validated against the official schema, every Redis and Reddit call was checked against the installed Devvit 0.15.4 types and the Devvit docs, and once-only locks use `hSetNX` + `expire` because the result of `set nx` on an existing key is not documented. Not proven without a playtest: scheduler firing, the stickied board comment (needs mod rights), flair rights, snoovatar loading in the webview, and the as-user comment, which unapproved playtest apps post from the app account (see `PLAYTEST.md`).
- Daily answers are checked on the server, but the grammar engine ships to the browser, so a bot could solve dailies and Runs locally; times are an honour system, which is why Run has no public board.
