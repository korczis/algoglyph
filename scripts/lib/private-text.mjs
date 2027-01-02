// What a public page may not hold, by its form: an address of the owner's network, a folder of a person's
// machine, a service's unit. Only general forms stand here. A private name is never written into a check,
// and a finding names the line and the kind, never the value: the log of CI is public too.
// A line is read as written and as a browser reads it, with %2F and &#47; decoded.
// Used by test/public-tree-no-address.test.ts (every tracked file, the addresses), by records.mjs (every
// document that gets a page) and by vite-papers.mjs (the text of every picture such a page shows).

// RFC 1918 (10/8, 172.16/12, 192.168/16), the shared range 100.64/10 that tailnets use, and link-local
// 169.254/16. A version number is no address, and the ranges themselves are the standards' own words.
const PRIVATE_IPV4 = /(?<![\d.]|\bv(?:er(?:sion|ze)?)?\.?\s*)(?!(?:10\.0\.0\.0\/8|172\.16\.0\.0\/12|192\.168\.0\.0\/16|100\.64\.0\.0\/10|169\.254\.0\.0\/16)(?!\d))(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168|169\.254|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}(?![\d.]*\d)/i;
// unique local fd00::/8 and link-local fe80::/10, not the ranges themselves
const PRIVATE_IPV6 = /(?<![\w:])(?!fd00:{2}\/8|fe80:{2}\/10)(?:fd[0-9a-f]{2}|fe[89ab][0-9a-f])(?::[0-9a-f]{0,4}){2,8}(?![\w:])/i;
// broadcast, all zeros and the block kept for documentation (RFC 7042) are nobody's card
const MAC = /(?<![\w:-])(?!ff[:-]ff[:-]ff|00[:-]00[:-]00[:-]00|00[:-]00[:-]5e[:-]00[:-]53)[0-9a-f]{2}([:-])(?:[0-9a-f]{2}\1){4}[0-9a-f]{2}(?![\w-]|:\w)/i;
const TAILNET_HOST = /[a-z0-9-]\.ts\.net\b/i; // a host, not the suffix named in prose
// what code calls a field of its own: `state.local` is no host and `this.timer` no unit, unless an address says so
const FIELD = '(?:this|self|state|store|storage|session|settings|performance|window|scope|context|config|options|props)';
const MDNS_HOST = new RegExp(String.raw`(?<![\w.-])(?!(?<!\/\/|@|\bssh )${FIELD}\.local\b(?!:\d))[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.local\b(?!-|\.\w)`, 'i'); // a host, not a file such as .envrc.local
export const ADDRESSES = [['private IPv4', PRIVATE_IPV4], ['private IPv6', PRIVATE_IPV6], ['MAC address', MAC], ['tailnet host', TAILNET_HOST], ['mDNS host', MDNS_HOST]];

// where a program keeps its files under anyone's home
const COMMON = String.raw`\.(?:config|local\/share|cache|cargo|rustup|npm|npmrc|gitconfig|profile|bashrc|zshrc)\b`;
export const PLACES = [
  ['home folder', /(?<![\w.])(?:\/var)?\/(?:home|Users)\/[\w.-]|(?<![\w.])\/root\/|\b[a-z]:[\\/]{1,2}Users[\\/]{1,2}[\w.-]/i],
  ['folder of a machine', /(?<![\w.])\/(?:private\/(?:tmp|var)|Volumes)\/[\w.-]/],
  ['folder under ~', new RegExp(String.raw`(?<![\w~])(?:~|\$HOME|\$\{HOME\})\/(?!${COMMON})[\w.*]|(?<![\w~/.)\]])~[a-z_][\w-]*\/[a-z.]`, 'i')],
  ['service unit', new RegExp(String.raw`\bactions\.runner\.[\w-]|(?<![\w./-])(?!${FIELD}\.)[\w@-]+\.(?:service|timer|plist)\b`)],
];

const ENTITIES = { sol: '/', bsol: '\\', period: '.', colon: ':', tilde: '~', dollar: '$', commat: '@', lowbar: '_', hyphen: '-', amp: '&' };
const point = (n) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ');
/** A line with its percent and character references read, twice: a link in an attribute is written both ways. */
const decoded = (line) => {
  let s = line;
  for (let i = 0; i < 2 && /%[0-9a-f]{2}|&#?\w+;/i.test(s); i++) {
    s = s.replace(/&#x([0-9a-f]{1,6});/gi, (_, n) => point(parseInt(n, 16))).replace(/&#(\d{1,7});/g, (_, n) => point(Number(n)))
      .replace(/&(\w+);/g, (m, n) => ENTITIES[n.toLowerCase()] ?? m).replace(/%([2-7][0-9a-f])/gi, (_, n) => point(parseInt(n, 16)));
  }
  return s;
};

/** Each line of a text that holds one of `kinds`, as `<line>: <kind>`; the value is not returned. */
export const privateLines = (text, kinds = [...ADDRESSES, ...PLACES]) => text.split('\n').flatMap((line, i) => {
  const read = decoded(line);
  return kinds.filter(([, re]) => re.test(line) || (read !== line && re.test(read))).map(([kind]) => `${i + 1}: ${kind}`);
});

/** The lines of an SVG, its shapes left out: the numbers of a path run together like an address. */
export const privateDrawing = (svg) => privateLines(svg.replace(/\s(?:d|points|transform|viewBox|values|keyTimes|stroke-dasharray)=("[^"]*"|'[^']*')/g, (m) => m.replace(/[^\n]/g, ' ')));
