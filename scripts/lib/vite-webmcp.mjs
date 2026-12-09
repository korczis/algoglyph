// WebMCP's origin-trial token (config/webmcp.yaml, ADR 0016) as the page carries it: one
// <meta http-equiv="origin-trial"> in index.html's head when a token is configured, nothing when
// it is empty. A malformed file fails the build and names its error.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export const WEBMCP_CONFIG = 'config/webmcp.yaml';

/** The configured token ('' for none); errors name the file and what is wrong. */
export function loadWebmcp(root) {
  const file = join(root, WEBMCP_CONFIG);
  const errors = [];
  let doc;
  try {
    doc = parse(readFileSync(file, 'utf8'));
  } catch (e) {
    return { errors: [`${WEBMCP_CONFIG}: ${e.message}`], token: '', file };
  }
  if (doc?.version !== 1) errors.push(`${WEBMCP_CONFIG}: version must be 1`);
  const token = doc?.origin_trial_token ?? '';
  if (typeof token !== 'string') errors.push(`${WEBMCP_CONFIG}: origin_trial_token must be a string`);
  else if (token && !/^[A-Za-z0-9+/]+={0,2}$/.test(token)) errors.push(`${WEBMCP_CONFIG}: origin_trial_token is not a base64 token`);
  return { errors, token: typeof token === 'string' ? token : '', file };
}

/** The head tag for `token`, or none. */
export function originTrialTags(token) {
  return token ? [{ tag: 'meta', attrs: { 'http-equiv': 'origin-trial', content: token }, injectTo: 'head-prepend' }] : [];
}

export function webmcp() {
  let root = process.cwd();
  return {
    name: 'algoglyph-webmcp',
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml() {
      const { errors, token } = loadWebmcp(root);
      if (errors.length) throw new Error(`webmcp: ${errors.join('; ')}`);
      return originTrialTags(token);
    },
  };
}
