/** The checks read English. Another script or language code means that they cannot judge the wording. */
export declare const readsEnglish: (language: unknown, words: string) => boolean;
export declare const sendsCode: (text: string) => boolean;
export declare const promotions: (text: string) => string[];
/** An account manager is a person who sells, not the customer's account. */
export declare const things: (text: string) => string[];
export declare const segments: (text: string) => string[];
export declare function tokens(text: string): string[];
export declare function features(text: string): string[];
/** "after" is the space or mark that follows, so that all parts together are the message. */
export interface Part {
    text: string;
    after: string;
    leans: 'marketing' | 'utility' | 'neutral';
}
export interface Reading {
    /** The estimated chance, from 0 to 100, that Meta files the message as marketing. */
    chance: number;
    parts: Part[];
    /** The fixed words say too little to tell what the message is about. */
    vague: boolean;
}
export declare function readMessage(text: string): Reading;
