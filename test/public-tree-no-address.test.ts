// This repository is public, so its tree names no address of the owner's network (PR #121): no
// private or tailnet IPv4, no tailnet (.ts.net) or mDNS (.local) host, no rendezvous endpoint and
// no host name in the mesh declaration, whose trust keys are labelled by node id only. Every
// lockfile resolves from a public registry, because an install through a machine-local mirror
// writes that mirror's host into the lockfile. A finding is reported by file and line only: the
// CI log is public too, so the value itself is never printed.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

// RFC 1918 (10/8, 172.16/12, 192.168/16) and the shared range 100.64/10 that tailnets use
const PRIVATE_IPV4 = /(?<![\d.])(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}(?![\d.]*\d)/;
const TAILNET_HOST = /[a-z0-9-]\.ts\.net\b/i; // a host, not the suffix named in prose
const MDNS_HOST = /(?<![\w.-])[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.local\b(?![-.\w])/i; // a host, not a file such as .envrc.local
const KINDS: [string, RegExp][] = [['private IPv4', PRIVATE_IPV4], ['tailnet host', TAILNET_HOST], ['mDNS host', MDNS_HOST]];

/** Each line of a text that names an address, as `<line>: <kind>`; the value is not returned. */
export function addressLines(text: string): string[] {
  return text.split('\n').flatMap((line, i) => KINDS.filter(([, re]) => re.test(line)).map(([kind]) => `${i + 1}: ${kind}`));
}

const PUBLIC_SOURCES: Record<string, RegExp> = {
  'package-lock.json': /^https:\/\/registry\.(?:npmjs\.org|yarnpkg\.com)\//,
  'Cargo.lock': /^(?:registry\+https:\/\/github\.com\/rust-lang\/crates\.io-index|sparse\+https:\/\/index\.crates\.io\/|git\+https:\/\/github\.com\/)/,
  'lake-manifest.json': /^https:\/\/github\.com\//,
};

/** The line numbers of a lockfile whose package source is not a public registry. */
export function foreignSources(name: string, text: string): number[] {
  const ok = PUBLIC_SOURCES[name];
  const field = name === 'Cargo.lock' ? /^source = "([^"]*)"/ : name === 'package-lock.json' ? /"resolved": "([^"]*)"/ : /"url": "([^"]*)"/;
  return text.split('\n').flatMap((line, i) => {
    const m = line.match(field);
    return m && !ok.test(m[1]) ? [i + 1] : [];
  });
}

/** What the mesh declaration publishes beyond keys labelled by node id. */
export function meshFindings(text: string): string[] {
  const doc = parse(text);
  const found: string[] = [];
  if ((doc?.rendezvous?.endpoints ?? []).length) found.push('rendezvous.endpoints is not empty');
  const allow: string[] = doc?.trust?.allow ?? [];
  const keyLines = text.split('\n').filter((l) => allow.some((k) => l.includes(k)));
  for (const l of keyLines) if (!/^\s*- [0-9a-f]{64}\s+# node [0-9a-f]{8}\s*$/.test(l)) found.push('a trust key is labelled by more than its node id');
  return found;
}

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);

describe('the public tree names no address', () => {
  it('no tracked text file names a private IPv4, a tailnet host or an mDNS host', () => {
    const findings = tracked.flatMap((file) => {
      let buf: Buffer;
      try { buf = readFileSync(file); } catch { return []; } // listed but deleted in the working tree
      if (buf.includes(0)) return []; // binary
      return addressLines(buf.toString('utf8')).map((l) => `${file}:${l}`);
    });
    expect(findings).toEqual([]);
  });

  it('the mesh declaration lists keys only: no rendezvous endpoint, each key labelled by its node id', () => {
    const text = readFileSync('.ai/repo/mesh/mesh.yaml', 'utf8');
    expect(meshFindings(text)).toEqual([]);
    expect(parse(text).trust.allow.length).toBeGreaterThan(0);
  });

  it('every lockfile resolves from a public registry', () => {
    const locks = tracked.filter((f) => Object.keys(PUBLIC_SOURCES).includes(f.split('/').pop() as string));
    expect(locks).toContain('package-lock.json');
    expect(locks).toContain('Cargo.lock');
    const findings = locks.flatMap((f) => foreignSources(f.split('/').pop() as string, readFileSync(f, 'utf8')).map((l) => `${f}:${l}`));
    expect(findings).toEqual([]);
  });
});

describe('negative control: each check refuses a planted address', () => {
  // built at run time, so this file itself names no address for the scan above to find
  const ip = (...parts: number[]) => parts.join('.');
  const key = 'ab'.repeat(32);

  it('refuses private and tailnet IPv4, tailnet and mDNS hosts, and passes public or look-alike text', () => {
    for (const planted of [ip(192, 168, 1, 20), ip(10, 0, 0, 7), ip(172, 20, 3, 4), ip(100, 101, 102, 103), `http://${ip(100, 64, 0, 1)}:8791`])
      expect(addressLines(`endpoint ${planted}`)).toEqual(['1: private IPv4']);
    expect(addressLines(`ok\nhost box.tail1234.ts${'.'}net`)).toEqual(['2: tailnet host']);
    expect(addressLines(`names no (.ts${'.'}net) or (.local) host`)).toEqual([]);
    expect(addressLines(`ssh box${'.'}local`)).toEqual(['1: mDNS host']);
    expect(addressLines(`http://node-2.lan${'.'}local:8791`)).toEqual(['1: mDNS host']);
    for (const fine of [ip(8, 8, 8, 8), ip(100, 1, 2, 3), ip(172, 32, 0, 1), ip(127, 0, 0, 1), 'version 1.10.0.12.3', 'the .envrc.local file', 'settings.local.json', 'window.localStorage'])
      expect(addressLines(fine)).toEqual([]);
  });

  it('refuses a lockfile entry from a private mirror', () => {
    const mirror = `http://${ip(100, 90, 1, 2)}:4873/vite/-/vite-1.0.0.tgz`;
    expect(foreignSources('package-lock.json', `{\n  "resolved": "https://registry.npmjs.org/a/-/a-1.tgz",\n  "resolved": "${mirror}"\n}`)).toEqual([3]);
    expect(foreignSources('package-lock.json', '"resolved": "https://registry.yarnpkg.com/a/-/a-1.tgz"')).toEqual([]);
    expect(foreignSources('Cargo.lock', 'source = "registry+https://github.com/rust-lang/crates.io-index"\nsource = "registry+https://mirror.example/index"')).toEqual([2]);
    expect(foreignSources('lake-manifest.json', '"url": "https://github.com/leanprover/std4"\n"url": "https://git.example/x"')).toEqual([2]);
  });

  it('refuses a mesh declaration with an endpoint or a host name beside a key', () => {
    const decl = (endpoints: string, label: string) => `rendezvous:\n  endpoints: ${endpoints}\ntrust:\n  allow:\n    - ${key}  # ${label}\n`;
    expect(meshFindings(decl('[]', 'node 641bdb94'))).toEqual([]);
    expect(meshFindings(decl(`[http://${ip(192, 168, 0, 9)}:8791]`, 'node 641bdb94'))).toEqual(['rendezvous.endpoints is not empty']);
    expect(meshFindings(decl('[]', 'node 641bdb94 workstation'))).toEqual(['a trust key is labelled by more than its node id']);
  });
});
