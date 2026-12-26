/**
 * Estimates whether Meta files a template as marketing or utility, and which part of the text decides it.
 * A small word model scores the message. Meta's documented examples of promotion raise that score. Nothing leaves the device.
 */
import { BIAS, WEIGHTS } from './weights.ts'

const VARIABLE = /\{\{\s*([^{}]*?)\s*\}\}/g

/** Wording that Meta's category page describes as promotion. Each entry is one reason, so a report can name it. */
const PROMOTION: [RegExp, string][] = [
  [/(?:\b\d+|\{\{[^{}]*\}\})\s*(?:%\s*off\b|off\b(?! (?:the|your|to|at)\b)|%?\s*(?:discount|cashback))|\b(?:flat|upto|up to)\s+(?:rs\.?|inr|₹|\$|€|£)?\s*\d+[\d,.]*\s*%?\s*(?:off|discount|cashback)/i, 'a discount'],
  [/\b(?:discount|coupon|promo(?:tion|tional)?(?: code)?|voucher|cashback|sale|clearance|deals?|offers?|bonus|giveaway|lucky draw|free gift)\b/i, 'an offer or sale'],
  [/\b(?:shop now|buy now|order now|book now|explore now|grab (?:it|yours|now)|hurry|limited (?:time|period|stock)|last chance|don['’]?t miss|while stocks last|exclusive(?:ly)? for you)\b/i, 'a push to buy'],
  [/\b(?:new (?:arrivals?|collection|launch|range)|now (?:open|available)|introducing|just launched|check out our|you (?:may|might) also like|recommended for you|upgrade (?:to (?:our|the|premium|pro|plus)|now|today|your plan))\b/i, 'a product promotion'],
  [/\b(?:renew (?:now|today|early|your (?:plan|subscription|membership))|(?:items?|products?) (?:left |waiting )?in your cart|complete your (?:purchase|order)|we miss you|come back|(?:in|left in) your cart|pick up where you left off|saved search|you have not used|haven['’]?t used)\b/i, 'a renewal, cart or come-back reminder'],
  [/\b(?:did you know|looking for (?:a|an|the|your|some)\b[^.!?\n]*\?|just opened|newest|is around the corner|join us|celebrate with|pre-?approved|introductory|you (?:can|could) (?:now )?(?:win|earn|save|enjoy)|save up to)\b|\bpre_approved\b/i, 'news or an invitation'],
  [/\b(?:apply (?:now|today)|talk to (?:us|our (?:team|experts?))|(?:show|give) you a demo|(?:quick|short) (?:call|chat)|webinar|get your (?:\w+ ){0,3}(?:card|loan) (?:in|within))\b/i, 'a sales pitch'],
  [/\b(?:donat(?:e|ion|ions)|fundrais(?:er|ing)|support our (?:cause|campaign|mission))\b/i, 'a request for support'],
  [/\b(?:download (?:it|our app|the app|now)|install (?:our|the) app|in-app only|in our app|joined our community|refer a friend|invite your friends)\b/i, 'a push to use an app'],
  [/\b(?:happy (?:birthday|new year|diwali|holi|eid|christmas|anniversary)|happy_birthday|season['’]?s greetings|merry christmas|we wish you|as we approach the end|looking? forward to (?:continuing to )?serv(?:e|ing) you|valued customer)\b/i, 'a greeting or a thank-you to build the relationship'],
  [/\b(?:repl(?:y|ies)|text|message|write|ping|call|dm)\b(?: (?:here|us|me|back|to this(?: message)?|yes|hi|now))+[^.!?\n]{0,40}\b(?:explain|know more|learn more|find out|more details|get (?:the )?details|tell you|show you|interested|discover)\b|\b(?:i|we)['’]?(?:ll| will| can) (?:explain|tell you more|show you how)\b|\breach out if (?:i|we) can help\b|\bhelp you discover\b/i, 'a prompt to start a conversation'],
  [/\bapologi[sz]e\b[\s\S]*\b(?:deposited|added|given you)\b[\s\S]{0,30}\bto your (?:account|wallet)\b/i, 'a goodwill credit'],
]
/**
 * What ties a message to something the customer has or asked for, which is what Meta wants from utility text. Variables do not
 * count: a reviewer sees only the fixed words and one example. Each entry is what the report says it found.
 */
const THING: [string, string][] = [
  ['order|parcel|package|shipment|delivery|consignment|courier|purchase|item|return|replacement|exchange|pickup', 'an order or delivery'],
  ['payment|invoice|bill|receipt|refund|transaction|transfer|payout|disbursement|settlement|instal+ment|emi|dues?|autopay|mandate|sip|salary|payslip|fees?|premium|tax', 'a payment'],
  ['account|balance|statement|portfolio|investments?|folio|holdings?|card|wallet|profile|plan|subscription|membership|policy|warranty|password|pin|sim|connection|deposit|limit', 'an account or plan'],
  ['appointment|booking|reservation|table|visit|consultation|slot|meeting|session|class|exam|interview|flight|train|bus|trip|ride|journey|ticket|seat|room|stay|check-?in|cab|driver|technician|boarding pass|test results?|lab results?|report|prescription', 'a booking or visit'],
  ['request|complaint|case|claim|application|loan|documents?|kyc|verification|registration|enrol+ment|admission|certificate|opt-?in|opt-?out|enquiry|inquiry|query|call with|service', 'a request or application'],
  ['child|son|daughter|ward|student|vehicle|car|device|phone|meter|property|flat', 'something the customer has'],
]
const ANCHORS: [RegExp, string][] = [
  ...THING.flatMap(([words, found]): [RegExp, string][] => [
    // "your last order", "your monthly payment". A few words may stand between.
    [new RegExp(`\\byour\\b(?: [\\w-]+| …){0,3} (?:${words})s?\\b`, 'i'), found],
    // "order {{1}}", "invoice no. {{1}}"
    [new RegExp(`\\b(?:${words})s?(?: (?:id|no\\.?|number|ref(?:erence)?))?:? ?#? ?…`, 'i'), found],
  ]),
  [/\byou (?:ordered|bought|purchased|booked|requested|paid|applied|registered|subscribed|enrolled|chatted with us|called us|asked)\b|\bas (?:you )?requested\b/i, 'something the customer did'],
  [/\b(?:confirming|confirmed) (?:your )?opt-?(?:in|out)\b|\bno longer receive messages\b/i, 'an opt-in'],
  [/\b(?:(?:privacy policy|terms(?: of (?:use|service))?|(?:phone )?number|address|working hours|branch)\b[^.!?\n]{0,30}\b(?:updated|changed|moved)|(?:updated|changed|moved) our\b)/i, 'a change to the service'],
  [/\b(?:alert in your area|remain indoors|evacuat\w+|(?:health|state of) emergency|emergency|support services for|outage|disruption|halted|recalled|recall notice|vaccin\w*|to vote on|voter|power cut|water supply)\b/i, 'a safety or service notice'],
]
/** The checks read English. Another script or language code means that they cannot judge the wording. */
export const readsEnglish = (language: unknown, words: string) => {
  const letters = words.replace(VARIABLE, ' ').match(/\p{L}/gu) ?? []
  const latin = letters.filter(letter => /\p{Script=Latin}/u.test(letter)).length
  return /^en(?:_|$)/i.test(String(language ?? 'en')) && latin >= letters.length / 2
}
const ONE_TIME_CODE = /\b(?:otp|one[- ]time (?:password|passcode|pin|code)|verification code|login code|security code|authentication code)\b/i
const SENDS_CODE = /(?:\{\{[^{}]*\}\}\s+is\s+(?:your|the)\b|\b(?:code|otp|password|passcode|pin)\b[^.!?\n]{0,25}(?:is|:)\s*\*?\{\{)/i
export const sendsCode = (text: string) => ONE_TIME_CODE.test(text) && SENDS_CODE.test(text)

/** "Special offer" is a promotion. "We offer support" and "offer letter" are not. */
const withoutHarmless = (text: string) => text.replace(/\b(?:job |your )?offer letters?\b/gi, '').replace(/\b(?:no|without any|not an?) (?:offers?|discounts?|promotions?)\b/gi, '').replace(/\bwe offer\b/gi, '').replace(/\b(?:sale|gift) (?:deed|invoice|agreement)\b/gi, '')
export const promotions = (text: string) => { const clean = withoutHarmless(text); return PROMOTION.filter(([pattern]) => pattern.test(clean)).map(([, reason]) => reason) }
/** An account manager is a person who sells, not the customer's account. */
export const things = (text: string) => { const fixed = text.replace(/\b(?:account|relationship) manager\b/gi, '').replace(VARIABLE, '…').replace(/[*_~`]/g, '').replace(/[ \t]+/g, ' '); return [...new Set(ANCHORS.filter(([pattern]) => pattern.test(fixed)).map(([, name]) => name))] }

/** The parts of a message that can be judged, or removed, on their own. The text between them is kept, so joining gives the message back. */
const pieces = (text: string) => text.split(/(?<=[.!?…])(\s+)|(\n+)|(\s+[-–—|•]\s+)|(?<=\S)(:\s+)(?=\S)/u).filter(part => part !== undefined)
export const segments = (text: string): string[] => pieces(text).map(part => part.trim()).filter(part => /[\p{L}\p{N}{]/u.test(part))
export function tokens(text: string): string[] {
  return (text.toLowerCase().replace(/[’‘]/g, "'")
    .replace(/\{\{[^{}]*\}\}/g, ' xvar ').replace(/https?:\/\/\S+|www\.\S+/g, ' xurl ')
    .replace(/(?:\brs\.?|\binr|₹|\$|€|£|\busd|\baed)\s*(?=xvar|\d)/g, ' xmoney ').replace(/(?:\d[\d,.]*|xvar)\s*%/g, ' xpercent ')
    .replace(/\d[\d,.:]*/g, ' xnum ').replace(/\p{Extended_Pictographic}+/gu, ' xemoji ').replace(/!+/g, ' xbang ').replace(/\?+/g, ' xask ')
    .match(/[a-z]+(?:'[a-z]+)?/g) ?? [])
}
export function features(text: string): string[] {
  const found = new Set<string>()
  for (const part of segments(withoutHarmless(text))) {
    const words = tokens(part)
    words.forEach((word, i) => { found.add(word); if (i) found.add(`${words[i - 1]} ${word}`) })
  }
  for (const reason of promotions(text)) found.add(`#${reason}`)
  for (const thing of things(text)) found.add(`@${thing}`)
  return [...found]
}

let table: Map<string, number> | undefined
const weights = () => table ??= new Map(WEIGHTS.split(';').flatMap(group => { const at = group.indexOf(':'); return group.slice(at + 1).split(',').map((word): [string, number] => [word.replace('~', ', '), Number(group.slice(0, at)) / 100]) }))

/** These also appear in real utility messages, so they count for less. Meta treats a message with any other kind as marketing. */
const WEAK = ['a push to use an app', 'a greeting or a thank-you to build the relationship']
/** "after" is the space or mark that follows, so that all parts together are the message. */
export interface Part { text: string; after: string; leans: 'marketing' | 'utility' | 'neutral' }
export interface Reading {
  /** The estimated chance, from 0 to 100, that Meta files the message as marketing. */
  chance: number
  parts: Part[]
  /** The fixed words say too little to tell what the message is about. */
  vague: boolean
}
const FILLER = /^(?:hi|hello|hey|dear|there|sir|madam|team|the|a|an|is|are|of|for|to|and|you|your|we|our|us|this|here|it|in|on|at|xvar|xnum|xemoji|xbang|xask|xmoney|xpercent|xurl|update|message|news|info|information|details?|notice|note|new|important|urgent|please|thanks?|good|something|today|time|sensitive|regards|congratulations|reply|reminder|act|soon|check|customer|user|member|see|click|below|tap|link|more)$/

/** Meta lists these as utility, whatever words surround them. */
const DOCUMENTED = ['an opt-in', 'a change to the service', 'a safety or service notice']
/** Meta's reviewer sees fixed words and examples, so a text of variables and filler says nothing. */
const isVague = (text: string) => !things(text).length && new Set(tokens(text).filter(word => !FILLER.test(word))).size < 2

export function readMessage(text: string): Reading {
  const known = weights()
  const sum = (words: string[]) => words.reduce((total, word) => total + (known.get(word) ?? 0), 0)
  const found = promotions(text)
  const vague = isVague(text)
  let chance = 1 / (1 + Math.exp(-(BIAS / 100 + sum(features(text)) - (!found.length && things(text).length ? 0.4 : 0))))
  if (found.length) chance = Math.max(chance, found.some(reason => !WEAK.includes(reason)) ? 0.85 : 0.6)
  else if (things(text).some(thing => DOCUMENTED.includes(thing))) chance = Math.min(chance, 0.2)
  if (vague) chance = Math.max(chance, 0.75)
  const parts: Part[] = []
  pieces(text).forEach((part, i) => {
    // Every second piece is what stood between two parts.
    if (i % 2) { if (parts.length) parts[parts.length - 1].after += part; return }
    if (!/[\p{L}\p{N}{]/u.test(part)) { if (parts.length) parts[parts.length - 1].after += part; return }
    const lean = sum(features(part)), clear = promotions(part).length > 0
    parts.push({ text: part.trim(), after: '', leans: clear || lean > 0.9 ? 'marketing' : lean < -0.9 ? 'utility' : 'neutral' })
  })
  return { chance: Math.min(99, Math.max(1, Math.round(chance * 100))), parts, vague }
}
