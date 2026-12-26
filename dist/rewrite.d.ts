import { type Draft, type Report } from './index.ts';
export interface Suggestion {
    template: Draft;
    /** What was changed, one plain sentence each. */
    changes: string[];
    report: Report;
}
/** Turns the details of a finished message into variables, with the details as their examples. */
export declare function valuesToVariables(text: string): {
    text: string;
    examples: Record<string, string>;
};
export interface Topic {
    id: string;
    label: string;
    draft: Pick<Draft, 'name' | 'body' | 'examples'>;
}
/** Starting points for a message that does not say what it is about. */
export declare const TOPICS: Topic[];
/**
 * Returns a repaired version, or null when there is nothing to change or nothing useful to offer.
 * The meaning of the message is never invented: parts are removed, moved out of variables or corrected.
 */
export declare function suggest(input: Draft): Suggestion | null;
