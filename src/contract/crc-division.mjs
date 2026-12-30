// The crc-division entries of the contract registries (ADR 0032): the independent judge of
// algorithms/crc-division/algorithm.rhai. The check value comes from a table of 256 remainders, a
// byte at a time over BigInt, and the quotient is multiplied out as one BigInt product over GF(2);
// neither divides bit by bit as the package does, and its check() is never called. Discovered by
// src/contract/modules.generated.mjs (npm run contract).
import { judgeWith } from './_judge.mjs';

/** The most bytes the package takes (meta().params). */
export const MAX_BYTES = 256;

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isField = (v, w) => isInt(v) && v >= 0 && v < 2 ** w;

/** The low w bits of v in reverse order. */
export function reversed(v, w) {
  return BigInt(`0b${[...v.toString(2).padStart(w, '0')].reverse().join('')}`);
}

/** The remainder of one byte times x^w, for each of the 256 bytes. The register is at least 8 bits wide here. */
function table(poly, W) {
  const top = 1n << BigInt(W - 1);
  const mask = (1n << BigInt(W)) - 1n;
  return Array.from({ length: 256 }, (_, b) => {
    let r = BigInt(b) << BigInt(W - 8);
    for (let k = 0; k < 8; k++) r = r & top ? ((r << 1n) ^ poly) & mask : (r << 1n) & mask;
    return r;
  });
}

/** The check value by the byte-wise table method; a register under 8 bits is worked shifted up to 8. */
export function crcByTable({ message, width, poly, init, reflect, final_xor }) {
  const W = Math.max(width, 8);
  const up = BigInt(W - width);
  const T = table(BigInt(poly) << up, W);
  const mask = (1n << BigInt(W)) - 1n;
  let r = BigInt(init) << up;
  for (const byte of message) {
    const b = reflect ? reversed(byte, 8) : BigInt(byte);
    r = ((r << 8n) & mask) ^ T[Number((r >> BigInt(W - 8)) ^ b)];
  }
  r >>= up;
  return Number((reflect ? reversed(r, width) : r) ^ BigInt(final_xor));
}

/** The dividend as one number: the message bits, w zeros, and init over the first w bits. */
export function dividend({ message, width, init, reflect }) {
  let d = 0n;
  for (const byte of message) d = (d << 8n) | (reflect ? reversed(byte, 8) : BigInt(byte));
  return (d << BigInt(width)) ^ (BigInt(init) << BigInt(8 * message.length));
}

/** The product of a list of quotient bits and a generator over GF(2). */
export function product(quotient, generator) {
  let p = 0n;
  for (const bit of quotient) p = (p << 1n) ^ (bit ? generator : 0n);
  return p;
}

export const VALIDATORS = {
  'crc-message-bytes': {
    title: 'message is at most 256 bytes, each 0 to 255',
    check(input) {
      const m = input?.message;
      if (!Array.isArray(m) || m.length > MAX_BYTES) return `message must be a list of at most ${MAX_BYTES} bytes`;
      const i = m.findIndex((b) => !isInt(b) || b < 0 || b > 255);
      return i < 0 ? null : `message[${i}] is not a byte`;
    },
  },
  'crc-model-fits-width': {
    title: 'width is 3 to 32, and poly, init and final_xor are below 2^width with poly at least 1',
    check(input) {
      const w = input?.width;
      if (!isInt(w) || w < 3 || w > 32) return 'width must be an integer from 3 to 32';
      for (const f of ['poly', 'init', 'final_xor']) if (!isField(input[f], w)) return `${f} must be an integer below 2^${w}`;
      if (input.poly < 1) return 'poly must be at least 1';
      return typeof input.reflect === 'boolean' ? null : 'reflect must be true or false';
    },
  },
};

export const PROPERTIES = {
  'crc-matches-table-method': {
    title: 'the check value is the one a table of 256 remainders gives, a byte at a time',
    check(input, out) {
      const want = crcByTable(input);
      return out.check === want ? null : `check is ${out.check}, the table method says ${want}`;
    },
  },
  'crc-quotient-multiplies-back': {
    title: 'quotient times generator plus remainder is the dividend, with the remainder below 2^w',
    check(input, out) {
      const { width: w } = input;
      if (!Array.isArray(out.quotient) || out.quotient.length !== 8 * input.message.length) return 'the quotient has not one bit for each message bit';
      if (out.quotient.some((b) => b !== 0 && b !== 1)) return 'the quotient holds something other than bits';
      if (!isField(out.remainder, w)) return `remainder ${out.remainder} is not below 2^${w}`;
      const back = product(out.quotient, (1n << BigInt(w)) | BigInt(input.poly)) ^ BigInt(out.remainder);
      return back === dividend(input) ? null : 'the product plus the remainder is not the dividend';
    },
  },
  'crc-check-from-remainder': {
    title: 'the check value is the remainder, reversed where the model reflects, XORed with final_xor',
    check(input, out) {
      if (!isField(out.remainder, input.width)) return `remainder ${out.remainder} is not below 2^${input.width}`;
      const r = BigInt(out.remainder);
      const want = Number((input.reflect ? reversed(r, input.width) : r) ^ BigInt(input.final_xor));
      return out.check === want ? null : `check is ${out.check}, the remainder gives ${want}`;
    },
  },
  'crc-work-counted': {
    title: 'one step per message bit, and w + 1 bit XORs for each quotient bit that is 1',
    check(input, out) {
      const steps = 8 * input.message.length;
      const xors = (out.quotient ?? []).filter((b) => b === 1).length * (input.width + 1);
      return out.steps === steps && out.xors === xors ? null : `${out.steps} steps and ${out.xors} XORs, expected ${steps} and ${xors}`;
    },
  },
};

const inputError = (input) => Object.values(VALIDATORS).map((v) => v.check(input)).find(Boolean) ?? null;

export const ORACLES = {
  'crc-division-reference': {
    title: 'the byte-wise table method for the check value and one BigInt product over GF(2) for the quotient, both written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the table method, else why not. */
    caseError(c) {
      const bad = inputError(c?.input);
      if (bad) return bad;
      const want = crcByTable(c.input);
      return c.expect?.check === want ? null : `expects check ${c.expect?.check}, the table method says ${want}`;
    },
    matchesCase(c, out) {
      return out.check === c.expect.check ? null : `check ${out.check}, expected ${c.expect.check}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, check: c.expect.check + 1 } }; },
  },
};

export const ADAPTERS = {
  'crc-quotient-bits': {
    title: 'one step of the division per frame, with its leading bit, from the quotient the script itself emitted',
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((lead, i) => {
        if (lead !== 0 && lead !== 1) throw new Error(`trace step ${i + 1}: ${JSON.stringify(lead)} is not a bit`);
        return { step: i + 1, lead };
      });
    },
  },
};
