// The CRC package against implementations that share no step with it: zlib's crc32, and a register
// that is shifted one message bit at a time with no zeros appended.
import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import cases from '../cases.json';
import { ints, runChecked } from '../../../test/support/package';

type Input = { message: number[]; width: number; poly: number; init: number; reflect: boolean; final_xor: number };
type Result = { check: number; remainder: number; steps: number; xors: number; quotient: number[] };
const crc = async (input: Input) => (await runChecked('crc-division', input)) as unknown as Result;
const ZLIB = { width: 32, poly: 0x04c11db7, init: 0xffffffff, reflect: true, final_xor: 0xffffffff };
const CRC16 = { width: 16, poly: 0x1021, init: 0xffff, reflect: false, final_xor: 0 };

/** The usual register form: the message bit meets the bit that leaves. */
function byRegister({ message, width, poly, init }: Input): number {
  const mask = (1n << BigInt(width)) - 1n;
  let r = BigInt(init);
  for (const byte of message) {
    for (let k = 7; k >= 0; k--) {
      const out = Number(r >> BigInt(width - 1)) ^ ((byte >> k) & 1);
      r = ((r << 1n) & mask) ^ (out ? BigInt(poly) : 0n);
    }
  }
  return Number(r);
}

describe('crc-division (algorithm.rhai)', () => {
  it('gives the published check values', async () => {
    for (const c of cases.cases) expect((await crc(c.input)).check, c.id).toBe(c.expect.check);
  });

  it('agrees with zlib on messages of every length up to 40 bytes', async () => {
    for (let n = 0; n <= 40; n++) {
      const message = ints(n, 256, n + 1);
      expect((await crc({ ...ZLIB, message })).check, `${n} bytes`).toBe(crc32(Buffer.from(message)));
    }
  });

  it('agrees with the shifted register at every width', async () => {
    for (let width = 3; width <= 32; width++) {
      const [p, i] = ints(2, 2 ** Math.min(width, 31), width);
      const input = { message: ints(9, 256, width), width, poly: p | 1, init: i, reflect: false, final_xor: 0 };
      expect((await crc(input)).check, `width ${width}`).toBe(byRegister(input));
    }
  });

  it('sees every single flipped bit, and misses an error the generator divides', async () => {
    const message = ints(6, 256, 5);
    const sent = (await crc({ ...CRC16, message })).check;
    for (let bit = 0; bit < 48; bit++) {
      const hit = message.map((b, i) => (i === bit >> 3 ? b ^ (128 >> (bit & 7)) : b));
      expect((await crc({ ...CRC16, message: hit })).check, `bit ${bit}`).not.toBe(sent);
    }
    // the generator itself, 1 0001 0000 0010 0001, laid over the last three bytes
    const unseen = message.map((b, i) => b ^ [0, 0, 0, 0x01, 0x10, 0x21][i]);
    expect((await crc({ ...CRC16, message: unseen })).check).toBe(sent);
  });

  it('refuses a generator wider than the register and a value that is not a byte', async () => {
    await expect(crc({ ...CRC16, message: [1], poly: 65536 })).rejects.toThrow(/below 2\^width/);
    await expect(crc({ ...CRC16, message: [256] })).rejects.toThrow(/a byte is 0 to 255/);
    await expect(crc({ ...CRC16, message: [1], width: 33 })).rejects.toThrow(/out_of_range/);
  });
});
