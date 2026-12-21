# Dheeban (ذيبان)

Multiplayer Arabic word game: answer the category before the wolf howls. Live on Render, deployed from `main`.
The owner writes in Gulf Arabic: reply in Arabic, short and plain.

## Layout
All code is in `dheeban - Copy/` (quote the path: it has a space).
- `src/engine.js`: game rules and state (pure, no I/O). Turns, hearts, timing, rarity meter, kick, away/rekey.
- `src/net.js`: runs the game in the **host's browser**; syncs state to guests, host migration, rejoin by seat tag.
- `server/index.js`: Socket.io presence relay plus static serving, `/r/CODE` invite previews, `/stats?key=`, compression and caching. The server enforces room ownership. It does not run game logic.
- `src/socket-room.js`: browser adapter for the relay. `src/boot-standalone.js` and `src/entry-standalone.js` are the website entry.
- `src/ui.js` (all screens and strings), `src/style.css`, `src/index.template.html`.
- `src/normalize.js`: answer matching (exact → typo (OSA distance) → shortened name → cross-script phonetic). `src/english.js` holds English answers.
- `src/content*.js`: question bank. `src/daily.js`: daily challenge (Riyadh day). `src/blocklist.js`: nickname filter.

## Commands (run inside `dheeban - Copy/`)
- `npm test`: node test runner, about 34 tests. Run after any change to engine, net, normalize or server.
- `npm run build`: esbuild produces `public/index.html` (committed, served by Render) and `dist/page.html`. **Rebuild and commit `public/index.html` after any `src/` change.**
- `npm start`: local server on `PORT` (default 3000).

## Env vars (Render)
`STATS_KEY` (enables `/stats`), `CF_ANALYTICS_TOKEN`, `GA_ID`.

## Git rules
- Work on the branch the session names; push with `git push -u origin <branch>`.
- Merge into `main` **only when the owner asks**. Do it as a fast-forward: `git merge-base --is-ancestor origin/main HEAD`, then `git push origin HEAD:main`.
- No PRs unless asked.

## Working style
- The owner plans to restyle the UI. Do not redesign layout or visuals unless asked; mechanics and logic are fair game.
- Keep changes small and targeted. Read only the files the task needs.
- Use multi-agent reviews (council) rarely: they are expensive.
