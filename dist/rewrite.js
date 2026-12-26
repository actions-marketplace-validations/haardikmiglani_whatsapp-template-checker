/** Repairs a template: it corrects the format, leaves out what makes it marketing, and names what the message is about. */
import { promotions, readMessage, readsEnglish, sendsCode, things } from "./category.js";
import { checkTemplate, toTemplate, UNSURE, variablesIn } from "./index.js";
const VARIABLE = /\{\{\s*([^{}]*?)\s*\}\}/g;
const PIECES = /(?<=[.!?…])(\s+)|(\n+)|(\s+[-–—|•]\s+)|(?<=\S)(:\s+)(?=\S)/u;
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
/** Values that differ for every customer. Longer kinds come first, so that "₹10.5 Cr" is one value. */
const VALUE = new RegExp([
    String.raw `(?:₹|\$|€|£|\b(?:rs\.?|inr|usd|aed|eur|gbp)\s?)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:cr(?:ores?)?|l(?:akhs?|acs?)?|k|m|mn|million|bn|billion)\b)?`,
    String.raw `\b\d{1,2}(?:st|nd|rd|th)?\s+${MONTH}\b(?:,?\s+\d{4})?`, String.raw `\b${MONTH}\s+\d{1,2}(?:st|nd|rd|th)?\b(?:,?\s+\d{4})?`,
    String.raw `\b\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b`, String.raw `\b\d{1,2}(?::\d{2})?\s?(?:am|pm)\b`, String.raw `\b\d{1,2}:\d{2}\b`,
    String.raw `#?\b(?=[a-z-]*\d)(?=[\d-]*[a-z])[a-z\d]+(?:-[a-z\d]+)*\b`, String.raw `#?\b\d[\d,]*(?:\.\d+)?%?`,
].join('|'), 'giu');
/** A name right after the greeting. */
const NAME = /^(\s*(?:hi|hello|hey|dear)\s+)(?!there\b|team\b|customer\b|sir\b|madam\b|all\b|everyone\b)(\p{Lu}[\p{L}'’-]+)(?=\s*[,!.:])/iu;
/** Turns the details of a finished message into variables, with the details as their examples. */
export function valuesToVariables(text) {
    const examples = {};
    // Web addresses keep their numbers. A repeated value stays one variable.
    const place = (value) => {
        const known = Object.keys(examples).find(key => examples[key] === value);
        if (known)
            return `{{${known}}}`;
        const key = String(Object.keys(examples).length + 1);
        examples[key] = value;
        return `{{${key}}}`;
    };
    const named = text.replace(NAME, (_, greeting, name) => greeting + place(name));
    const next = named.split(/(https?:\/\/\S+|\{\{[^{}]*\}\})/).map((part, i) => (i % 2 ? part : part.replace(VALUE, value => place(value)))).join('');
    return { text: next, examples };
}
const capital = (text) => text.replace(/^(\s*[*_~]*)(\p{Ll})/u, (_, before, letter) => before + letter.toUpperCase());
const wordsIn = (text) => text.replace(VARIABLE, ' ').match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
const GREETING = /^\s*(?:hi|hello|hey|dear|namaste|good (?:morning|evening|afternoon))\b[^,!.\n]*[,!.]?\s*$/i;
/** Words that press or excite and say nothing. They can stand before the fact in the same sentence. */
const HYPE = /^\s*(?:time[- ]sensitive|urgent|important|attention|alert|great news|good news|big news|exciting news|congratulations|congrats|hurry|act now|heads[- ]up|just a quick (?:note|update)|quick update)\b(?:\s+for\s+\{\{[^{}]*\}\})?\s*[!:,.–—-]*\s*/i;
/** Leaves out one part at a time, the most promotional one first, until the rest reads like utility. */
function withoutMarketing(body) {
    const raw = body.split(PIECES).filter(part => part !== undefined);
    let list = raw.reduce((all, part, i) => { if (i % 2)
        all[all.length - 1].gap = part;
    else
        all.push({ text: part, gap: '' }); return all; }, []);
    const removed = [];
    const join = () => list.map((part, i) => part.text + (i < list.length - 1 ? part.gap : '')).join('');
    list = list.flatMap(part => {
        const calm = part.text.replace(HYPE, '');
        if (calm === part.text)
            return [part];
        removed.push(part.text.slice(0, part.text.length - calm.length).trim() || part.text.trim());
        // "Great news {{1}}!" keeps its greeting.
        if (/^\{\{[^{}]*\}\}[!,.]*$/.test(calm.trim()))
            return [{ text: `Hi ${calm.trim().replace(/[!,.]+$/, '')},`, gap: ' ' }];
        return calm.trim() ? [{ ...part, text: capital(calm) }] : [];
    });
    // Real messages have a few sentences. The work grows with the square of this number.
    if (list.length > 24)
        return null;
    while (list.length > 1 && (readMessage(join()).chance >= UNSURE || list.some(part => promotions(part.text).length))) {
        const scores = list.map((part, i) => {
            if (GREETING.test(part.text))
                return Infinity;
            const rest = list.filter((_, at) => at !== i).map(other => other.text).join('\n');
            return readMessage(rest).chance - (promotions(part.text).length ? 100 : 0) + (things(part.text).length ? 40 : 0);
        });
        const worst = scores.indexOf(Math.min(...scores));
        if (!Number.isFinite(scores[worst]))
            break;
        removed.push(list[worst].text.trim());
        // The part before the removed one ends the sentence now.
        if (worst > 0 && worst === list.length - 1)
            list[worst - 1].gap = '';
        else if (worst > 0)
            list[worst - 1].gap = list[worst].gap || list[worst - 1].gap;
        list.splice(worst, 1);
    }
    const text = capital(join().trim()).replace(/^(Hi \{\{[^{}]*\}\}, )(\p{Lu})(?=\p{Ll}+\b)/u, (_, hi, letter) => hi + letter.toLowerCase());
    if (!things(text).length || wordsIn(text) < 4 || readMessage(text).chance >= 40)
        return null;
    return { text: /[.!?…]$/.test(text) ? text : `${text}.`, removed };
}
const quote = (text) => `“${text.length > 60 ? `${text.slice(0, 57).trim()}…` : text.replace(/\.$/, '')}”`;
const SAMPLE = [
    [/(?:hi|hello|hey|dear)[\s,]*$/i, 'Asha'], [/(?:order|booking|ticket|request|invoice|ref(?:erence)?|id|number|no\.?|#)\s*:?\s*#?\s*$/i, 'TEST-1042'],
    [/(?:rs\.?|₹|inr|amount|total|balance|payment|refund|value)(?:\s+(?:of|is))?\s*:?\s*$/i, '₹1,000'], [/(?:on|by|before|until|date|due)\s*:?\s*$/i, '12 June'], [/(?:at|time)\s*:?\s*$/i, '10:30 am'], [/https?:\/\/\S*$/i, 'TEST-1042'],
];
/** Starting points for a message that does not say what it is about. */
export const TOPICS = [
    { id: 'order', label: 'An order', draft: { name: 'order_update', body: 'Hi {{1}}, your order {{2}} is now {{3}}. Reply here if you have a question about this order.', examples: { 1: 'Asha', 2: 'TEST-1042', 3: 'out for delivery' } } },
    { id: 'payment', label: 'A payment', draft: { name: 'payment_update', body: 'Hi {{1}}, we received your payment of {{2}} for invoice {{3}} on {{4}}. Thank you.', examples: { 1: 'Asha', 2: '₹1,000', 3: 'TEST-1042', 4: '12 June' } } },
    { id: 'account', label: 'An account or portfolio', draft: { name: 'account_update', body: 'Your portfolio value is {{1}} today. It has changed by {{2}} since yesterday. This is the daily update for your account.', examples: { 1: '₹10,000', 2: '₹200' } } },
    { id: 'booking', label: 'A booking', draft: { name: 'booking_reminder', body: 'Hi {{1}}, this is a reminder of your appointment on {{2}} at {{3}}. Reply here to change the time.', examples: { 1: 'Asha', 2: '12 June', 3: '10:30 am' } } },
    { id: 'request', label: 'A request or ticket', draft: { name: 'request_update', body: 'Hi {{1}}, there is an update on your request {{2}}. The status is now {{3}}. Reply here if you have a question about this request.', examples: { 1: 'Asha', 2: 'TEST-1042', 3: 'in progress' } } },
];
/**
 * Returns a repaired version, or null when there is nothing to change or nothing useful to offer.
 * The meaning of the message is never invented: parts are removed, moved out of variables or corrected.
 */
export function suggest(input) {
    const before = checkTemplate(toTemplate(input));
    const changes = [];
    const draft = { ...input, examples: { ...input.examples } };
    const original = (input.body ?? '').trim();
    if (!original)
        return null;
    let body = original;
    const utility = String(input.category ?? '').toUpperCase() === 'UTILITY' && !sendsCode(body) && readsEnglish(input.language, body);
    // An example that is a whole sentence holds the message itself. Meta's reviewer needs it in the fixed words.
    if (utility)
        for (const name of variablesIn(body)) {
            const value = draft.examples?.[name]?.trim() ?? '';
            if (wordsIn(value) < 4)
                continue;
            body = body.replace(VARIABLE, (whole, found) => (found === name ? value : whole));
            delete draft.examples[name];
            changes.push(`Moved ${quote(value)} out of {{${name}}}, so that the fixed words say what the message is about.`);
        }
    const literal = !variablesIn(body).length;
    const toVariables = () => {
        if (!literal)
            return;
        const found = valuesToVariables(body);
        const count = Object.keys(found.examples).length;
        if (count) {
            body = found.text;
            draft.examples = found.examples;
            changes.push(`Turned ${count === 1 ? 'the detail' : `${count} details`} that ${count === 1 ? 'changes' : 'change'} for each customer into ${count === 1 ? 'a variable' : 'variables'}.`);
        }
    };
    if (utility && (before.category.marketing ?? 0) >= UNSURE) {
        const calm = withoutMarketing(body);
        if (!calm)
            return null;
        body = calm.text;
        changes.push(`Left out ${calm.removed.sort((a, b) => original.indexOf(a) - original.indexOf(b)).map(quote).join(' and ')}.`);
        if (input.header && readMessage(`${input.header}\n${body}`).chance >= UNSURE) {
            draft.header = undefined;
            changes.push(`Left out the header ${quote(input.header)}.`);
        }
        const buttons = input.buttons?.filter(button => !promotions(button.text ?? '').length);
        if (buttons && buttons.length < input.buttons.length) {
            draft.buttons = buttons;
            changes.push('Left out the promotional button.');
        }
    }
    toVariables();
    if (/^[*_~]*\{\{/.test(body)) {
        body = /^[*_~]*\{\{[^{}]*\}\}[*_~]*\s*,/.test(body) ? `Hi ${body}` : `Update: ${body}`;
        changes.push('Added words before the first variable.');
    }
    if (/\}\}[*_~]*$/.test(body)) {
        body += '.';
        changes.push('Ended the text with a full stop after the last variable.');
    }
    if (draft.header && /[*_~`]/.test(draft.header.replace(VARIABLE, ''))) {
        draft.header = draft.header.split(/(\{\{[^{}]*\}\})/).map((part, i) => (i % 2 ? part : part.replace(/[*_~`]/g, ''))).join('').trim();
        changes.push('Removed the formatting marks from the header.');
    }
    const slug = String(input.name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (input.name && slug && slug !== input.name) {
        draft.name = slug;
        changes.push(`Changed the name to ${slug}.`);
    }
    const renumber = (text, part) => {
        const names = variablesIn(text);
        if (!names.length || !names.every(name => /^\d+$/.test(name)) || names.every((name, i) => name === String(i + 1)))
            return text;
        const examples = { ...draft.examples };
        if (part === 'body') {
            for (const name of names)
                delete draft.examples[name];
            names.forEach((name, i) => { if (examples[name])
                draft.examples[String(i + 1)] = examples[name]; });
            changes.push('Numbered the variables from {{1}} without gaps.');
        }
        return text.replace(VARIABLE, (_, name) => `{{${names.indexOf(name) + 1}}}`);
    };
    body = renumber(body, 'body');
    draft.body = body;
    const all = `${draft.header ?? ''}\n${body}`;
    const missing = variablesIn(all).filter(name => !draft.examples?.[name]?.trim());
    for (const name of missing) {
        const lead = all.slice(0, all.search(new RegExp(`\\{\\{\\s*${name.replace(/[^\w]/g, '.')}\\s*\\}\\}`)));
        draft.examples[name] = SAMPLE.find(([pattern]) => pattern.test(lead))?.[1] ?? 'Sample';
    }
    if (missing.length)
        changes.push(missing.length === 1 ? `Added a made-up example for {{${missing[0]}}}.` : 'Added made-up examples.');
    const used = new Set(variablesIn(all));
    for (const name of Object.keys(draft.examples ?? {}))
        if (!used.has(name))
            delete draft.examples[name];
    if (!changes.length)
        return null;
    const report = checkTemplate(toTemplate(draft));
    const errors = (value) => value.problems.filter(problem => problem.level === 'error').length;
    return errors(report) <= errors(before) ? { template: draft, changes, report } : null;
}
