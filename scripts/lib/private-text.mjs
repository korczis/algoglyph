// What a public page may not hold, by its form: an address of the owner's network, a folder of a person's
// machine, a service's unit. Only general forms stand here. A private name is never written into a check,
// and a finding names the line and the kind, never the value: the log of CI is public too.
// Used by test/public-tree-no-address.test.ts (every tracked file, the addresses) and by records.mjs
// (every document that gets a page, all of it).

// RFC 1918 (10/8, 172.16/12, 192.168/16) and the shared range 100.64/10 that tailnets use
const PRIVATE_IPV4 = /(?<![\d.])(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}(?![\d.]*\d)/;
const TAILNET_HOST = /[a-z0-9-]\.ts\.net\b/i; // a host, not the suffix named in prose
const MDNS_HOST = /(?<![\w.-])[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.local\b(?![-.\w])/i; // a host, not a file such as .envrc.local
export const ADDRESSES = [['private IPv4', PRIVATE_IPV4], ['tailnet host', TAILNET_HOST], ['mDNS host', MDNS_HOST]];

export const PLACES = [
  ['home folder', /(?<![\w.])\/(?:home|Users)\/[\w.-]/],
  // ~/.config and ~/.local/share are where a program keeps its files on anyone's machine
  ['folder under ~', /(?<![\w~])~\/(?!\.(?:config|local\/share)\b)[\w.*]/],
  ['service unit', /\bactions\.runner\.[\w-]|(?<![\w./-])[\w@-]+\.(?:service|timer|plist)\b/],
];

/** Each line of a text that holds one of `kinds`, as `<line>: <kind>`; the value is not returned. */
export const privateLines = (text, kinds = [...ADDRESSES, ...PLACES]) => text.split('\n').flatMap((line, i) => kinds.filter(([, re]) => re.test(line)).map(([kind]) => `${i + 1}: ${kind}`));
