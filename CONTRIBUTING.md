# Contributing

Thank you for coming. You do not have to know the whole engine to help: a game that breaks in your browser, a sentence of the guide that cannot be understood or a puzzle that cannot be written are as
useful as code.

## Before you start

- **A question or an idea**: open an issue. For something that changes the public API, always open one first.
- **A bug**: tell what you did, what you expected and what happened, with the browser and the device. If it is about content, the smallest scene that shows it.
- **Something small** (a typo, a test, a fix of a few lines): send it straight away.

## Run it

You need Node 22 or newer, and Git.

```bash
git clone https://github.com/DanielMartinezSebastian/pointclick-engine
cd pointclick-engine
npm ci
npm run dev
```

`http://localhost:3000/demos` has the games and `/docs` the guide. After touching a package, `npm run build:packages`: the app uses what they build.

## Where things go

[AGENTS.md](AGENTS.md) has the map of the repository, where each kind of change goes and the rules that are easy to break. It is short, and it is for people too. The one that matters most: **the core
never imports React, Three.js or the browser**.

## What to check

| You have changed | Run |
|---|---|
| Anything | `npm run typecheck && npm run lint && npm test` |
| How the player walks, clicks or is seen | also `node e2e/smoke-minimal.mjs` and `node e2e/smoke-adventure.mjs`, with the server running |
| Light, layers or weather | also `node e2e/smoke-lighting.mjs`, `smoke-planes.mjs` and `smoke-exterior.mjs` |
| A game | the `smoke-*` that has its name |
| The API or a guide | `npm test`: the examples of the guide are compiled, and the public names are listed in a test |

If it can be seen, look at it: on a wide window, on a phone held upright and on one lying down. A test does not see that a door is floating.

## Your pull request

1. One thing per pull request, from a branch of your own.
2. Commits in English, in the form `fix(renderer): what is different now`.
3. A test that fails without your change, if it can be written.
4. A line in the `CHANGELOG.md` of the package, if whoever uses it will notice.
5. If you bring art, sound or a model, say where it comes from and its licence, and add it to [`LICENSES-art.md`](apps/web-demo/public/assets/LICENSES-art.md). What has no known licence cannot come in.

Work done with an AI assistant is welcome, on the same terms: you have read it, you have run it, and you can explain it.

What you send is published under the [MIT licence](LICENSE) of the project, or under CC0 if it is art. By taking part you agree to our [code of conduct](CODE_OF_CONDUCT.md).
