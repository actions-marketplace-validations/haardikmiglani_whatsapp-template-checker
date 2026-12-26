#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { checkFiles, readTemplates, RULES, suggest, toDraft } from "./index.js";
const HELP = `whatsapp-template-checker: find WhatsApp template problems before Meta does

  whatsapp-template-checker FILE...        check JSON files or folders of them
  whatsapp-template-checker -              read JSON from standard input

  --json                 print the reports as JSON
  --github               print GitHub Actions annotations
  --fail-on warning      also exit with 1 for warnings (default: error)
  --rules                list every check with its source
  --help                 show this text

Exit codes: 0 nothing to fix, 1 problems found, 2 the input could not be read.
It works offline and never needs an access token.
`;
function filesIn(path) {
    if (!statSync(path).isDirectory())
        return [path];
    return readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
        .filter(entry => !entry.name.startsWith('.') && entry.name !== 'node_modules')
        .flatMap(entry => entry.isDirectory() ? filesIn(join(path, entry.name)) : entry.name.endsWith('.json') ? [join(path, entry.name)] : []);
}
/** Templates are untrusted text. Line breaks and escape codes could fake output or add workflow commands. */
const clean = (text) => text.replace(/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, ' ');
const VERDICT = { fix: 'Fix before you submit', check: 'Check the wording', ready: 'No problems found' };
function print(file, reports, templates) {
    for (const [i, report] of reports.entries()) {
        console.log(`\n${clean(report.name)} (${clean(report.language) || 'no language'}) in ${clean(file)}\n  ${VERDICT[report.verdict]}`);
        if (report.category.chosen === 'UTILITY' && report.category.marketing !== null)
            console.log(`  Chance that Meta files it as marketing: about ${report.category.marketing}%`);
        for (const problem of report.problems)
            console.log(`  ${{ error: '✗', warning: '!', note: 'i' }[problem.level]} ${clean(`${problem.where}: ${problem.message}`)}\n    ${clean(problem.fix)}  [${problem.id}]`);
        const draft = report.verdict === 'ready' ? null : toDraft(templates[i]);
        const better = draft && suggest(draft);
        if (better)
            console.log(`  → Try this body: ${clean(better.template.body ?? '')}\n${better.changes.map(change => `    ${clean(change)}`).join('\n')}`);
    }
}
/** Workflow commands need these characters escaped, or a template could add commands of its own. */
const escape = (text) => text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
const property = (text) => escape(text).replaceAll(':', '%3A').replaceAll(',', '%2C');
function main(args) {
    const options = { json: false, github: false, failOn: 'error' };
    const paths = [];
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === '--help' || arg === '-h') {
            console.log(HELP);
            return 0;
        }
        if (arg === '--rules') {
            for (const [id, rule] of Object.entries(RULES))
                console.log(`${id.padEnd(22)} ${rule.level.padEnd(8)} ${rule.title}\n${' '.repeat(32)}${rule.source}`);
            return 0;
        }
        if (arg === '--json')
            options.json = true;
        else if (arg === '--github')
            options.github = true;
        else if (arg === '--fail-on') {
            options.failOn = args[++i] ?? '';
            if (!['error', 'warning'].includes(options.failOn)) {
                console.error('Use --fail-on error or --fail-on warning.');
                return 2;
            }
        }
        else if (arg.startsWith('-') && arg !== '-') {
            console.error(`Unknown option ${arg}. Try --help.`);
            return 2;
        }
        else
            paths.push(arg);
    }
    if (!paths.length) {
        console.error(HELP);
        return 2;
    }
    const read = [];
    try {
        const files = paths.flatMap(path => path === '-' ? ['-'] : filesIn(path));
        if (!files.length) {
            console.error('No JSON files found.');
            return 2;
        }
        for (const file of files) {
            try {
                read.push({ file: file === '-' ? 'standard input' : file, input: readTemplates(readFileSync(file === '-' ? 0 : file, 'utf8')) });
            }
            catch (error) {
                console.error(`${file}: ${error.message}`);
                return 2;
            }
        }
    }
    catch (error) {
        console.error(error.message);
        return 2;
    }
    // One set, so a text that two files share is found too.
    const all = checkFiles(read);
    const reports = all.flatMap(entry => entry.reports);
    if (options.json)
        console.log(JSON.stringify(all, null, 2));
    else {
        for (const [i, { file, reports }] of all.entries())
            print(file, reports, read[i].input);
        if (options.github)
            for (const { file, reports } of all)
                for (const report of reports)
                    for (const problem of report.problems) {
                        console.log(`::${problem.level === 'note' ? 'notice' : problem.level} file=${property(file)},title=${property(`${report.name}: ${RULES[problem.id].title}`)}::${escape(`${problem.where}: ${problem.message} ${problem.fix}`)}`);
                    }
        const count = (verdict) => reports.filter(report => report.verdict === verdict).length;
        console.log(`\n${reports.length} ${reports.length === 1 ? 'template' : 'templates'}: ${count('ready')} ready, ${count('check')} to check, ${count('fix')} to fix`);
    }
    return reports.some(report => report.verdict === 'fix' || (options.failOn === 'warning' && report.verdict === 'check')) ? 1 : 0;
}
process.exitCode = main(process.argv.slice(2));
