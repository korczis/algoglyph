// What a plate takes from its reader (korczis/algoglyph#69): the shape of a record of
// catalogue/inputs.json and the words the page and the README say it in. The records are derived
// by running every plate (test/support/inputs.ts, `npm run inputs`), never typed; what an input
// does to the picture is the one part no run can say, and the entry's `interaction` says it.
// No imports: Node runs this file as it is (scripts/lib/inputs.mjs, scripts/build-readme.mjs).

/** The inputs a plate may take on its picture or from a device, in the order they are said. */
export const INPUT_KINDS = ['press', 'drag', 'orbit', 'move', 'keys', 'gamepad', 'microphone', 'camera', 'arm'] as const;
export type InputKind = typeof INPUT_KINDS[number];
export type ControlKind = 'range' | 'select' | 'toggle';
export interface Control { key: string; label: string; kind: ControlKind }

/** A setting an input needs: the parameters to set, and the same in the controls' own words. */
export interface Setting { set: Record<string, string | number | boolean>; says: string }

export interface Inputs {
  /** Its run publishes a chart, or its own code can: the page keeps the charts' column free. */
  chart?: true;
  /** The controls beside the picture; left out of the page's bundle, where the plate's code has them. */
  controls?: Control[];
  /** The inputs the plate answers. */
  takes: InputKind[];
  /** The keys it keeps from the page while it has them, by KeyboardEvent.code. */
  keys?: string[];
  /** The declared data input (ADR 0010) a camera frame fills. */
  camera?: string;
  /** An input that only some settings answer, with the first such setting. */
  at?: Partial<Record<InputKind, Setting>>;
  /** Inputs that answer only once the run has gone on. */
  later?: InputKind[];
  /** Where a handle too small for the first look was caught, as shares of the picture. */
  handle?: Partial<Record<InputKind, [number, number]>>;
}

/** The words where the reader's pointer is a finger: up and down is the page's own there (src/core/touch.ts), and a key needs a keyboard. */
const KEYBOARD = 'a connected keyboard';
const BY_TOUCH: Partial<Record<InputKind, string>> = {
  press: 'tap the picture', drag: 'drag sideways across the picture', orbit: 'drag sideways to turn the view, pinch to zoom', move: 'touch the picture',
  keys: KEYBOARD,
};
/** An entry's own sentence that says for a mouse what the line derived for the orbit says for a finger. */
export const spoken = (interaction: string): boolean => /^drag to orbit, scroll to zoom\.$/i.test(interaction.trim());

/** One thing a plate takes, as a reader is told it. */
export interface Said { kind: InputKind | 'none' | 'data'; label: string; text: string }

const INPUT_LABELS: Record<InputKind, [string, string]> = {
  press: ['Press', 'click or tap the picture'],
  drag: ['Drag', 'drag across the picture'],
  orbit: ['Orbit', 'drag to turn the view, scroll to zoom'],
  move: ['Pointer', 'move the pointer over the picture'],
  keys: ['Keys', ''],
  gamepad: ['Gamepad', 'a connected gamepad'],
  microphone: ['Microphone', 'sound, after the browser asks you'],
  camera: ['Camera', 'one frame, after the browser asks you'],
  arm: ['Live camera', 'your arm, from your press until you stop it'],
};

const KEY_NAMES: Record<string, string> = {
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Slash: '/', Period: '.', Comma: ',', Minus: '-', Equal: '=',
};
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Keys by the names on them, the four arrows as one. */
export function keyNames(codes: string[]): string {
  const arrows = ARROWS.every((a) => codes.includes(a));
  const rest = codes.filter((c) => !arrows || !ARROWS.includes(c)).map((c) => KEY_NAMES[c] ?? c.replace(/^(Key|Digit)/, ''));
  return [...(arrows ? ['the arrows'] : []), ...rest].join(', ');
}

/**
 * What a plate takes besides its controls and the toolbar every plate has, one line per input, and
 * one line saying so when its picture and the devices give it nothing. `data` is the titles of the
 * reader's own data its entry declares (ADR 0010); `touch`: the reader has a finger, not a mouse.
 */
export function saidInputs(i: Inputs, data: string[] = [], touch = false): Said[] {
  const on: Said[] = INPUT_KINDS.filter((k) => i.takes.includes(k)).map((kind) => {
    const [label, words] = INPUT_LABELS[kind];
    const when = [i.at?.[kind] ? `with ${i.at[kind].says}` : '', i.later?.includes(kind) ? 'once the run has gone on' : ''].filter(Boolean);
    return { kind, label, text: [(touch && BY_TOUCH[kind]) || words, ...(kind === 'keys' ? [keyNames(i.keys ?? [])] : []), ...when].filter(Boolean).join(', ') };
  });
  const none: Said = { kind: 'none', label: 'Picture', text: 'takes no pointer, key, microphone or camera: its controls and the toolbar drive it' };
  return [...(on.length ? on : [none]), ...(data.length ? [{ kind: 'data' as const, label: 'Your data', text: data.join(', ') }] : [])];
}

/** The same in one short line, for a list of plates. */
export function shortInputs(i: Inputs, data: string[] = []): string {
  const n = i.controls?.length ?? 0;
  const said = saidInputs(i, data).map((s) => (s.kind === 'none' ? 'no input on the picture' : s.label.toLowerCase()));
  return [...said, `${n} ${n === 1 ? 'control' : 'controls'}`].join(', ');
}
