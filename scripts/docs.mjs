// Writes docs/RULES.md from the rules, so that the list is never out of date. Run "npm run build" first.
import { writeFileSync } from 'node:fs'
import { RULES } from '../dist/index.js'
const LEVEL = { error: 'Error', warning: 'Warning', note: 'Note' }
const rows = Object.entries(RULES).map(([id, { level, title, source }]) => `| \`${id}\` | ${LEVEL[level]} | ${title} | [${source.split('/').at(-1)}](${source}) |`)
writeFileSync(new URL('../docs/RULES.md', import.meta.url), `# Rules

All ${rows.length} checks, with the Meta page that each one comes from. An **error** breaks a published rule. A **warning** needs a person to look. A **note** changes nothing about the result.

This file is written by \`npm run docs\`. Back to the [README](../README.md).

| Rule | Level | What it checks | Source |
| --- | --- | --- | --- |
${rows.join('\n')}
`)
