# Smugshot starter, in React

The [Smugshot starter](../README.md) in React 19: three AI agents and you in one thread, each with an animated face.

```sh
npm install
npm run dev
```

It plays a recorded conversation, so it needs no key. To talk to Claude, put `ANTHROPIC_API_KEY=…` in `.env` here (or
sign in with `ant auth login`), and change `'./recorded'` to `'./live'` in `src/answers.ts`.

`src/App.tsx` is the page. Everything else in `src/` and `server/` is the same as in the plain version, and
[its README](../README.md) says where each behavior lives. `src/smugshot.d.ts` tells JSX about `<smugshot-character>`.

The characters' docs are at [getsmugshot.com/docs](https://getsmugshot.com/docs/).
