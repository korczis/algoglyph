import type { HtmlTagDescriptor, Plugin } from 'vite';

export declare const WEBMCP_CONFIG: string;
/** The origin-trial token of config/webmcp.yaml ('' for none) and what is wrong with the file. */
export declare function loadWebmcp(root: string): { errors: string[]; token: string; file: string };
/** The `<meta http-equiv="origin-trial">` tag for a token, or none for ''. */
export declare function originTrialTags(token: string): HtmlTagDescriptor[];
/** The Vite plugin writing the token into index.html (scripts/lib/vite-webmcp.mjs). */
export declare function webmcp(): Plugin;
