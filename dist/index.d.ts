/**
 * Checks WhatsApp message templates against Meta's documented rules before they are submitted.
 * Pure and offline: no network, no tokens, no dependencies.
 */
import { type Part } from './category.ts';
import { type Level, type RuleId } from './rules.ts';
export { type Part } from './category.ts';
export { suggest, TOPICS, valuesToVariables, type Suggestion, type Topic } from './rewrite.ts';
export { LIMITS, RULES, SOURCES, type Level, type Rule, type RuleId } from './rules.ts';
export interface Button {
    type: string;
    text?: string;
    url?: string;
    phone_number?: string;
    example?: string | string[];
    otp_type?: string;
}
export interface Component {
    type: string;
    format?: string;
    text?: string;
    example?: Record<string, unknown>;
    buttons?: Button[];
    cards?: {
        components: Component[];
    }[];
    limited_time_offer?: {
        text?: string;
        has_expiration?: boolean;
    };
    add_security_recommendation?: boolean;
    code_expiration_minutes?: number;
}
/** The body of Meta's "create template" request, which is also what the "list templates" request returns. */
export interface Template {
    name?: string;
    language?: string;
    category?: string;
    parameter_format?: string;
    components?: Component[];
}
export interface Problem {
    id: RuleId;
    level: Level;
    /** The part of the template, such as "Body" or "Button 2". */
    where: string;
    message: string;
    /** What to do about it. */
    fix: string;
    source: string;
}
export interface Report {
    name: string;
    language: string;
    /** "fix": Meta's rules are broken. "check": a reviewer may object. "ready": nothing found. */
    verdict: 'fix' | 'check' | 'ready';
    problems: Problem[];
    category: {
        chosen: string;
        likely: string;
        reasons: string[];
        /** The estimated chance, from 0 to 100, that Meta files it as marketing. Null when the wording cannot be judged. */
        marketing: number | null;
        /** The message in parts, with the direction in which each one pushes the category. */
        parts: Part[];
    };
    counts: {
        body: number;
        bodyLimit: number;
        header: number;
        footer: number;
        variables: number;
        buttons: number;
    };
}
/** Each different variable, in the order in which it first appears. */
export declare const variablesIn: (text?: string) => string[];
/** A shorter way to write a template, for people and assistants who do not want Meta's component list. */
export interface Draft {
    name?: string;
    language?: string;
    category?: string;
    header?: string;
    body?: string;
    footer?: string;
    buttons?: Button[];
    /** Example values by variable name, for example { "1": "Asha" }. */
    examples?: Record<string, string>;
}
/** Turns the short form into the component list that Meta's API expects. */
export declare function toTemplate(draft: Draft): Template;
/** The short form of a template, or null when it has parts that the short form cannot hold, such as media, cards or offers. */
export declare function toDraft(template: Template): Draft | null;
export declare class InputError extends Error {
}
/** Accepts one template, a list, Meta's { data: [...] } reply, or the short form with header, body, footer and buttons. */
export declare function readTemplates(input: unknown): Template[];
/** Below the first number the message is almost always utility, and from the second one almost always marketing. docs/CATEGORY.md has the counts. */
export declare const UNSURE = 30, PROBABLE = 75;
export declare function checkTemplate(template: Template): Report;
/** Checks a whole file, including templates that repeat each other's text. */
export declare function checkTemplates(input: unknown): Report[];
/** Checks several files as one set, because Meta compares a new template with all the others in the account. */
export declare function checkFiles(files: {
    file: string;
    input: unknown;
}[]): {
    file: string;
    reports: Report[];
}[];
