import type { HtmlTagDescriptor, Plugin } from 'vite';

export declare const WEBMCP_CONFIG: string;
/** The placeholder in index.html that the trial's browsers replace. */
export declare const TRIAL_PLACEHOLDER: string;
/** A browser that runs the WebMCP origin trial, from its first major version. */
export interface TrialBrowser { browser: string; from: number }
/** The origin-trial token of config/webmcp.yaml ('' for none), the trial's browsers, and what is
 * wrong with the file. */
export declare function loadWebmcp(root: string): { errors: string[]; token: string; trial: TrialBrowser[]; file: string };
/** The trial's browsers as the page says them: 'Chrome 149 and later and Edge 150 and later'. */
export declare function trialText(trial: TrialBrowser[]): string;
/** The `<meta http-equiv="origin-trial">` tag for a token, or none for ''. */
export declare function originTrialTags(token: string): HtmlTagDescriptor[];
/** The Vite plugin writing the token into index.html (scripts/lib/vite-webmcp.mjs). */
export declare function webmcp(): Plugin;
