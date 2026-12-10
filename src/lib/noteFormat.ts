/**
 * Notes are saved as plain text with a few simple marks (see NoteText.tsx):
 *   **bold**   *italic*   ++underline++   {+1|larger} / {-1|smaller} (sizes -2…+2)   # Heading   ## Smaller heading   - bullet   1. numbered   > quote
 *   "  - sub-point" (two spaces per level: an outline)   [[John 3:16-17 | ESV]] (a live verse, below)
 * The writing box (RichText.tsx) shows them formatted instead, so nobody types or sees the marks. These two
 * functions turn the saved text into the writing box's document and back. Nothing about how notes are
 * saved changes, so downloads, sharing and the licensed-text check work on the same text as before.
 */

export interface PMNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: PMNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

// ------------------------------------------------------------------------------- shared with every reader

/** how deep an outline goes (a sixth level is kept at the fifth) */
export const MAX_LIST_DEPTH = 5;

/** one list line: "- point", "1. point", indented two spaces per level */
export interface ListLine {
  depth: number;
  ordered: boolean;
  text: string;
}
export interface OutlineItem {
  text: string;
  children: OutlineList[];
}
export interface OutlineList {
  ordered: boolean;
  items: OutlineItem[];
}

export function listLine(line: string): ListLine | null {
  const m = /^([ \t]*)(?:([-*•])|\d{1,3}[.)])\s+(.*)$/.exec(line);
  if (!m) return null;
  const indent = m[1].replace(/\t/g, '  ').length;
  return { depth: Math.min(MAX_LIST_DEPTH, Math.floor(indent / 2)), ordered: !m[2], text: m[3] };
}

/**
 * Consecutive list lines as an outline. A line is never more than one level below the one before it, and a
 * change between bullets and numbers starts a new list at that level.
 */
export function outline(lines: ListLine[]): OutlineList[] {
  const top: OutlineList[] = [];
  let open: OutlineList[] = []; // the list open at each level
  for (const l of lines) {
    const d = Math.min(l.depth, open.length);
    open = open.slice(0, d + 1);
    let list = open[d];
    if (!list || list.ordered !== l.ordered) {
      list = { ordered: l.ordered, items: [] };
      if (d === 0) top.push(list);
      else open[d - 1].items[open[d - 1].items.length - 1].children.push(list);
      open[d] = list;
    }
    list.items.push({ text: l.text, children: [] });
  }
  return top;
}

/**
 * A live verse: the note keeps only the reference and the translation, on a line of its own, e.g.
 * "[[John 3:16-17 | ESV]]". The wording is fetched each time the note is shown (LiveVerse.tsx), so a
 * licensed translation's text is never saved, only displayed under its publisher's terms.
 */
export interface LiveVerseRef {
  ref: string;
  code: string;
}
export function liveVerseLine(line: string): LiveVerseRef | null {
  const m = /^\[\[\s*([^|\]\n]+?)\s*\|\s*([A-Za-z0-9-]+)\s*\]\]$/.exec(line.trim());
  return m ? { ref: m[1], code: m[2] } : null;
}
export const liveVerseText = (v: LiveVerseRef) => `[[${v.ref} | ${v.code}]]`;

/**
 * Text sizes: five steps, normal in the middle. A size is saved as {-2|…}, {-1|…}, {+1|…} or {+2|…}; how big each
 * step looks is set once, in styles.css (.ts-m2 … .ts-p2) and TEXT_SIZE_SCALE for downloads.
 */
export const TEXT_SIZE_MIN = -2;
export const TEXT_SIZE_MAX = 2;
export const textSizeLevel = (n: number) => (Number.isFinite(n) ? Math.max(TEXT_SIZE_MIN, Math.min(TEXT_SIZE_MAX, Math.round(n))) : 0);
/** each step's size against normal text */
export const TEXT_SIZE_SCALE: Record<number, number> = { [-2]: 0.75, [-1]: 0.875, 0: 1, 1: 1.25, 2: 1.5 };
/** the class that draws a size step ("ts-p1") */
export const textSizeClass = (n: number) => `ts-${n < 0 ? 'm' : 'p'}${Math.abs(n)}`;

// ------------------------------------------------------------------------------- saved text → document

type Mark = 'bold' | 'italic' | 'underline' | { size: number };
const markNode = (m: Mark) => (typeof m === 'string' ? { type: m } : { type: 'textSize', attrs: { level: m.size } });

/** bold, italic (with * or _), underline (++words++), text size ({+1|words}), the same rules the note view uses */
const INLINE = /\*\*(.+?)\*\*|(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])|(?<![_\w])_(?!\s)(.+?)(?<!\s)_(?![_\w])|(?<![+\w])\+\+(?!\s)(.+?)(?<!\s)\+\+(?![+\w])|\{([+-][12])\|([^{}\n]+?)\}/g;

function inlineNodes(text: string, marks: Mark[] = []): PMNode[] {
  const out: PMNode[] = [];
  const push = (t: string) => {
    if (!t) return;
    out.push(marks.length ? { type: 'text', text: t, marks: marks.map(markNode) } : { type: 'text', text: t });
  };
  let last = 0;
  for (const m of text.matchAll(new RegExp(INLINE.source, 'g'))) {
    push(text.slice(last, m.index));
    if (m[1] != null) out.push(...inlineNodes(m[1], marks.includes('bold') ? marks : [...marks, 'bold']));
    else if (m[4] != null) out.push(...inlineNodes(m[4], marks.includes('underline') ? marks : [...marks, 'underline']));
    // the innermost size wins: {+1|a {+2|b}} isn't written, but read sensibly
    else if (m[5] != null) out.push(...inlineNodes(m[6], [...marks.filter((x) => typeof x === 'string'), { size: Number(m[5]) }]));
    else out.push(...inlineNodes(m[2] ?? m[3], marks.includes('italic') ? marks : [...marks, 'italic']));
    last = m.index! + m[0].length;
  }
  push(text.slice(last));
  return out;
}

/** lines joined by line breaks, inside one paragraph */
function para(lines: string[]): PMNode {
  const content: PMNode[] = [];
  lines.forEach((l, i) => {
    if (i) content.push({ type: 'hardBreak' });
    content.push(...inlineNodes(l));
  });
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
}

function listNode(l: OutlineList): PMNode {
  return {
    type: l.ordered ? 'orderedList' : 'bulletList',
    content: l.items.map((it) => ({ type: 'listItem', content: [para([it.text]), ...it.children.map(listNode)] })),
  };
}

export function toDoc(text: string): PMNode {
  const blocks: PMNode[] = [];
  let lines: string[] = [];
  let list: ListLine[] = [];
  let quote: string[] = [];
  const flush = () => {
    if (lines.length) blocks.push(para(lines));
    lines = [];
    for (const l of outline(list)) blocks.push(listNode(l));
    list = [];
    if (quote.length) {
      // a blank "> " line starts a new paragraph inside the quote
      const paras: string[][] = [[]];
      for (const q of quote) q.trim() ? paras[paras.length - 1].push(q) : paras.push([]);
      blocks.push({ type: 'blockquote', content: paras.filter((p) => p.length).map(para) });
    }
    quote = [];
  };
  for (const raw of (text ?? '').split('\n')) {
    const line = raw.replace(/\s+$/, '');
    let m: RegExpExecArray | null;
    let li: ListLine | null;
    let lv: LiveVerseRef | null;
    if (!line.trim()) flush();
    else if ((lv = liveVerseLine(line))) {
      flush();
      blocks.push({ type: 'liveVerse', attrs: { ...lv } });
    } else if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) {
      flush();
      blocks.push({ type: 'heading', attrs: { level: m[1].length === 1 ? 1 : 2 }, content: inlineNodes(m[2]) });
    } else if ((li = listLine(line))) {
      if (lines.length || quote.length) flush();
      list.push(li);
    } else if ((m = /^>\s?(.*)$/.exec(line))) {
      if (lines.length || list.length) flush();
      quote.push(m[1]);
    } else {
      if (list.length || quote.length) flush();
      lines.push(line);
    }
  }
  flush();
  return { type: 'doc', content: blocks.length ? blocks : [{ type: 'paragraph' }] };
}

// ------------------------------------------------------------------------------- document → saved text

/** one run of text with its marks, ready to write out */
function inlineText(nodes: PMNode[] | undefined): string {
  // merge neighbours with the same marks, so "**a****b**" never happens
  const runs: { text: string; b: boolean; i: boolean; u: boolean; s: number }[] = [];
  for (const n of nodes ?? []) {
    if (n.type === 'hardBreak') {
      runs.push({ text: '\n', b: false, i: false, u: false, s: 0 });
      continue;
    }
    if (n.type !== 'text' || !n.text) continue;
    const b = !!n.marks?.some((m) => m.type === 'bold');
    const i = !!n.marks?.some((m) => m.type === 'italic');
    const u = !!n.marks?.some((m) => m.type === 'underline');
    const s = textSizeLevel(Number(n.marks?.find((m) => m.type === 'textSize')?.attrs?.level ?? 0));
    const prev = runs[runs.length - 1];
    if (prev && prev.b === b && prev.i === i && prev.u === u && prev.s === s && prev.text !== '\n') prev.text += n.text;
    else runs.push({ text: n.text, b, i, u, s });
  }
  // spaces stay outside the marks (the note view needs "*word*", not "* word*")
  const wrapIn = (text: string, mark: string, close = mark) => {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
    return m[2] ? `${m[1]}${mark}${m[2]}${close}${m[3]}` : text;
  };
  const italics = (rs: typeof runs, mark: string) => {
    let out = '';
    for (let k = 0; k < rs.length; ) {
      if (!rs[k].i) {
        out += rs[k++].text;
        continue;
      }
      let t = '';
      while (k < rs.length && rs[k].i) t += rs[k++].text;
      out += wrapIn(t, mark);
    }
    return out;
  };
  // a bold stretch is written once, with any italic inside it marked with _
  const boldItalic = (rs: typeof runs) => {
    let out = '';
    for (let k = 0; k < rs.length; ) {
      const group: typeof runs = [];
      const b = rs[k].b;
      while (k < rs.length && rs[k].b === b) group.push(rs[k++]);
      out += b ? wrapIn(italics(group, '_'), '**') : italics(group, '*');
    }
    return out;
  };
  // an underlined stretch is written once, outside any bold or italic in it: ++**word**++
  const underlined = (rs: typeof runs) => {
    let out = '';
    for (let k = 0; k < rs.length; ) {
      const group: typeof runs = [];
      const u = rs[k].u;
      while (k < rs.length && rs[k].u === u) group.push(rs[k++]);
      out += u ? wrapIn(boldItalic(group), '++') : boldItalic(group);
    }
    return out;
  };
  // a stretch in one size is written once, outside everything else: {+1|++**word**++}
  let out = '';
  for (let k = 0; k < runs.length; ) {
    if (runs[k].text === '\n') {
      out += '\n';
      k++;
      continue;
    }
    const group: typeof runs = [];
    const s = runs[k].s;
    while (k < runs.length && runs[k].s === s && runs[k].text !== '\n') group.push(runs[k++]);
    out += s ? wrapIn(underlined(group), `{${s > 0 ? '+' : ''}${s}|`, '}') : underlined(group);
  }
  return out;
}

/** every paragraph's text inside a node (for list items and quotes), one per entry */
function paragraphs(n: PMNode): string[] {
  const out: string[] = [];
  for (const c of n.content ?? []) {
    if (c.type === 'paragraph' || c.type === 'heading') out.push(inlineText(c.content));
    else if (c.type === 'bulletList' || c.type === 'orderedList') for (const li of c.content ?? []) out.push(...paragraphs(li));
    else out.push(...paragraphs(c));
  }
  return out.filter((t) => t.trim());
}

/** a list as outline lines, each level indented two more spaces */
function listLines(n: PMNode, depth: number, out: string[]) {
  let num = 0;
  for (const li of n.content ?? []) {
    const own = (li.content ?? []).filter((c) => c.type !== 'bulletList' && c.type !== 'orderedList');
    const text = own.flatMap((c) => (c.type === 'paragraph' ? [inlineText(c.content)] : paragraphs(c))).join(' ').replace(/\n/g, ' ').trim();
    if (text) out.push(`${'  '.repeat(Math.min(depth, MAX_LIST_DEPTH))}${n.type === 'orderedList' ? `${++num}.` : '-'} ${text}`);
    // the points under an empty one move up to its level
    for (const sub of li.content ?? []) if (sub.type === 'bulletList' || sub.type === 'orderedList') listLines(sub, text ? depth + 1 : depth, out);
  }
}

export function fromDoc(doc: PMNode): string {
  const out: string[] = [];
  for (const b of doc.content ?? []) {
    switch (b.type) {
      case 'heading': {
        const t = inlineText(b.content).replace(/\n/g, ' ').trim();
        if (t) out.push(`${(b.attrs?.level as number) === 1 ? '#' : '##'} ${t}`);
        break;
      }
      case 'bulletList':
      case 'orderedList': {
        const lines: string[] = [];
        listLines(b, 0, lines);
        if (lines.length) out.push(lines.join('\n'));
        break;
      }
      case 'liveVerse': {
        const ref = String(b.attrs?.ref ?? '').trim();
        const code = String(b.attrs?.code ?? '').trim();
        if (ref && code) out.push(liveVerseText({ ref, code }));
        break;
      }
      case 'blockquote': {
        const ps = paragraphs(b);
        if (ps.length) out.push(ps.map((p) => p.split('\n').map((l) => `> ${l}`.trimEnd()).join('\n')).join('\n>\n'));
        break;
      }
      default: {
        const t = inlineText(b.content).replace(/\s+$/, '');
        if (t.trim()) out.push(t);
      }
    }
  }
  return out.join('\n\n');
}
