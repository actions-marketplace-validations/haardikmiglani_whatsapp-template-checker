/** Every check, its default level and the Meta page it comes from. */
export type Level = 'error' | 'warning' | 'note';
export interface Rule {
    level: Level;
    title: string;
    source: string;
}
export declare const SOURCES: {
    readonly overview: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview";
    readonly components: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components";
    readonly review: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review";
    readonly category: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization";
    readonly carousel: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/media-card-carousel-templates";
    readonly offer: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/limited-time-offer-templates";
    readonly authentication: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/authentication-templates/authentication-templates";
};
/** Limits as Meta documents them. Checked on 25 December 2026. */
export declare const LIMITS: {
    readonly name: 512;
    readonly header: 60;
    readonly body: 1024;
    readonly footer: 60;
    readonly buttons: 10;
    readonly buttonText: 25;
    readonly url: 2000;
    readonly phone: 20;
    readonly copyCode: 20;
    readonly cardBody: 160;
    readonly cardButtons: 2;
    readonly cardsMin: 2;
    readonly cardsMax: 10;
    readonly offerText: 16;
    readonly offerBody: 600;
    readonly offerCode: 15;
    readonly codeMinutes: 90;
};
/** How many of each button one template can have. */
export declare const MOST: Record<string, number>;
export declare const RULES: {
    NAME: Rule;
    LANGUAGE: Rule;
    CATEGORY: Rule;
    COMPONENT: Rule;
    BODY_MISSING: Rule;
    BODY_LENGTH: Rule;
    HEADER_LENGTH: Rule;
    HEADER_FORMAT: Rule;
    HEADER_VARIABLES: Rule;
    HEADER_MARKDOWN: Rule;
    FOOTER_LENGTH: Rule;
    VARIABLE_BRACES: Rule;
    VARIABLE_NAME: Rule;
    VARIABLE_ORDER: Rule;
    VARIABLE_MIXED: Rule;
    VARIABLE_EDGE: Rule;
    EXAMPLE_MISSING: Rule;
    BUTTON_COUNT: Rule;
    BUTTON_TEXT: Rule;
    BUTTON_ORDER: Rule;
    BUTTON_URL: Rule;
    BUTTON_PHONE: Rule;
    BUTTON_CODE: Rule;
    CAROUSEL: Rule;
    OFFER: Rule;
    AUTHENTICATION: Rule;
    DUPLICATE: Rule;
    FOOTER_VARIABLES: Rule;
    VARIABLE_DENSITY: Rule;
    SENSITIVE_DATA: Rule;
    THREAT: Rule;
    LOOKS_MARKETING: Rule;
    CATEGORY_UNSURE: Rule;
    LOOKS_UNCLEAR: Rule;
    LOOKS_AUTHENTICATION: Rule;
    CATEGORY_NOT_CHECKED: {
        level: "note";
        title: string;
        source: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization";
    };
    LOOKS_UTILITY: {
        level: "note";
        title: string;
        source: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization";
    };
    DESKTOP_HIDDEN: {
        level: "note";
        title: string;
        source: "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components";
    };
};
export type RuleId = keyof typeof RULES;
