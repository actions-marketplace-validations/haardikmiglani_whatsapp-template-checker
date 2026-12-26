import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { checkTemplate, checkTemplates, InputError, LIMITS, readTemplates, RULES, suggest, toDraft, TOPICS, toTemplate, type Component, type Report, type RuleId, type Template } from '../src/index.ts'

const example = (name: string) => readFileSync(new URL(`../examples/${name}.json`, import.meta.url), 'utf8')
const body = (text: string, examples: string[] = []): Component => ({ type: 'BODY', text, ...(examples.length ? { example: { body_text: [examples] } } : {}) })
const template = (components: Component[], more: Partial<Template> = {}): Template => ({ name: 'test_template', language: 'en', category: 'UTILITY', components, ...more })
const ids = (value: Template) => checkTemplate(value).problems.map(problem => problem.id)
const has = (value: Template, id: RuleId) => assert.ok(ids(value).includes(id), `${id} missing from ${ids(value).join(', ') || 'nothing'}`)
const hasNot = (value: Template, id: RuleId) => assert.ok(!ids(value).includes(id), `${id} should not be reported`)
const plain = body('Your order has been confirmed. Thank you for choosing us.')

test('a well-formed template is ready', () => {
  const [report] = checkTemplates(example('ready'))
  assert.deepEqual(report.problems, [])
  assert.equal(report.verdict, 'ready')
  assert.deepEqual(report.counts.variables, 3)
})

test('names, languages and categories', () => {
  for (const name of ['Order Update', 'order-update', 'ÖRDER', '']) has(template([plain], { name }), 'NAME')
  assert.match(checkTemplate(template([plain], { name: 'Order Update!' })).problems[0].fix, /order_update\./)
  has(template([plain], { name: 'a'.repeat(513) }), 'NAME')
  hasNot(template([plain], { name: 'a'.repeat(512) }), 'NAME')
  for (const language of ['english', 'EN', 'en-US', '']) has(template([plain], { language }), 'LANGUAGE')
  for (const language of ['en', 'en_US', 'hi', 'zh_HK', 'prs_AF']) hasNot(template([plain], { language }), 'LANGUAGE')
  has(template([plain], { category: 'TRANSACTIONAL' }), 'CATEGORY')
  hasNot(template([plain], { category: 'utility' }), 'CATEGORY')
})

test('length limits count characters, not code units', () => {
  hasNot(template([body('a'.repeat(1024))]), 'BODY_LENGTH')
  has(template([body('a'.repeat(1025))]), 'BODY_LENGTH')
  hasNot(template([body('😀'.repeat(1024))]), 'BODY_LENGTH')
  has(template([{ type: 'HEADER', format: 'TEXT', text: 'a'.repeat(61) }, plain]), 'HEADER_LENGTH')
  has(template([plain, { type: 'FOOTER', text: 'a'.repeat(61) }]), 'FOOTER_LENGTH')
  hasNot(template([{ type: 'HEADER', format: 'TEXT', text: 'a'.repeat(60) }, plain, { type: 'FOOTER', text: 'a'.repeat(60) }]), 'HEADER_LENGTH')
})

test('variables: braces, names, order and examples', () => {
  has(template([body('Hello {{1} your order is ready to collect', ['x'])]), 'VARIABLE_BRACES')
  has(template([body('Hello {1}} your order is ready to collect', ['x'])]), 'VARIABLE_BRACES')
  has(template([body('Hello {{first name}}, your order is ready to collect', ['x'])]), 'VARIABLE_NAME')
  has(template([body('You saved {{$1}} on the order that we sent today', ['x'])]), 'VARIABLE_NAME')
  has(template([body('Hello {{1}}, your order {{3}} is ready to collect today', ['a', 'b'])]), 'VARIABLE_ORDER')
  has(template([body('Hello {{2}}, your order {{3}} is ready to collect today', ['a', 'b'])]), 'VARIABLE_ORDER')
  hasNot(template([body('Order {{2}} for {{1}} is ready to collect at the shop', ['a', 'b'])]), 'VARIABLE_ORDER')
  has(template([body('Hello {{1}}, order {{order_id}} is ready to collect today', ['a', 'b'])]), 'VARIABLE_MIXED')
  has(template([body('Hello {{1}}, your order is ready to collect')]), 'EXAMPLE_MISSING')
  has(template([body('Hello {{1}}, your order is ready to collect', [' '])]), 'EXAMPLE_MISSING')
  hasNot(template([{ type: 'BODY', text: 'Hello {{first_name}}, your order is ready to collect', example: { body_text_named_params: [{ param_name: 'first_name', example: 'Asha' }] } }]), 'EXAMPLE_MISSING')
})

test('a variable cannot be the first or last thing in the body', () => {
  has(template([body('{{1}}, your order is ready to collect today', ['a'])]), 'VARIABLE_EDGE')
  has(template([body('Your order will reach you on {{1}}', ['a'])]), 'VARIABLE_EDGE')
  has(template([body('Your order will reach you on *{{1}}*', ['a'])]), 'VARIABLE_EDGE')
  hasNot(template([body('Your order will reach you on {{1}}.', ['a'])]), 'VARIABLE_EDGE')
})

test('too many variables, and only variables', () => {
  has(template([body('Hi {{1}} {{2}} {{3}} ok', ['a', 'b', 'c'])]), 'VARIABLE_DENSITY')
  has(template([body('{{1}}', ['a'])]), 'LOOKS_UNCLEAR')
  hasNot(template([body('Hi {{1}}, your order {{2}} is on its way and should arrive soon.', ['a', 'b'])]), 'VARIABLE_DENSITY')
})

test('headers', () => {
  has(template([{ type: 'HEADER', format: 'TEXT', text: '*Sale*' }, plain]), 'HEADER_MARKDOWN')
  hasNot(template([{ type: 'HEADER', format: 'TEXT', text: 'Order {{order_id}}', example: { header_text_named_params: [{ param_name: 'order_id', example: '1' }] } }, plain]), 'HEADER_MARKDOWN')
  has(template([{ type: 'HEADER', format: 'TEXT', text: '{{1}} and {{2}}', example: { header_text: ['a', 'b'] } }, plain]), 'HEADER_VARIABLES')
  has(template([{ type: 'HEADER', format: 'IMAGE' }, plain]), 'EXAMPLE_MISSING')
  hasNot(template([{ type: 'HEADER', format: 'IMAGE', example: { header_handle: ['4::abc'] } }, plain]), 'EXAMPLE_MISSING')
  has(template([{ type: 'HEADER', format: 'AUDIO' }, plain]), 'HEADER_FORMAT')
})

test('buttons', () => {
  const buttons = (...list: Component['buttons'] & object) => template([plain, { type: 'BUTTONS', buttons: list }])
  const reply = (text: string) => ({ type: 'QUICK_REPLY', text })
  const link = (url: string, example?: string[]) => ({ type: 'URL', text: 'Open', url, ...(example ? { example } : {}) })
  has(buttons(reply('Yes'), link('https://example.com'), reply('No')), 'BUTTON_ORDER')
  hasNot(buttons(link('https://example.com'), reply('Yes'), reply('No')), 'BUTTON_ORDER')
  has(buttons(...Array.from({ length: 11 }, (_, i) => reply(`Choice ${i}`))), 'BUTTON_COUNT')
  has(buttons(link('https://a.example'), link('https://b.example'), link('https://c.example')), 'BUTTON_COUNT')
  has(buttons(reply('a'.repeat(26))), 'BUTTON_TEXT')
  has(buttons(reply('')), 'BUTTON_TEXT')
  has(buttons(link('example.com')), 'BUTTON_URL')
  has(buttons(link('https://example.com/{{1}}/track', ['https://example.com/1/track'])), 'BUTTON_URL')
  has(buttons(link('https://example.com/{{1}}')), 'EXAMPLE_MISSING')
  hasNot(buttons(link('https://example.com/{{1}}', ['https://example.com/1'])), 'BUTTON_URL')
  has(buttons({ type: 'PHONE_NUMBER', text: 'Call', phone_number: 'call us' }), 'BUTTON_PHONE')
  hasNot(buttons({ type: 'PHONE_NUMBER', text: 'Call', phone_number: '+91 12345 67890' }), 'BUTTON_PHONE')
  has(buttons({ type: 'COPY_CODE', example: 'A'.repeat(21) }), 'BUTTON_CODE')
  assert.equal(checkTemplate(buttons(reply('Yes'), link('https://example.com'))).verdict, 'ready', 'a note does not change the verdict')
})

test('utility templates that promote something', () => {
  for (const text of ['Your order has shipped. Get 20% off your next order.', 'Your order is confirmed. Use coupon SAVE10 on your next visit.', 'Your bill is ready. Hurry, this price ends today!', 'Your order was delivered. Check out our new arrivals.', 'You have items left in your cart. Complete your purchase today.', 'Thank you for your order. Enjoy {{1}}% off next time you visit us.']) has(template([body(text, ['15'])]), 'LOOKS_MARKETING')
  for (const text of ['Your offer letter is ready to download from your account.', 'We offer support every day from 9 to 6 for your order.', 'Your sale deed has been registered at the office today.', 'Your payment of ₹500 is due on 5 June. Ignore this if you have paid.', 'Your order has been delivered to your door today.']) hasNot(template([body(text)]), 'LOOKS_MARKETING')
  hasNot(template([body('Get 20% off your next order with us this week.')], { category: 'MARKETING' }), 'LOOKS_MARKETING')
  assert.equal(checkTemplate(template([body('Get 20% off your next order with us this week.')])).category.likely, 'MARKETING')
})

test('the category follows what the message does, not which words it avoids', () => {
  const report = (text: string, more: Partial<Template> = {}) => checkTemplate(template([body(text)], more))
  // Meta moved the first one to marketing. The variables could hold anything, so the fixed words decide.
  for (const text of [
    "Time-sensitive for {{1}}: {{2}} - reply here and I'll explain.",
    'Important update for you, {{1}}. Please check it today.', 'Hi {{1}}, just checking in. Are you still interested?',
    'Reminder for {{1}}: {{2}}. Please act soon.', 'Dear customer, {{1}}. Regards, {{2}} team.',
    'Hi {{1}}, I am your account manager at {{2}}. Let us connect this week.', 'Hello {{1}}, can we schedule a quick call about your business?',
    '{{1}} invites you to a webinar on {{2}}. Register here.', 'Your plan for a better future starts here. Talk to us.', 'Congratulations!',
  ]) {
    const { category, verdict, problems } = report(text)
    assert.equal(category.likely, 'MARKETING', text)
    assert.notEqual(verdict, 'ready', text)
    assert.ok(problems.some(problem => ['LOOKS_UNCLEAR', 'LOOKS_MARKETING', 'CATEGORY_UNSURE'].includes(problem.id)), text)
  }
  for (const text of [
    'Hi {{1}}, we could not collect your EMI of {{2}} on {{3}}. We will try again tomorrow.', 'Your refund of {{1}} was sent to your bank today.',
    'Ticket {{1}} has been resolved. Reply if the problem is still there.', 'Hi {{1}}, your lab report is ready to download.',
    'Update for your portfolio {{1}}: the value is {{2}} today.', 'Your appointment with Dr {{1}} is confirmed for {{2}} at our clinic.',
    'Your documents for loan {{1}} are incomplete. Please upload {{2}} soon.', 'You asked us to call you back. We will ring you at {{1}} today.',
    'We updated our privacy policy on {{1}}. Tap below to read it.', 'We found a power outage in your area. It should end by {{1}} today.',
  ]) {
    const { category } = report(text)
    assert.equal(category.likely, 'UTILITY', text)
    assert.ok(category.marketing! < 50, text)
  }
  assert.equal(report('Time-sensitive for {{1}}: {{2}} - reply here.', { category: 'MARKETING' }).category.likely, 'MARKETING')
  // Only English can be judged. The report says so instead of approving in silence.
  for (const [text, language] of [['आपका ऑर्डर {{1}} भेज दिया गया है और कल पहुँचेगा।', 'hi'], ['आपका ऑर्डर {{1}} भेज दिया गया है और कल पहुँचेगा।', 'en'], ['Su pedido {{1}} llega el viernes a su casa.', 'es']])
    assert.ok(report(text, { language }).problems.some(problem => problem.id === 'CATEGORY_NOT_CHECKED'), language)
})

test('messages about events are utility without a fixed list of nouns', () => {
  for (const text of [
    'Hi {{1}}, your appointment at {{2}} is confirmed for {{3}}.', 'Hello {{1}}, the instalment of {{2}} for {{3}} is due on {{4}}.', 'Your parcel {{1}} has arrived at our office. You can collect it until {{2}} today.',
    'Hi {{1}}, your child {{2}} was marked absent today. Please send a note to the school.', 'Payment of {{1}} for order {{2}} was received on {{3}}.',
  ]) assert.equal(checkTemplate(template([body(text)])).problems.filter(problem => /MARKETING|UNCLEAR|UNSURE/.test(problem.id)).length, 0, text)
  // The parts add up to the whole message, and the one that decides is marked.
  const { parts, marketing } = checkTemplate(template([body('Hi {{1}}, your order has shipped. Shop now and save on your next one!')])).category
  assert.deepEqual(parts.map(part => part.leans), ['utility', 'marketing'])
  assert.ok(marketing! >= 75)
  const long = 'Update: your order {{1}} - now packed.\n\nIt ships today.'
  assert.equal(checkTemplate(template([body(long)])).category.parts.map(part => part.text + part.after).join(''), long)
  has(template([body('Thank you for visiting us, {{1}}. Would you like to book your next visit?')]), 'CATEGORY_UNSURE')
  has(template([body('Hi {{1}}, your order {{2}} has shipped and will arrive on {{3}} between 9 and 6.')], { category: 'MARKETING' }), 'LOOKS_UTILITY')
})

test('suggest repairs the format, drops the promotion and never invents a meaning', () => {
  const draft = (text: string, examples: Record<string, string> = {}, more: object = {}) => suggest({ name: 'update', language: 'en', category: 'UTILITY', body: text, examples, ...more })
  // A finished message becomes a template, with its details as examples.
  const pasted = draft("Time-sensitive: your portfolio is ₹10.5 Cr, up ₹2.1 L since yesterday - reply here and I'll explain.")!
  assert.equal(pasted.template.body, 'Your portfolio is {{1}}, up {{2}} since yesterday.')
  assert.deepEqual(pasted.template.examples, { 1: '₹10.5 Cr', 2: '₹2.1 L' })
  assert.equal(pasted.report.verdict, 'ready')
  // The same message can hide in an example.
  assert.equal(draft("Time-sensitive: {{1}} - reply here and I'll explain.", { 1: 'your portfolio is ₹10.5 Cr, up ₹2.1 L since yesterday' })!.template.body, pasted.template.body)
  // The offer leaves before its number could become a harmless-looking variable.
  const visit = draft('Hi Asha, your appointment is confirmed for 12 June at 10:30 am. Hurry, book a checkup at 30% off!')!
  assert.equal(visit.template.body, 'Hi {{1}}, your appointment is confirmed for {{2}} at {{3}}.')
  assert.equal(draft('Great news {{1}}! Your loan application {{2}} is approved. Talk to us today!', { 1: 'Asha', 2: 'TEST-1' })!.template.body, 'Hi {{1}}, your loan application {{2}} is approved.')
  const repaired = draft('{{1}}, your order {{3}} is confirmed and will arrive on {{4}}', { 1: 'Asha' }, { name: 'Order Update', header: '*Order update*' })!
  assert.deepEqual([repaired.template.name, repaired.template.header, repaired.template.body], ['order_update', 'Order update', 'Hi {{1}}, your order {{2}} is confirmed and will arrive on {{3}}.'])
  assert.equal(repaired.report.problems.filter(problem => problem.level === 'error').length, 0)
  // Nothing useful is left without the promotion, or nobody can tell what the message is about.
  for (const text of ['We miss you, {{1}}! Come back and enjoy {{2}}.', "Time-sensitive for {{1}}: {{2}} - reply here and I'll explain.", 'Get 20% off everything this week.']) assert.equal(draft(text, { 1: 'a', 2: 'b' }), null, text)
  assert.equal(draft('Hi {{1}}, your order {{2}} has shipped and will arrive on {{3}} at your door.', { 1: 'Asha', 2: 'TEST-1', 3: 'Friday' }), null)
  assert.equal(draft('See https://example.com/a/2025/10 for your order 4521 today.')!.template.body, 'See https://example.com/a/2025/10 for your order {{1}} today.')
  const start = performance.now()
  for (const text of ['a: '.repeat(341), 'offer. '.repeat(146), '- '.repeat(512), 'Buy it now. '.repeat(24)]) draft(text)
  assert.ok(performance.now() - start < 2000)
  const listed = toDraft(toTemplate({ name: 'a', language: 'en', category: 'UTILITY', header: 'Hi', body: 'Hi {{1}}, your order is here.', examples: { 1: 'Asha' }, buttons: [{ type: 'QUICK_REPLY', text: 'Thanks' }] }))!
  assert.deepEqual([listed.header, listed.examples, listed.buttons?.length], ['Hi', { 1: 'Asha' }, 1])
  assert.equal(toDraft({ components: [{ type: 'HEADER', format: 'IMAGE' }, { type: 'BODY', text: 'Hi' }] }), null)
  for (const topic of TOPICS) assert.equal(checkTemplate(toTemplate({ language: 'en', category: 'UTILITY', ...topic.draft })).verdict, 'ready', topic.id)
})

test('one-time codes belong in authentication templates', () => {
  has(template([body('Your OTP is {{1}}. Do not share it with anyone.', ['123456'])]), 'LOOKS_AUTHENTICATION')
  has(template([body('Hello, {{1}} is your verification code for today.', ['123456'])]), 'LOOKS_AUTHENTICATION')
  hasNot(template([body('We will never ask for your OTP or your password.')]), 'LOOKS_AUTHENTICATION')
  const authentication = template([{ type: 'BODY', add_security_recommendation: true }, { type: 'FOOTER', code_expiration_minutes: 10 }, { type: 'BUTTONS', buttons: [{ type: 'OTP', otp_type: 'COPY_CODE', text: 'Copy code' }] }], { category: 'AUTHENTICATION' })
  assert.deepEqual(ids(authentication), [])
  has({ ...authentication, components: authentication.components!.slice(0, 2) }, 'AUTHENTICATION')
  has({ ...authentication, components: [...authentication.components!, { type: 'HEADER', format: 'TEXT', text: 'Hi' }] }, 'AUTHENTICATION')
  has({ ...authentication, components: [authentication.components![0], { type: 'FOOTER', code_expiration_minutes: 91 }, authentication.components![2]] }, 'AUTHENTICATION')
})

test('sensitive details and threats', () => {
  for (const text of ['Please reply with your Aadhaar number to finish your KYC.', 'Share your full card number and CVV to get the refund.', 'Kindly send a copy of your passport to complete the check.']) has(template([body(text)]), 'SENSITIVE_DATA')
  for (const text of ['Reply with the last four digits of your card number to confirm.', 'Never share your card number or CVV with anyone.', 'Do not send your Aadhaar number over chat.', 'We received your PAN and your account is active.']) hasNot(template([body(text)]), 'SENSITIVE_DATA')
  has(template([body('Pay today or we will take legal action against you.')]), 'THREAT')
  hasNot(template([body('Your payment is due on 5 June. Reply HELP if you need more time.')]), 'THREAT')
})

test('carousels and limited-time offers', () => {
  const card = (text = 'A pair of shoes', format = 'IMAGE') => ({ components: [{ type: 'HEADER', format, example: { header_handle: ['x'] } }, body(text), { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'More' }] }] })
  const carousel = (...cards: { components: Component[] }[]) => template([body('Have a look at these shoes from our summer range.'), { type: 'CAROUSEL', cards }], { category: 'MARKETING' })
  assert.deepEqual(ids(carousel(card(), card())), [])
  has(carousel(card()), 'CAROUSEL')
  has(carousel(card(), card('A pair of boots', 'VIDEO')), 'CAROUSEL')
  has(carousel(card('a'.repeat(161)), card()), 'CAROUSEL')
  const offer = (text: string, more: Component[] = []) => template([{ type: 'LIMITED_TIME_OFFER', limited_time_offer: { text, has_expiration: true } }, body('Save on your next order with this code before it ends.'), { type: 'BUTTONS', buttons: [{ type: 'COPY_CODE', example: 'SAVE10' }, { type: 'URL', text: 'Shop', url: 'https://example.com' }] }, ...more], { category: 'MARKETING' })
  assert.deepEqual(ids(offer('Ends tonight')), [])
  has(offer('This offer ends tonight at 12'), 'OFFER')
  has(offer('Ends tonight', [{ type: 'FOOTER', text: 'Terms apply' }]), 'OFFER')
})

test('duplicates in one file', () => {
  const copy = (name: string, language = 'en') => template([plain], { name, language })
  assert.equal(checkTemplates([copy('one'), copy('two')])[1].problems[0].id, 'DUPLICATE')
  assert.equal(checkTemplates([copy('one'), template([body('Your parcel has left our warehouse and is on its way.')], { name: 'two' })])[1].verdict, 'ready')
})

test('inputs: short form, Graph API lists and mistakes', () => {
  const short = { name: 'welcome', language: 'en', category: 'UTILITY', header: 'Hello', body: 'Hi {{1}}, your account is ready to use.', examples: { 1: 'Asha' } }
  assert.equal(checkTemplates(JSON.stringify(short))[0].verdict, 'ready')
  assert.equal(checkTemplates({ data: [template([plain]), template([body('Your parcel has left our warehouse.')])] }).length, 2)
  for (const bad of ['{', '[]', '[1]', '{"name":"x"}', '{"components":{}}', '{"components":[1]}']) assert.throws(() => readTemplates(bad), /./, bad)
  for (const [bad, message] of [
    ['{\n  "name": "a"\n  "language": "en"\n}', /line 3, column 3: A comma/],
    ['{ "name": "a"', /stops too early/],
    ['{ "name": "a", }', /line 1, column 16: Remove the comma/],
    ["{ 'name': 'a' }", /column 3: JSON needs straight double quotes/],
    ['{ "name" "a" }', /A colon is missing/],
    ['{ "body": "one\ntwo" }', /column 11: This text has no closing quote/],
    ['{ "name": }', /column 11: A value is missing/],
    ['{ "name": hello }', /column 11: A value is missing/],
    ['{} {}', /more text after the end/],
  ] as const) assert.throws(() => readTemplates(bad), message, bad)
  // Hostile shapes must not crash the checker.
  for (const parts of [[{ type: null }], [{ type: 'BUTTONS' }], [{ type: 'CAROUSEL', cards: [{}] }], [{ type: 'BODY', text: 'x', example: { body_text: 'y' } }]]) assert.ok(checkTemplates({ name: 'a', components: parts })[0].problems.length)
})

test('long hostile text is checked quickly', () => {
  const start = performance.now()
  for (const text of ['{'.repeat(60000), 'send '.repeat(12000), 'offer '.repeat(10000), '{{1}} '.repeat(10000), 'code '.repeat(12000)]) checkTemplate(template([body(text)]))
  assert.ok(performance.now() - start < 3000, `${Math.round(performance.now() - start)} ms`)
})

test('every rule has an official source and a test or an example', () => {
  const tests = readFileSync(new URL(import.meta.url), 'utf8')
  for (const [id, rule] of Object.entries(RULES)) {
    assert.match(rule.source, /^https:\/\/developers\.facebook\.com\//)
    assert.ok(tests.includes(`'${id}'`) || ['COMPONENT', 'BODY_MISSING', 'FOOTER_VARIABLES', 'DESKTOP_HIDDEN'].includes(id), `no test for ${id}`)
  }
  has(template([plain, plain]), 'COMPONENT')
  has(template([]), 'BODY_MISSING')
  has(template([plain, { type: 'FOOTER', text: 'Ref {{1}} here' }]), 'FOOTER_VARIABLES')
  assert.equal(LIMITS.body, 1024)
})

test('command line: exit codes, JSON and annotations', () => {
  const run = (args: string[], input?: string) => spawnSync(process.execPath, [new URL('../src/cli.ts', import.meta.url).pathname, ...args], { input, encoding: 'utf8', cwd: new URL('..', import.meta.url).pathname })
  assert.equal(run(['examples/ready.json']).status, 0)
  assert.equal(run(['examples/needs-work.json']).status, 1)
  assert.equal(run([]).status, 2)
  assert.equal(run(['missing.json']).status, 2)
  assert.equal(run(['--fail-on', 'nothing', 'examples']).status, 2)
  const warning = JSON.stringify(template([body('Your order has shipped. Get 20% off your next order.')]))
  assert.equal(run(['-'], warning).status, 0)
  assert.equal(run(['-', '--fail-on', 'warning'], warning).status, 1)
  assert.equal(JSON.parse(run(['--json', 'examples/ready.json']).stdout)[0].reports[0].verdict, 'ready')
  const hostile = JSON.stringify(template([body('Hi')], { name: 'x\n::error::injected' }))
  assert.ok(!/^::error::injected/m.test(run(['--github', '-'], hostile).stdout.split('\n').filter(line => line.startsWith('::')).join('\n')))
})

test('a text that two files share is found, whatever the order of the files', () => {
  const folder = mkdtempSync(join(tmpdir(), 'templates-'))
  const same = [body('Your parcel has left our warehouse and arrives on Friday.')]
  writeFileSync(join(folder, 'a.json'), JSON.stringify(template(same, { name: 'parcel_sent' })))
  writeFileSync(join(folder, 'b.json'), JSON.stringify(template(same, { name: 'parcel_left' })))
  // An export next to its own source is one template, not a repeat.
  writeFileSync(join(folder, 'c.json'), JSON.stringify(template(same, { name: 'parcel_sent' })))
  const run = (...args: string[]) => spawnSync(process.execPath, [new URL('../src/cli.ts', import.meta.url).pathname, '--json', ...args], { encoding: 'utf8' })
  const result = run(folder)
  assert.equal(result.status, 1)
  const files = JSON.parse(result.stdout) as { file: string; reports: Report[] }[]
  assert.deepEqual(files.map(({ reports }) => reports[0].problems.some(problem => problem.id === 'DUPLICATE')), [false, true, false])
  assert.match(files[1].reports[0].problems[0].message, /“parcel_sent” \(en(?:_US)?\) in .*a\.json/)
  assert.equal(run(join(folder, 'a.json')).status, 0)
  rmSync(folder, { recursive: true })
})

test('the JSON reader agrees with JSON.parse on what is valid', () => {
  const seed = '{"a":[1,-2.5e+3,true,null,"x\\n\\u00e9"],"b":{"c":""}, "d" : [ ] }'
  let state = 7
  const random = (n: number) => (state = (state * 1103515245 + 12345) % 2147483648) % n
  for (let i = 0; i < 20000; i++) {
    const at = random(seed.length)
    const text = seed.slice(0, at) + '{}[],:"\\ 0-e\nx'[random(14)] + seed.slice(at + random(3))
    let valid = true
    try { JSON.parse(text) } catch { valid = false }
    if (!valid) assert.throws(() => readTemplates(text), /line \d+, column \d+: |stops too early/, text)
  }
  assert.throws(() => readTemplates('['.repeat(200000)), /not valid JSON|too early/)
})

test('invalid values identify the template and field without a runtime exception', () => {
  const good = { body: 'Your order has shipped.' }
  for (const text of [3, false, null, {}, []]) {
    const bad = { components: [{ type: 'BODY', text }] }
    assert.throws(() => checkTemplates([good, bad]), /Template 2.*components\[0\]\.text.*text/)
    assert.throws(() => checkTemplate(bad as unknown as Template), /Template 1.*components\[0\]\.text/)
  }
  for (const [input, path] of [
    [{ body: 'Order {{1}}.', examples: { '1': 12 } }, 'examples'],
    [{ body: 'Ready', buttons: [null] }, 'buttons[0]'],
    [{ components: [{ type: 'BUTTONS', buttons: { type: 'URL' } }] }, 'components[0].buttons'],
    [{ components: [{ type: 'BODY', example: { body_text: [[false]] } }] }, 'body_text'],
    [{ components: [{ type: 'CAROUSEL', cards: [{ components: [{ type: 'BUTTONS', buttons: [{ type: 'URL', url: false }] }] }] }] }, 'cards[0].components[0].buttons[0].url'],
    [{ components: [{ type: 'CAROUSEL', cards: [null] }] }, 'cards[0]'],
    [{ components: [{ type: 'LIMITED_TIME_OFFER', limited_time_offer: { text: 4 } }] }, 'limited_time_offer.text'],
  ] as const) assert.throws(() => readTemplates(input), (error: Error) => error instanceof InputError && error.message.includes(path))
  const proc = spawnSync(process.execPath, [new URL('../src/cli.ts', import.meta.url).pathname, '-'], {
    input: '{"components":[{"type":"BODY","text":3}]}', encoding: 'utf8',
  })
  assert.equal(proc.status, 2)
  assert.match(proc.stderr, /Template 1.*components\[0\]\.text/)
  assert.doesNotMatch(proc.stderr, /TypeError|file:\/\/|\.trim/)
})
