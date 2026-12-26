// A document's prose as DOM, from a small, safe subset of Markdown: headings, paragraphs, lists,
// block quotes, fenced code, and inline code, strong, emphasis and links. Everything is built as
// elements with text set as text, so an imported document can carry no markup, script or style;
// a link leads only to http(s) or to a route of this site.
import { h } from '../core/dom';
import { fenceLang } from '../ide/languages';
import { codeBlock } from '../ui/shell';

const LINK = /^(https?:\/\/|#\/)/;

export function inline(text: string): (Node | string)[] {
  const out: (Node | string)[] = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) out.push(h('code', { class: 'px-1 py-0.5 text-sm rounded wrap-anywhere bg-gray-100 dark:bg-gray-700' }, m[1]));
    else if (m[2] !== undefined) out.push(h('strong', { class: 'font-semibold text-gray-900 dark:text-white' }, ...inline(m[2])));
    else if (m[3] !== undefined || m[4] !== undefined) out.push(h('em', {}, ...inline(m[3] ?? m[4])));
    else if (LINK.test(m[6])) out.push(h('a', { href: m[6], class: 'font-medium text-primary-700 underline dark:text-primary-400', ...(m[6].startsWith('http') ? { rel: 'noopener noreferrer', target: '_blank' } : {}) }, ...inline(m[5])));
    else out.push(m[5]);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function prose(md: string): HTMLElement {
  const box = h('div', { class: 'space-y-3 text-gray-700 dark:text-gray-300 max-w-3xl' });
  const lines = md.split('\n');
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = /^(`{3,}|~{3,})/.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith(fence[1])) body.push(lines[i++]);
      i++;
      // a fence is the terminal shell's block (src/ui/shell.ts, ADR 0024), highlighted by its info string
      box.append(codeBlock(body.join('\n'), fenceLang(line.slice(fence[1].length))));
      continue;
    }
    const head = /^(#{3,6})\s+(.*)$/.exec(line);
    if (head) {
      box.append(h(head[1].length === 3 ? 'h3' : 'h4', { class: 'text-lg font-semibold text-gray-900 dark:text-white' }, ...inline(head[2])));
      i++;
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        let item = lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, '');
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i])) item += ` ${lines[i++].trim()}`;
        items.push(item);
      }
      box.append(h(ordered ? 'ol' : 'ul', { class: `${ordered ? 'list-decimal' : 'list-disc'} ps-5 space-y-1` }, ...items.map((t) => h('li', {}, ...inline(t)))));
      continue;
    }
    if (line.startsWith('>')) {
      const q: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) q.push(lines[i++].replace(/^>\s?/, ''));
      box.append(h('blockquote', { class: 'ps-4 border-s-4 border-gray-300 dark:border-gray-600 italic' }, ...inline(q.join(' '))));
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(`{3,}|~{3,}|#{3,6}\s|>|\s*([-*]|\d+\.)\s)/.test(lines[i])) para.push(lines[i++].trim());
    if (!para.length) para.push(lines[i++].trim());
    box.append(h('p', {}, ...inline(para.join(' '))));
  }
  return box;
}
