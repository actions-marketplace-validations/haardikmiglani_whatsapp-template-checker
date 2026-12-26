/** Every check, its default level and the Meta page it comes from. */
export type Level = 'error' | 'warning' | 'note'
export interface Rule { level: Level; title: string; source: string }

const DOCS = 'https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/'
export const SOURCES = {
  overview: `${DOCS}overview`,
  components: `${DOCS}components`,
  review: `${DOCS}template-review`,
  category: `${DOCS}template-categorization`,
  carousel: `${DOCS}marketing-templates/media-card-carousel-templates`,
  offer: `${DOCS}marketing-templates/limited-time-offer-templates`,
  authentication: `${DOCS}authentication-templates/authentication-templates`,
} as const

/** Limits as Meta documents them. Checked on 25 December 2026. */
export const LIMITS = {
  name: 512, header: 60, body: 1024, footer: 60, buttons: 10, buttonText: 25, url: 2000, phone: 20, copyCode: 20,
  cardBody: 160, cardButtons: 2, cardsMin: 2, cardsMax: 10, offerText: 16, offerBody: 600, offerCode: 15, codeMinutes: 90,
} as const

/** How many of each button one template can have. */
export const MOST: Record<string, number> = { QUICK_REPLY: 10, URL: 2, PHONE_NUMBER: 1, COPY_CODE: 1 }

const error = (title: string, source: string): Rule => ({ level: 'error', title, source })
const warning = (title: string, source: string): Rule => ({ level: 'warning', title, source })

export const RULES = {
  // The API refuses these, or the reviewer rejects them for their format.
  NAME: error('Template name', SOURCES.overview),
  LANGUAGE: error('Language code', SOURCES.overview),
  CATEGORY: error('Category', SOURCES.overview),
  COMPONENT: error('Unknown or repeated part', SOURCES.components),
  BODY_MISSING: error('No body', SOURCES.components),
  BODY_LENGTH: error('Body too long', SOURCES.components),
  HEADER_LENGTH: error('Header too long', SOURCES.components),
  HEADER_FORMAT: error('Header type', SOURCES.components),
  HEADER_VARIABLES: error('Variables in the header', SOURCES.components),
  HEADER_MARKDOWN: error('Formatting marks in the header', SOURCES.components),
  FOOTER_LENGTH: error('Footer too long', SOURCES.components),
  VARIABLE_BRACES: error('Broken variable', SOURCES.review),
  VARIABLE_NAME: error('Variable name', SOURCES.review),
  VARIABLE_ORDER: error('Variable numbers', SOURCES.review),
  VARIABLE_MIXED: error('Numbers and names mixed', SOURCES.overview),
  VARIABLE_EDGE: error('Variable at the start or end', SOURCES.review),
  EXAMPLE_MISSING: error('No example value', SOURCES.review),
  BUTTON_COUNT: error('Too many buttons', SOURCES.components),
  BUTTON_TEXT: error('Button label', SOURCES.components),
  BUTTON_ORDER: error('Button order', SOURCES.components),
  BUTTON_URL: error('Button link', SOURCES.components),
  BUTTON_PHONE: error('Button phone number', SOURCES.components),
  BUTTON_CODE: error('Copy-code button', SOURCES.components),
  CAROUSEL: error('Carousel cards', SOURCES.carousel),
  OFFER: error('Limited-time offer', SOURCES.offer),
  AUTHENTICATION: error('Authentication template', SOURCES.authentication),
  DUPLICATE: error('Same text as another template', SOURCES.review),
  // A reviewer or Meta's classifier decides these. The wording is a hint, not proof.
  // Meta's components page says that the footer is plain text. Its utility page says that variables work.
  FOOTER_VARIABLES: warning('Variables in the footer', SOURCES.components),
  VARIABLE_DENSITY: warning('Too many variables for the text', SOURCES.review),
  SENSITIVE_DATA: warning('Asks for sensitive details', SOURCES.review),
  THREAT: warning('Threatening wording', SOURCES.review),
  LOOKS_MARKETING: warning('Reads like marketing', SOURCES.category),
  CATEGORY_UNSURE: warning('Could be utility or marketing', SOURCES.category),
  LOOKS_UNCLEAR: warning('Purpose is unclear', SOURCES.category),
  LOOKS_AUTHENTICATION: warning('Sends a one-time code', SOURCES.category),
  // Allowed, but good to know. Notes never change the verdict.
  CATEGORY_NOT_CHECKED: { level: 'note', title: 'Category wording not checked', source: SOURCES.category },
  LOOKS_UTILITY: { level: 'note', title: 'Reads like utility', source: SOURCES.category },
  DESKTOP_HIDDEN: { level: 'note', title: 'Not shown on WhatsApp desktop', source: SOURCES.components },
} satisfies Record<string, Rule>

export type RuleId = keyof typeof RULES
