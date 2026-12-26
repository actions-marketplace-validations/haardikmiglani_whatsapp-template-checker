/**
 * Checks WhatsApp message templates against Meta's documented rules before they are submitted.
 * Pure and offline: no network, no tokens, no dependencies.
 */
import { LIMITS, MOST, RULES } from "./rules.js";
export { LIMITS, RULES, SOURCES } from "./rules.js";
// ---------------------------------------------------------------- reading
const VARIABLE = /\{\{\s*([^{}]*?)\s*\}\}/g;
/** Each different variable, in the order in which it first appears. */
export const variablesIn = (text = '') => [...new Set([...text.matchAll(VARIABLE)].map(match => match[1]))];
/** WhatsApp counts characters the way a person does, so an emoji is not two. */
const length = (text = '') => [...text].length;
const upper = (value) => String(value ?? '').trim().toUpperCase();
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
/** Turns the short form into the component list that Meta's API expects. */
export function toTemplate(draft) {
    const named = variablesIn(`${draft.header ?? ''} ${draft.body ?? ''}`).some(name => !/^\d+$/.test(name));
    const example = (part, text = '') => {
        const names = variablesIn(text);
        if (!names.length || !names.every(name => draft.examples?.[name]?.trim()))
            return {};
        const values = names.map(name => draft.examples[name]);
        if (named)
            return { example: { [`${part}_text_named_params`]: names.map((name, i) => ({ param_name: name, example: values[i] })) } };
        return { example: { [`${part}_text`]: part === 'body' ? [values] : values } };
    };
    return {
        name: draft.name, language: draft.language, category: draft.category,
        ...(named ? { parameter_format: 'NAMED' } : {}),
        components: [
            ...(draft.header ? [{ type: 'HEADER', format: 'TEXT', text: draft.header, ...example('header', draft.header) }] : []),
            ...(draft.body !== undefined ? [{ type: 'BODY', text: draft.body, ...example('body', draft.body) }] : []),
            ...(draft.footer ? [{ type: 'FOOTER', text: draft.footer }] : []),
            ...(draft.buttons?.length ? [{ type: 'BUTTONS', buttons: draft.buttons }] : []),
        ],
    };
}
export class InputError extends Error {
}
/** Where the JSON breaks. Every JavaScript engine words its own message differently, and most of them give no place. */
function firstFault(text) {
    let at = 0;
    const space = () => { while (' \t\r\n'.includes(text[at] ?? '-'))
        at++; };
    const read = (pattern) => { pattern.lastIndex = at; const found = pattern.test(text); if (found)
        at = pattern.lastIndex; return found; };
    const fail = (expected) => { throw { at, expected }; };
    const string = () => { if (!read(/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-f]{4}))*"/iy))
        fail(text[at] === '"' ? 'string' : 'name'); };
    const value = () => {
        space();
        const open = text[at];
        if (open === '"')
            string();
        else if (open === '{' || open === '[') {
            const close = open === '{' ? '}' : ']';
            at++;
            space();
            if (text[at] === close)
                at++;
            else
                for (;;) {
                    if (open === '{') {
                        space();
                        string();
                        space();
                        if (text[at] !== ':')
                            fail(':');
                        at++;
                    }
                    value();
                    space();
                    if (text[at] === close) {
                        at++;
                        break;
                    }
                    if (text[at] !== ',')
                        fail(',');
                    at++;
                }
        }
        else if (!read(/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null/iy))
            fail('value');
    };
    try {
        value();
        space();
        if (at < text.length)
            fail('end');
    }
    catch (fault) {
        return fault instanceof RangeError ? null : fault;
    }
    return null;
}
/** Explains the first mistake in the JSON to a person who does not write JSON every day. */
function jsonProblem(text) {
    const fault = firstFault(text);
    if (!fault)
        return 'This is not valid JSON.';
    if (fault.at >= text.trimEnd().length)
        return 'This JSON stops too early. Add the missing quote or closing bracket at the end.';
    const lines = text.slice(0, fault.at).split('\n');
    const here = text[fault.at];
    const why = '\'‘’“”'.includes(here) ? 'JSON needs straight double quotes (").'
        : '}]'.includes(here) && /,\s*$/.test(lines.join('\n')) ? 'Remove the comma before the closing bracket.'
            : fault.expected === ',' ? 'A comma or a closing bracket is missing.'
                : fault.expected === ':' ? 'A colon is missing after the name.'
                    : fault.expected === 'string' ? 'This text has no closing quote, or it has a line break inside. Write a line break as \\n.'
                        : fault.expected === 'end' ? 'There is more text after the end of the JSON.'
                            : fault.expected === 'name' ? 'A name in double quotes should be here.' : 'A value is missing or not in quotes.';
    return `This is not valid JSON. Look at line ${lines.length}, column ${lines[lines.length - 1].length + 1}: ${why}`;
}
/** Validate the fields the checker reads before calling any string or array method.
 * Keep field paths zero-based like JSON indexes. Never echo a user's value in an error. */
function checkShape(item, number) {
    const invalid = (path, expected) => {
        throw new InputError(`Template ${number}: ${path} must be ${expected}.`);
    };
    const strings = (value, prefix, keys) => {
        for (const key of keys) {
            if (value[key] !== undefined && typeof value[key] !== 'string')
                invalid(prefix + key, 'text');
        }
    };
    const object = (value, path) => isRecord(value) ? value : invalid(path, 'an object');
    const each = (value, path, visit) => {
        if (value === undefined)
            return;
        if (!Array.isArray(value))
            return invalid(path, 'a list');
        value.forEach((entry, index) => {
            const at = `${path}[${index}]`;
            visit(object(entry, at), at);
        });
    };
    const textList = (v) => Array.isArray(v) && v.every(s => typeof s === 'string');
    const button = (row, at) => {
        strings(row, at + '.', ['type', 'text', 'phone_number', 'url', 'otp_type']);
        if (row.example !== undefined && typeof row.example !== 'string' && !textList(row.example))
            invalid(at + '.example', 'text or a list of text values');
    };
    const part = (row, at, inCard = false) => {
        // A missing type is reported as a component problem by the rule checker.
        if (row.type != null)
            strings(row, at + '.', ['type']);
        strings(row, at + '.', ['format', 'text']);
        each(row.buttons, at + '.buttons', button);
        if (row.limited_time_offer !== undefined) {
            const path = at + '.limited_time_offer';
            strings(object(row.limited_time_offer, path), path + '.', ['text']);
        }
        if (row.example !== undefined) {
            const path = at + '.example.';
            const sample = object(row.example, at + '.example');
            for (const key of ['header_text', 'body_text', 'header_handle']) {
                const v = sample[key];
                if (v === undefined || typeof v === 'string' || textList(v))
                    continue;
                if (key !== 'body_text' || !Array.isArray(v) || !v.every(textList))
                    invalid(path + key, 'a list of text examples');
            }
            for (const key of ['header_text_named_params', 'body_text_named_params']) {
                each(sample[key], path + key, (entry, name) => strings(entry, name + '.', ['param_name', 'example']));
            }
        }
        if (inCard && row.cards !== undefined)
            invalid(at + '.cards', 'omitted inside a card');
        each(row.cards, at + '.cards', (card, name) => each(card.components, name + '.components', (inner, path) => part(inner, path, true)));
    };
    strings(item, '', ['name', 'category', 'parameter_format']);
    if (item.language !== undefined && typeof item.language !== 'string')
        strings(object(item.language, 'language'), 'language.', ['code']);
    if (item.components !== undefined)
        each(item.components, 'components', part);
    else {
        strings(item, '', ['header', 'body', 'footer']);
        each(item.buttons, 'buttons', button);
        if (item.examples !== undefined && !Object.values(object(item.examples, 'examples')).every(v => typeof v === 'string')) {
            invalid('examples', 'an object with text values');
        }
    }
}
/** Accepts one template, a list, Meta's { data: [...] } reply, or the short form with header, body, footer and buttons. */
export function readTemplates(input) {
    let value = input;
    if (typeof value === 'string') {
        try {
            value = JSON.parse(value);
        }
        catch {
            throw new InputError(jsonProblem(value));
        }
    }
    if (isRecord(value) && Array.isArray(value.data))
        value = value.data;
    const list = Array.isArray(value) ? value : [value];
    if (!list.length)
        throw new InputError('There is no template in this file.');
    if (list.length > 500)
        throw new InputError('Check up to 500 templates at a time.');
    return list.map((item, i) => {
        if (!isRecord(item))
            throw new InputError(`Template ${i + 1} is not an object.`);
        checkShape(item, i + 1);
        if (item.components !== undefined)
            return item;
        if (typeof item.body !== 'string')
            throw new InputError(`Template ${i + 1} needs Meta's "components" list, or a "body" text.`);
        return toTemplate(item);
    });
}
// ---------------------------------------------------------------- wording
/** Wording that Meta's category page describes as promotion. Each entry is one reason, so a report can name it. */
const PROMOTION = [
    [/(?:\b\d+|\{\{[^{}]*\}\})\s*%\s*(?:off|discount|cashback)|\b(?:flat|upto|up to)\s+(?:rs\.?|inr|₹|\$|€|£)?\s*\d+[\d,.]*\s*%?\s*(?:off|discount|cashback)/i, 'a discount'],
    [/\b(?:discount|coupon|promo(?:tion|tional)?(?: code)?|voucher|cashback|sale|clearance|deals?|offers?|bonus|giveaway|lucky draw|free gift)\b/i, 'an offer or sale'],
    [/\b(?:shop now|buy now|order now|book now|explore now|grab (?:it|yours|now)|hurry|limited (?:time|period|stock)|last chance|don['’]?t miss|while stocks last|exclusive(?:ly)? for you)\b/i, 'a push to buy'],
    [/\b(?:new (?:arrivals?|collection|launch|range)|now (?:open|available)|introducing|just launched|check out our|you (?:may|might) also like|recommended for you|upgrade (?:to (?:our|the|premium|pro|plus)|now|today|your plan))\b/i, 'a product promotion'],
    [/\b(?:renew (?:now|your (?:plan|subscription|membership))|(?:items?|products?) (?:left |waiting )?in your cart|complete your (?:purchase|order)|we miss you|come back|(?:in|left in) your cart|pick up where you left off|saved search|you have not used|haven['’]?t used)\b/i, 'a renewal, cart or come-back reminder'],
    [/\b(?:did you know|looking for (?:a|an|the|your|some)\b[^.!?\n]*\?|just opened|newest|is around the corner|join us|celebrate with|pre-?approved|introductory|you (?:can|could) (?:now )?(?:win|earn|save|enjoy)|save up to)\b|\bpre_approved\b/i, 'news or an invitation'],
    [/\b(?:apply (?:now|today)|talk to (?:us|our (?:team|experts?))|(?:show|give) you a demo|(?:quick|short) (?:call|chat)|webinar|get your (?:\w+ ){0,3}(?:card|loan) (?:in|within))\b/i, 'a sales pitch'],
    [/\b(?:donat(?:e|ion|ions)|fundrais(?:er|ing)|support our (?:cause|campaign|mission))\b/i, 'a request for support'],
    [/\b(?:download (?:it|our app|the app|now)|install (?:our|the) app|in-app only|in our app|joined our community|refer a friend|invite your friends)\b/i, 'a push to use an app'],
    [/\b(?:happy (?:birthday|new year|diwali|holi|eid|christmas|anniversary)|happy_birthday|season['’]?s greetings|merry christmas|we wish you|as we approach the end|looking? forward to (?:continuing to )?serv(?:e|ing) you|valued customer)\b/i, 'a greeting or a thank-you to build the relationship'],
    [/\b(?:repl(?:y|ies)|text|message|write|ping|call|dm)\b(?: (?:here|us|me|back|to this(?: message)?|yes|hi|now))+[^.!?\n]{0,40}\b(?:explain|know more|learn more|find out|more details|get (?:the )?details|tell you|show you|interested|discover)\b|\b(?:i|we)['’]?(?:ll| will| can) (?:explain|tell you more|show you how)\b|\breach out if (?:i|we) can help\b|\bhelp you discover\b/i, 'a prompt to start a conversation'],
    [/\bapologi[sz]e\b[\s\S]*\b(?:deposited|added|given you)\b[\s\S]{0,30}\bto your (?:account|wallet)\b/i, 'a goodwill credit'],
];
/**
 * What ties a message to something the customer has or asked for. Meta wants utility text to be "clearly related to their order,
 * account, services, or transactions", so a template without any of these is not utility. Variables do not count: a reviewer
 * sees only the fixed words and one example. Each entry is what the report says it found.
 */
const THING = [
    ['order|parcel|package|shipment|delivery|consignment|courier|purchase|item|return|replacement|exchange|pickup', 'an order or delivery'],
    ['payment|invoice|bill|receipt|refund|transaction|transfer|payout|disbursement|settlement|instal+ment|emi|dues?|autopay|mandate|sip|salary|payslip|fees?|premium|tax', 'a payment'],
    ['account|balance|statement|portfolio|investments?|folio|holdings?|card|wallet|profile|plan|subscription|membership|policy|warranty|password|pin|sim|connection|deposit|limit', 'an account or plan'],
    ['appointment|booking|reservation|table|visit|consultation|slot|meeting|session|class|exam|interview|flight|train|bus|trip|ride|journey|ticket|seat|room|stay|check-?in|cab|driver|technician|boarding pass|test results?|lab results?|report|prescription', 'a booking or visit'],
    ['request|complaint|case|claim|application|loan|documents?|kyc|verification|registration|enrol+ment|admission|certificate|opt-?in|opt-?out|enquiry|inquiry|query|call with|service', 'a request or application'],
    ['child|son|daughter|ward|student|vehicle|car|device|phone|meter|property|flat', 'something the customer has'],
];
const ANCHORS = [
    ...THING.flatMap(([words, found]) => [
        // "your last order", "your monthly payment". A few words may stand between.
        [new RegExp(`\\byour\\b(?: [\\w-]+| …){0,3} (?:${words})s?\\b`, 'i'), found],
        // "order {{1}}", "invoice no. {{1}}"
        [new RegExp(`\\b(?:${words})s?(?: (?:id|no\\.?|number|ref(?:erence)?))?:? ?#? ?…`, 'i'), found],
    ]),
    [/\byou (?:ordered|bought|purchased|booked|requested|paid|applied|registered|subscribed|enrolled|chatted with us|called us|asked)\b|\bas (?:you )?requested\b/i, 'something the customer did'],
    [/\b(?:confirming|confirmed) (?:your )?opt-?(?:in|out)\b|\bno longer receive messages\b/i, 'an opt-in'],
    [/\b(?:(?:privacy policy|terms(?: of (?:use|service))?|(?:phone )?number|address|working hours|branch)\b[^.!?\n]{0,30}\b(?:updated|changed|moved)|(?:updated|changed|moved) our\b)/i, 'a change to the service'],
    [/\b(?:alert in your area|remain indoors|evacuat\w+|(?:health|state of) emergency|emergency|support services for|outage|disruption|halted|recalled|recall notice|vaccin\w*|to vote on|voter|power cut|water supply)\b/i, 'a safety or service notice'],
];
/** The checks read English. Another script or language code means that they cannot judge the wording. */
const readsEnglish = (language, words) => {
    const letters = words.replace(VARIABLE, ' ').match(/\p{L}/gu) ?? [];
    const latin = letters.filter(letter => /\p{Script=Latin}/u.test(letter)).length;
    return /^en(?:_|$)/i.test(String(language ?? 'en')) && latin >= letters.length / 2;
};
const NOTHING_NAMED = 'no order, payment, account, booking or request of the customer';
const ONE_TIME_CODE = /\b(?:otp|one[- ]time (?:password|passcode|pin|code)|verification code|login code|security code|authentication code)\b/i;
const SENDS_CODE = /(?:\{\{[^{}]*\}\}\s+is\s+(?:your|the)\b|\b(?:code|otp|password|passcode|pin)\b[^.!?\n]{0,25}(?:is|:)\s*\*?\{\{)/i;
const ASK = '(?:send|share|reply with|provide|enter|submit|confirm|give|tell us|upload|mail|whatsapp)';
const SECRET = '(?:(?:full |complete |entire )?(?:credit |debit |payment )?card (?:number|details)|cvv|cvc|atm pin|upi pin|(?:bank )?account number|net ?banking password|aadhaa?r(?: card| number)?|pan(?: card| number)|passport(?: number| copy)?|driving licen[cs]e|voter id|social security number|ssn|national id(?:entity)?(?: number| card)?)';
const SENSITIVE = new RegExp(`\\b${ASK}\\b[^.!?\\n]{0,60}\\b${SECRET}\\b`, 'i');
/** Meta allows part of an identifier, such as the last four digits. */
const PARTIAL = /\b(?:last|ending|ends|first)\b[^.!?\n]{0,20}\b(?:\d|two|three|four|five|six|digits?|with|in)\b/i;
const THREAT = /\b(?:legal action|legal proceedings|file (?:a )?(?:case|fir|suit)|police (?:complaint|case)|arrest(?:ed)?|court (?:case|notice)|sue you|jail|contact your (?:family|friends|employer|relatives|contacts)|inform your (?:family|friends|employer|relatives)|(?:publish|post|share) your (?:name|photo|picture)|defaulter list|face (?:the )?consequences|we (?:will|shall) (?:find|visit) you)\b/i;
function likelyCategory(template, texts) {
    const chosen = upper(template.category);
    const words = texts.join('\n');
    const kinds = (template.components ?? []).map(part => upper(part.type));
    const reasons = [];
    if (ONE_TIME_CODE.test(words) && SENDS_CODE.test(words))
        return { chosen, likely: 'AUTHENTICATION', reasons: ['a one-time code'] };
    if (kinds.includes('CAROUSEL'))
        reasons.push('a carousel, which only marketing templates can have');
    if (kinds.includes('LIMITED_TIME_OFFER'))
        reasons.push('a limited-time offer');
    if ((template.components ?? []).some(part => part.buttons?.some(button => upper(button.type) === 'COPY_CODE')))
        reasons.push('a coupon-code button');
    // "Special offer" is a promotion. "We offer support" and "offer letter" are not.
    const cleaned = words.replace(/\b(?:job |your )?offer letters?\b/gi, '').replace(/\b(?:no|without any|not an?) (?:offers?|discounts?|promotions?)\b/gi, '').replace(/\bwe offer\b/gi, '').replace(/\b(?:sale|gift) (?:deed|invoice|agreement)\b/gi, '');
    for (const [pattern, reason] of PROMOTION)
        if (pattern.test(cleaned))
            reasons.push(reason);
    if (reasons.length && chosen !== 'UTILITY')
        return { chosen, likely: 'MARKETING', reasons };
    if (chosen === 'MARKETING' || chosen === 'AUTHENTICATION')
        return { chosen, likely: chosen, reasons };
    if (!readsEnglish(template.language, words))
        return { chosen, likely: reasons.length ? 'MARKETING' : 'UTILITY', reasons };
    // An account manager is a person who sells, not the customer's account.
    const fixed = words.replace(/\b(?:account|relationship) manager\b/gi, '').replace(VARIABLE, '…').replace(/[*_~`]/g, '').replace(/[ \t]+/g, ' ');
    const found = [...new Set(ANCHORS.filter(([pattern]) => pattern.test(fixed)).map(([, name]) => name))];
    if (found.length && !reasons.length)
        return { chosen, likely: 'UTILITY', reasons: found };
    return { chosen, likely: 'MARKETING', reasons: found.length ? reasons : [...reasons, NOTHING_NAMED] };
}
const FORMATS = ['TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT', 'LOCATION', 'GIF', 'PRODUCT'];
const PARTS = ['HEADER', 'BODY', 'FOOTER', 'BUTTONS', 'CAROUSEL', 'LIMITED_TIME_OFFER'];
const first = (value) => (Array.isArray(value) ? value[0] : value);
const over = (size, limit) => `${size} characters. The limit is ${limit}.`;
function exampleValues(part, name) {
    const named = part.example?.[`${name}_text_named_params`];
    if (Array.isArray(named))
        return named.map(entry => String(entry?.example ?? ''));
    const values = part.example?.[`${name}_text`];
    const row = Array.isArray(values) && Array.isArray(values[0]) ? values[0] : values;
    return Array.isArray(row) ? row.map(String) : typeof row === 'string' ? [row] : [];
}
/** Broken braces, odd characters and missing examples. Returns the variables it found. */
function checkVariables(add, where, part, name) {
    const text = part.text ?? '';
    const names = variablesIn(text);
    const rest = text.replace(VARIABLE, '');
    if (/\{|\}/.test(rest))
        add('VARIABLE_BRACES', where, 'A curly bracket is missing or extra.', 'Write each variable with two brackets on both sides, such as {{1}}.');
    for (const variable of names) {
        if (/^\d+$/.test(variable) || /^[a-z][a-z0-9_]*$/.test(variable))
            continue;
        add('VARIABLE_NAME', where, variable ? `{{${variable}}} has characters that Meta does not accept.` : 'A variable is empty.', 'Use a number such as {{1}}, or a name with lowercase letters, numbers and underscores such as {{first_name}}.');
    }
    if (names.length && exampleValues(part, name).filter(value => value.trim()).length < names.length) {
        add('EXAMPLE_MISSING', where, names.length === 1 ? `{{${names[0]}}} has no example value.` : 'Some variables have no example value.', `Add an example for every variable in "example.${name}_text". Use made-up details, never a real customer’s.`);
    }
    return names;
}
function checkOrder(add, where, names) {
    const numbers = names.filter(name => /^\d+$/.test(name));
    if (!numbers.length || numbers.length !== names.length)
        return;
    const sorted = [...numbers].map(Number).sort((a, b) => a - b);
    if (sorted.some((value, i) => value !== i + 1))
        add('VARIABLE_ORDER', where, `The variables are ${sorted.map(value => `{{${value}}}`).join(', ')}.`, 'Number them from {{1}} without gaps.');
}
function checkButtons(add, buttons, max, prefix = '') {
    const kinds = buttons.map(button => upper(button.type));
    const label = (i) => `${prefix}Button ${i + 1}`;
    if (buttons.length > max)
        add('BUTTON_COUNT', `${prefix}Buttons`, `There are ${buttons.length} buttons.`, `Keep up to ${max}.`);
    for (const [kind, most] of Object.entries(MOST)) {
        const count = kinds.filter(value => value === kind).length;
        if (count > most && most < max)
            add('BUTTON_COUNT', `${prefix}Buttons`, `There are ${count} ${kind.toLowerCase().replaceAll('_', ' ')} buttons.`, `Keep up to ${most} of this kind.`);
    }
    // Quick replies form one group. They may come before or after the other buttons.
    const groups = kinds.filter((kind, i) => kind === 'QUICK_REPLY' && kinds[i - 1] !== 'QUICK_REPLY').length;
    if (groups > 1)
        add('BUTTON_ORDER', `${prefix}Buttons`, 'Quick replies are mixed with other buttons.', 'Put all quick replies next to each other.');
    buttons.forEach((button, i) => {
        const kind = kinds[i];
        if (!kind)
            return add('BUTTON_TEXT', label(i), 'The button has no type.', 'Set "type", for example QUICK_REPLY or URL.');
        if (kind === 'COPY_CODE') {
            const code = String(first(button.example) ?? '');
            if (!code.trim())
                add('BUTTON_CODE', label(i), 'The copy-code button has no example code.', 'Add a sample code in "example".');
            else if (length(code) > LIMITS.copyCode)
                add('BUTTON_CODE', label(i), `The code has ${over(length(code), LIMITS.copyCode)}`, 'Use a shorter code.');
            return;
        }
        if (['QUICK_REPLY', 'URL', 'PHONE_NUMBER'].includes(kind)) {
            const text = button.text ?? '';
            if (!text.trim())
                add('BUTTON_TEXT', label(i), 'The button has no label.', 'Add a short label.');
            else if (length(text) > LIMITS.buttonText)
                add('BUTTON_TEXT', label(i), `“${text}” has ${over(length(text), LIMITS.buttonText)}`, 'Shorten the label.');
            if (variablesIn(text).length)
                add('BUTTON_TEXT', label(i), 'The label has a variable.', 'Write a fixed label. Only the link can change.');
        }
        if (kind === 'URL') {
            const url = button.url ?? '';
            const names = variablesIn(url);
            if (!/^https?:\/\/[^\s/]+/i.test(url))
                add('BUTTON_URL', label(i), 'The link is missing or not complete.', 'Use a full link that starts with https://.');
            else if (length(url) > LIMITS.url)
                add('BUTTON_URL', label(i), `The link has ${over(length(url), LIMITS.url)}`, 'Shorten the link.');
            if (names.length > 1 || (names.length === 1 && !/\}\}$/.test(url.trim())))
                add('BUTTON_URL', label(i), 'A link can have one variable, at its very end.', 'Move the variable to the end, for example https://example.com/track/{{1}}.');
            if (names.length && !String(first(button.example) ?? '').trim())
                add('EXAMPLE_MISSING', label(i), 'The link has a variable but no example.', 'Add a full sample link in "example".');
        }
        if (kind === 'PHONE_NUMBER') {
            const phone = (button.phone_number ?? '').replace(/[\s()-]/g, '');
            if (!/^\+?\d{6,20}$/.test(phone) || phone.length > LIMITS.phone)
                add('BUTTON_PHONE', label(i), 'The phone number is missing or not valid.', `Use the country code and up to ${LIMITS.phone} characters, such as +911234567890.`);
        }
    });
    const others = kinds.some(kind => kind !== 'QUICK_REPLY');
    if (!prefix && buttons.length <= max && (buttons.length >= 4 || (others && kinds.includes('QUICK_REPLY')))) {
        add('DESKTOP_HIDDEN', 'Buttons', buttons.length >= 4 ? 'Templates with four or more buttons cannot be seen on WhatsApp desktop.' : 'Templates that mix quick replies with other buttons cannot be seen on WhatsApp desktop.', 'Keep this only if your customers read on their phones.');
    }
}
function checkAuthentication(add, parts) {
    const kinds = parts.map(part => upper(part.type));
    const buttons = parts.find(part => upper(part.type) === 'BUTTONS')?.buttons ?? [];
    if (kinds.some(kind => !['BODY', 'FOOTER', 'BUTTONS'].includes(kind)))
        add('AUTHENTICATION', 'Template', 'An authentication template cannot have a header, media, carousel or offer.', 'Remove everything except the body, the expiry footer and the code button.');
    if (!buttons.some(button => upper(button.type) === 'OTP' || button.otp_type || /otp|copy code/i.test(button.text ?? '')))
        add('AUTHENTICATION', 'Buttons', 'There is no one-time password button.', 'Add a button with type OTP and otp_type COPY_CODE, ONE_TAP or ZERO_TAP.');
    const body = parts.find(part => upper(part.type) === 'BODY');
    if (body?.text && (/https?:\/\/|www\./i.test(body.text) || /\p{Extended_Pictographic}/u.test(body.text)))
        add('AUTHENTICATION', 'Body', 'Links and emojis are not allowed.', 'Use Meta’s preset text for codes.');
    const minutes = parts.find(part => upper(part.type) === 'FOOTER')?.code_expiration_minutes;
    if (minutes !== undefined && !(Number.isInteger(minutes) && minutes >= 1 && minutes <= LIMITS.codeMinutes))
        add('AUTHENTICATION', 'Footer', 'The code expiry is not valid.', `Use 1 to ${LIMITS.codeMinutes} minutes.`);
}
const ORDER = { error: 0, warning: 1, note: 2 };
export function checkTemplate(template) {
    if (!isRecord(template))
        throw new InputError('Template 1 is not an object.');
    checkShape(template, 1);
    return reviewTemplate(template);
}
function reviewTemplate(template) {
    const problems = [];
    const add = (id, where, message, fix) => problems.push({ id, level: RULES[id].level, where, message, fix, source: RULES[id].source });
    const parts = template.components ?? [];
    const find = (type) => parts.find(part => upper(part.type) === type);
    const [header, body, footer, offer, carousel] = ['HEADER', 'BODY', 'FOOTER', 'LIMITED_TIME_OFFER', 'CAROUSEL'].map(find);
    const buttons = find('BUTTONS')?.buttons ?? [];
    const category = upper(template.category);
    const name = String(template.name ?? '');
    const language = typeof template.language === 'string' ? template.language : String(template.language?.code ?? '');
    const bodyLimit = offer ? LIMITS.offerBody : LIMITS.body;
    if (!name)
        add('NAME', 'Name', 'The template has no name.', 'Use lowercase letters, numbers and underscores, such as order_shipped.');
    else if (!/^[a-z0-9_]+$/.test(name))
        add('NAME', 'Name', `“${name}” has characters that Meta does not accept.`, `Use lowercase letters, numbers and underscores, such as ${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'order_shipped'}.`);
    else if (name.length > LIMITS.name)
        add('NAME', 'Name', `The name has ${over(name.length, LIMITS.name)}`, 'Shorten the name.');
    if (!/^[a-z]{2,3}(_[A-Z]{2,3})?$/.test(language))
        add('LANGUAGE', 'Language', language ? `“${language}” is not a WhatsApp language code.` : 'The template has no language.', 'Use a code such as en, en_US or hi.');
    if (!['MARKETING', 'UTILITY', 'AUTHENTICATION'].includes(category))
        add('CATEGORY', 'Category', category ? `“${category}” is not a category.` : 'The template has no category.', 'Use MARKETING, UTILITY or AUTHENTICATION.');
    for (const kind of new Set(parts.map(part => upper(part.type)))) {
        if (!PARTS.includes(kind))
            add('COMPONENT', kind || 'Template', `“${kind}” is not a part this checker knows.`, `Use ${PARTS.join(', ')}.`);
        else if (parts.filter(part => upper(part.type) === kind).length > 1)
            add('COMPONENT', kind, `There is more than one ${kind.toLowerCase().replaceAll('_', ' ')}.`, 'Keep one.');
    }
    const authentication = category === 'AUTHENTICATION';
    if (authentication)
        checkAuthentication(add, parts);
    if (!body || (!authentication && !body.text?.trim()))
        add('BODY_MISSING', 'Body', 'The template has no body text.', 'Add the message text.');
    let names = [];
    if (body?.text) {
        const size = length(body.text);
        if (size > bodyLimit)
            add('BODY_LENGTH', 'Body', `The body has ${over(size, bodyLimit)}`, `Remove ${size - bodyLimit} characters.`);
        names = checkVariables(add, 'Body', body, 'body');
        checkOrder(add, 'Body', names);
        if (!authentication) {
            const text = body.text.trim();
            const words = text.replace(VARIABLE, ' ').split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
            if (/^[*_~]*\{\{/.test(text) || /\}\}[*_~]*$/.test(text))
                add('VARIABLE_EDGE', 'Body', /^[*_~]*\{\{/.test(text) ? 'The body starts with a variable.' : 'The body ends with a variable.', 'Put some words before the first variable and after the last one.');
            const count = [...text.matchAll(VARIABLE)].length;
            if (count && !words)
                add('LOOKS_UNCLEAR', 'Body', 'The body is only variables, so nobody can tell what it is for.', 'Write the message and use variables only for the details that change.');
            else if (count && words < count * 3)
                add('VARIABLE_DENSITY', 'Body', `There ${count === 1 ? 'is 1 variable' : `are ${count} variables`} and only ${words} ${words === 1 ? 'word' : 'words'} around ${count === 1 ? 'it' : 'them'}.`, 'Add more fixed text or remove a variable. Meta does not publish the exact limit.');
        }
    }
    if (header) {
        const format = upper(header.format) || 'TEXT';
        if (!FORMATS.includes(format))
            add('HEADER_FORMAT', 'Header', `“${format}” is not a header type.`, 'Use TEXT, IMAGE, VIDEO, DOCUMENT or LOCATION.');
        if (format === 'GIF')
            add('HEADER_FORMAT', 'Header', 'GIF headers work only with the Marketing Messages API.', 'Use an image or a video for the Cloud API.');
        if (format === 'TEXT') {
            const text = header.text ?? '';
            if (!text.trim())
                add('HEADER_FORMAT', 'Header', 'The header is empty.', 'Write the header or remove it.');
            if (length(text) > LIMITS.header)
                add('HEADER_LENGTH', 'Header', `The header has ${over(length(text), LIMITS.header)}`, `Remove ${length(text) - LIMITS.header} characters.`);
            const found = checkVariables(add, 'Header', header, 'header');
            if (found.length > 1)
                add('HEADER_VARIABLES', 'Header', `The header has ${found.length} variables.`, 'Keep one.');
            checkOrder(add, 'Header', found);
            if (/[*_~`]/.test(text.replace(VARIABLE, '')))
                add('HEADER_MARKDOWN', 'Header', 'The header has a formatting mark (*, _, ~ or `).', 'Remove it. WhatsApp already shows the header in bold.');
            names = [...names, ...found];
        }
        else if (['IMAGE', 'VIDEO', 'DOCUMENT'].includes(format) && !String(first(header.example?.header_handle) ?? '').trim()) {
            add('EXAMPLE_MISSING', 'Header', `The ${format.toLowerCase()} header has no sample file.`, 'Upload a sample with Meta’s Resumable Upload API and put its handle in "example.header_handle".');
        }
    }
    if (footer?.text) {
        if (length(footer.text) > LIMITS.footer)
            add('FOOTER_LENGTH', 'Footer', `The footer has ${over(length(footer.text), LIMITS.footer)}`, `Remove ${length(footer.text) - LIMITS.footer} characters.`);
        if (/\{\{/.test(footer.text))
            add('FOOTER_VARIABLES', 'Footer', 'The footer has a variable.', 'Move it to the body. Meta’s own pages disagree about variables here.');
    }
    if (offer) {
        const text = offer.limited_time_offer?.text ?? '';
        if (!text.trim() || length(text) > LIMITS.offerText)
            add('OFFER', 'Offer', text.trim() ? `The offer text has ${over(length(text), LIMITS.offerText)}` : 'The offer has no text.', `Write up to ${LIMITS.offerText} characters.`);
        if (footer)
            add('OFFER', 'Footer', 'A limited-time offer cannot have a footer.', 'Remove the footer.');
        if (!buttons.some(button => upper(button.type) === 'URL'))
            add('OFFER', 'Buttons', 'A limited-time offer needs a link button.', 'Add a URL button.');
        const code = String(first(buttons.find(button => upper(button.type) === 'COPY_CODE')?.example) ?? '');
        if (length(code) > LIMITS.offerCode)
            add('OFFER', 'Buttons', `The offer code has ${over(length(code), LIMITS.offerCode)}`, 'Use a shorter code.');
    }
    if (!authentication && buttons.length)
        checkButtons(add, buttons, offer ? 2 : LIMITS.buttons);
    const cards = carousel?.cards ?? [];
    if (carousel) {
        if (cards.length < LIMITS.cardsMin || cards.length > LIMITS.cardsMax)
            add('CAROUSEL', 'Carousel', `There ${cards.length === 1 ? 'is 1 card' : `are ${cards.length} cards`}.`, `Use ${LIMITS.cardsMin} to ${LIMITS.cardsMax}.`);
        const shape = (card) => (card.components ?? []).map(part => upper(part.type) === 'BUTTONS' ? `BUTTONS:${part.buttons?.map(button => upper(button.type)).join('+')}` : upper(part.type) === 'HEADER' ? `HEADER:${upper(part.format)}` : upper(part.type)).sort().join('|');
        if (new Set(cards.map(shape)).size > 1)
            add('CAROUSEL', 'Carousel', 'The cards do not have the same parts.', 'Give every card the same kind of header and the same buttons.');
        cards.forEach((card, i) => {
            const at = `Card ${i + 1}`;
            const part = (type) => (card.components ?? []).find(item => upper(item.type) === type);
            const text = part('BODY');
            if (!['IMAGE', 'VIDEO', 'PRODUCT'].includes(upper(part('HEADER')?.format)))
                add('CAROUSEL', at, 'The card has no image or video header.', 'Add one.');
            if (text?.text) {
                if (length(text.text) > LIMITS.cardBody)
                    add('CAROUSEL', at, `The text has ${over(length(text.text), LIMITS.cardBody)}`, 'Shorten it.');
                checkOrder(add, at, checkVariables(add, at, text, 'body'));
            }
            const own = part('BUTTONS')?.buttons ?? [];
            if (own.length)
                checkButtons(add, own, LIMITS.cardButtons, `${at}, `);
        });
    }
    const numbers = names.filter(value => /^\d+$/.test(value));
    if (numbers.length && numbers.length !== names.length)
        add('VARIABLE_MIXED', 'Variables', 'Some variables are numbers and some are names.', 'Use one kind in the whole template.');
    const texts = [header?.text, body?.text, footer?.text, offer?.limited_time_offer?.text, ...buttons.map(button => button.text), ...cards.flatMap(card => (card.components ?? []).flatMap(part => [part.text, ...(part.buttons ?? []).map(button => button.text)]))].filter((text) => !!text);
    const guess = likelyCategory(template, texts);
    const sentences = texts.flatMap(text => text.split(/(?<=[.!?])\s+|\n+/));
    const asks = sentences.find(sentence => SENSITIVE.test(sentence) && !PARTIAL.test(sentence) && !/\b(?:never|do not|don['’]?t|will not|won['’]?t)\b/i.test(sentence));
    if (asks)
        add('SENSITIVE_DATA', 'Text', `It seems to ask for a full identifier: “${asks.trim().slice(0, 120)}”`, 'Ask for part of it, such as the last four digits, or send people to your own secure page.');
    const threat = sentences.find(sentence => THREAT.test(sentence));
    if (threat)
        add('THREAT', 'Text', `This can read as a threat: “${threat.trim().slice(0, 120)}”`, 'State the amount and the date, and offer help.');
    if (guess.likely === 'AUTHENTICATION' && category !== 'AUTHENTICATION')
        add('LOOKS_AUTHENTICATION', 'Category', 'It seems to send a one-time code. Only authentication templates may do that.', 'Create it as an AUTHENTICATION template with a code button.');
    const unnamed = guess.reasons[0] === NOTHING_NAMED;
    if (unnamed && category === 'UTILITY' && body?.text?.trim() && !problems.some(problem => problem.id === 'LOOKS_UNCLEAR'))
        add('LOOKS_UNCLEAR', 'Category', 'Meta will probably move this to marketing. Outside the variables, the text does not name an order, payment, account, booking or request of the customer, and Meta counts unclear text as marketing.', 'Say what the message is about in the fixed words, such as “Update for your account {{1}}: your balance is {{2}} today.” Use variables only for details. Or submit it as MARKETING.');
    if (category === 'UTILITY' && guess.likely === 'UTILITY' && !guess.reasons.length)
        add('CATEGORY_NOT_CHECKED', 'Category', 'The wording was not checked, because these checks read English only. Meta can still move the template to marketing.', 'Check that the text names the customer’s order, payment, account, booking or request, and promotes nothing.');
    if (guess.likely === 'MARKETING' && !unnamed && category === 'UTILITY')
        add('LOOKS_MARKETING', 'Category', `Meta will probably move this to marketing. It has ${guess.reasons.join(' and ')}.`, 'Keep only the facts about the customer’s own order, payment, account or request, or submit it as MARKETING. Meta can change the category of an approved template by itself.');
    problems.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
    return {
        name: name || 'Untitled', language,
        verdict: problems.some(problem => problem.level === 'error') ? 'fix' : problems.some(problem => problem.level === 'warning') ? 'check' : 'ready',
        problems, category: guess,
        counts: { body: length(body?.text), bodyLimit, header: length(header?.text), footer: length(footer?.text), variables: new Set(names).size, buttons: buttons.length },
    };
}
/** Checks a whole file, including templates that repeat each other's text. */
export function checkTemplates(input) {
    return checkFiles([{ file: '', input }])[0].reports;
}
/** Checks several files as one set, because Meta compares a new template with all the others in the account. */
export function checkFiles(files) {
    const seen = new Map();
    return files.map(({ file, input }) => ({
        file,
        reports: readTemplates(input).map(template => {
            const report = reviewTemplate(template);
            const text = (type) => (template.components ?? []).find(part => upper(part.type) === type)?.text?.trim() ?? '';
            if (upper(template.category) === 'AUTHENTICATION' || !text('BODY'))
                return report;
            const key = JSON.stringify([text('BODY'), text('FOOTER')]);
            const before = seen.get(key);
            if (!before)
                seen.set(key, { file, report });
            // The same name and language is one template, exported or listed twice.
            else if (before.report.name !== report.name || before.report.language !== report.language) {
                const place = before.file === file ? '' : ` in ${before.file}`;
                report.problems.unshift({ id: 'DUPLICATE', level: 'error', where: 'Template', message: `The body and footer are the same as in “${before.report.name}” (${before.report.language})${place}.`, fix: 'Change the text, or use the template you already have.', source: RULES.DUPLICATE.source });
                report.verdict = 'fix';
            }
            return report;
        }),
    }));
}
