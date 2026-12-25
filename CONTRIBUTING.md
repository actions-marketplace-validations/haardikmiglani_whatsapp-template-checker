# Contributing

You need Node.js 24 or newer for development. The published code runs on Node.js 18. Keep runtime dependencies at zero.

```sh
npm ci
npm run typecheck
npm run build
npm test
```

`dist` is committed, so that people can install from GitHub without a build. Include it in your change.

Never put a real phone number, name, key, order or customer document in a test, an example or an issue.

## Change a rule

1. Read Meta's page for it and link that page in `src/rules.ts`. A rule without a source is not added.
2. Return what is wrong and how to fix it, in one plain sentence each.
3. Test a template that breaks the rule and a close one that does not.
4. Run `npm run docs` to update `docs/RULES.md`.

Use error only when Meta says that it rejects or refuses something. Use warning for a judgement, such as wording.
