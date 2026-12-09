// WebMCP's origin-trial token (config/webmcp.yaml, ADR 0016) as the page carries it: one
// <meta http-equiv="origin-trial"> in index.html's head when a token is configured, nothing when
// it is empty; and the browsers that run the trial, written into the page where it says
// @WEBMCP_TRIAL@ (so no version is typed into index.html). A malformed file fails the build and
// names its error.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export const WEBMCP_CONFIG = 'config/webmcp.yaml';
/** The placeholder in index.html the trial's browsers replace. */
export const TRIAL_PLACEHOLDER = '@WEBMCP_TRIAL@';

/** The configured token ('' for none) and trial browsers; errors name the file and what is wrong. */
export function loadWebmcp(root) {
  const file = join(root, WEBMCP_CONFIG);
  const errors = [];
  let doc;
  try {
    doc = parse(readFileSync(file, 'utf8'));
  } catch (e) {
    return { errors: [`${WEBMCP_CONFIG}: ${e.message}`], token: '', trial: [], file };
  }
  if (doc?.version !== 1) errors.push(`${WEBMCP_CONFIG}: version must be 1`);
  const token = doc?.origin_trial_token ?? '';
  if (typeof token !== 'string') errors.push(`${WEBMCP_CONFIG}: origin_trial_token must be a string`);
  else if (token && !/^[A-Za-z0-9+/]+={0,2}$/.test(token)) errors.push(`${WEBMCP_CONFIG}: origin_trial_token is not a base64 token`);
  const trial = Array.isArray(doc?.trial) ? doc.trial : [];
  if (!trial.length) errors.push(`${WEBMCP_CONFIG}: trial must list at least one browser`);
  trial.forEach((t, i) => {
    if (typeof t?.browser !== 'string' || !t.browser) errors.push(`${WEBMCP_CONFIG}: trial[${i}].browser must be a name`);
    if (!Number.isInteger(t?.from) || t.from < 1) errors.push(`${WEBMCP_CONFIG}: trial[${i}].from must be a major version`);
  });
  return { errors, token: typeof token === 'string' ? token : '', trial, file };
}

/** The trial's browsers as the page says them: 'Chrome 149 and later and Edge 150 and later'. */
export function trialText(trial) {
  return trial.map((t) => `${t.browser} ${t.from} and later`).join(' and ');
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
    transformIndexHtml(html) {
      const { errors, token, trial } = loadWebmcp(root);
      if (errors.length) throw new Error(`webmcp: ${errors.join('; ')}`);
      return { html: html.replaceAll(TRIAL_PLACEHOLDER, trialText(trial)), tags: originTrialTags(token) };
    },
  };
}
