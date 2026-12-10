/**
 * The writing box for notes, pages and lesson steps: formatting shows as you type (no "#", ">" or "**" on
 * screen), with one row of buttons. Underneath, the note is still saved as the same simple text
 * (lib/noteFormat.ts), so everything that reads notes works as before.
 *
 * Built on Tiptap (MIT licence), loaded only when someone opens a note to write.
 */
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, type Editor, type NodeViewProps } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Extension, Mark, Node } from '@tiptap/core';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { fromDoc, MAX_LIST_DEPTH, TEXT_SIZE_MAX, TEXT_SIZE_MIN, textSizeClass, textSizeLevel, toDoc, type PMNode } from '../lib/noteFormat';
import LiveVerse from './LiveVerse';

export interface RichTextHandle {
  /** puts saved-format text (e.g. a quoted verse) where the cursor is */
  insert: (text: string) => void;
  focus: () => void;
}

interface Props {
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  ariaLabel: string;
  /** a smaller box (lesson step notes) */
  small?: boolean;
  /** shown at the end of the button row (e.g. "+ Verse text") */
  toolsEnd?: React.ReactNode;
}

/** how many lists the cursor is inside (0: not in a list) */
function listDepth(editor: Editor): number {
  const { $from } = editor.state.selection;
  let n = 0;
  for (let d = $from.depth; d > 0; d--) {
    const name = $from.node(d).type.name;
    if (name === 'bulletList' || name === 'orderedList') n++;
  }
  return n;
}

/** a point can move one level in, under the point above it, down to the outline's deepest level */
const canIndent = (editor: Editor) => listDepth(editor) > 0 && listDepth(editor) <= MAX_LIST_DEPTH && editor.can().sinkListItem('listItem');
const canOutdent = (editor: Editor) => listDepth(editor) > 0 && editor.can().liftListItem('listItem');

/**
 * Outlines: in a list, Tab moves the point in a level and Shift-Tab moves it back out. Anywhere else (and on
 * the first point of a list, which has nothing to go under), Tab stays a way to leave the box.
 */
const OutlineKeys = Extension.create({
  name: 'outlineKeys',
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      Tab: () => {
        if (canIndent(this.editor)) return this.editor.commands.sinkListItem('listItem');
        // already at the deepest level: stay put (the list's own Tab would go one deeper)
        return listDepth(this.editor) > MAX_LIST_DEPTH;
      },
      'Shift-Tab': () => listDepth(this.editor) > 0 && this.editor.commands.liftListItem('listItem'),
    };
  },
});

/** Text size: five steps (-2…+2), normal being no mark at all. Saved as {+1|words} (lib/noteFormat.ts). */
const TextSize = Mark.create({
  name: 'textSize',
  addAttributes() {
    return {
      level: {
        default: 1,
        parseHTML: (el) => textSizeLevel(Number(el.getAttribute('data-size'))),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-size]' }];
  },
  renderHTML({ mark }) {
    const level = textSizeLevel(Number(mark.attrs.level));
    return ['span', { 'data-size': String(level), class: textSizeClass(level) }, 0];
  },
});

/** the size step where the selection starts (or that typing would use), 0 for normal */
function sizeAt(editor: Editor): number {
  return textSizeLevel(Number(editor.getAttributes('textSize').level ?? 0));
}

/** one size step bigger or smaller, for the whole selection (or for what is typed next) */
function stepSize(editor: Editor, by: 1 | -1) {
  const next = textSizeLevel(sizeAt(editor) + by);
  const c = editor.chain().focus();
  (next === 0 ? c.unsetMark('textSize') : c.setMark('textSize', { level: next })).run();
}

/** "[[John 3:16 | ESV]]": a verse whose wording is fetched when shown, never saved (LiveVerse.tsx) */
function LiveVerseView({ node, deleteNode, selected }: NodeViewProps) {
  return (
    <NodeViewWrapper className={`rt-live-verse${selected ? ' is-selected' : ''}`} data-drag-handle>
      <LiveVerse refText={String(node.attrs.ref)} code={String(node.attrs.code)} />
      <button
        type="button"
        className="rt-live-verse-remove"
        title="Remove this verse"
        aria-label="Remove this verse"
        contentEditable={false}
        onMouseDown={(e) => e.preventDefault()}
        onClick={deleteNode}
      >
        ×
      </button>
    </NodeViewWrapper>
  );
}

const LiveVerseNode = Node.create({
  name: 'liveVerse',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return { ref: { default: '' }, code: { default: '' } };
  },
  parseHTML() {
    return [
      {
        tag: 'div[data-live-verse]',
        getAttrs: (el) => ({ ref: (el as HTMLElement).getAttribute('data-ref') ?? '', code: (el as HTMLElement).getAttribute('data-code') ?? '' }),
      },
    ];
  },
  renderHTML({ node }) {
    // copied out of the box: the reference only, never the wording
    return ['div', { 'data-live-verse': '', 'data-ref': node.attrs.ref, 'data-code': node.attrs.code }, `${node.attrs.ref} (${node.attrs.code})`];
  },
  addNodeView() {
    return ReactNodeViewRenderer(LiveVerseView);
  },
});

/** a document's shape, ignoring details notes don't store (to see whether the box shows more than is saved) */
function shape(n: PMNode): string {
  const level = n.type === 'heading' ? `${n.attrs?.level}` : '';
  const marks = (n.marks ?? []).map((m) => m.type).sort().join('+');
  if (n.type === 'liveVerse') return `liveVerse[${n.attrs?.ref}|${n.attrs?.code}]`;
  return `${n.type}${level}${marks ? `[${marks}]` : ''}${n.text ?? ''}(${(n.content ?? []).map(shape).join(',')})`;
}

/** what the size between the − and + buttons says */
const SIZE_NAMES: Record<number, string> = { [-2]: 'XS', [-1]: 'S', 0: 'M', 1: 'L', 2: 'XL' };

function Tools({ editor, end }: { editor: Editor; end?: React.ReactNode }) {
  const btn = (label: React.ReactNode, title: string, on: boolean, run: () => void, disabled?: boolean) => (
    <button
      type="button"
      className={on ? 'on' : undefined}
      title={title}
      aria-label={title}
      aria-pressed={disabled === undefined ? on : undefined}
      disabled={disabled}
      // keep the cursor in the text while clicking
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      {label}
    </button>
  );
  const c = () => editor.chain().focus();
  return (
    <div className="rt-tools" role="toolbar" aria-label="Formatting">
      {btn(<strong>B</strong>, 'Bold', editor.isActive('bold'), () => c().toggleBold().run())}
      {btn(<em>I</em>, 'Italic', editor.isActive('italic'), () => c().toggleItalic().run())}
      {btn(<span className="rt-u">U</span>, 'Underline', editor.isActive('underline'), () => c().toggleUnderline().run())}
      <span className="rt-sep" aria-hidden />
      {btn(
        <span className="rt-size">
          A<small>−</small>
        </span>,
        'Smaller text',
        false,
        () => stepSize(editor, -1),
        sizeAt(editor) <= TEXT_SIZE_MIN,
      )}
      <span className="rt-size-now" aria-live="polite" title="Text size">
        {SIZE_NAMES[sizeAt(editor)]}
      </span>
      {btn(
        <span className="rt-size">
          A<small>+</small>
        </span>,
        'Larger text',
        false,
        () => stepSize(editor, 1),
        sizeAt(editor) >= TEXT_SIZE_MAX,
      )}
      <span className="rt-sep" aria-hidden />
      {btn(<span className="rt-h1">H</span>, 'Heading', editor.isActive('heading', { level: 1 }), () => c().toggleHeading({ level: 1 }).run())}
      {btn(<span className="rt-h2">H</span>, 'Subheading', editor.isActive('heading', { level: 2 }), () => c().toggleHeading({ level: 2 }).run())}
      <span className="rt-sep" aria-hidden />
      {btn(
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <circle cx="5" cy="7" r="1.6" fill="currentColor" />
          <circle cx="5" cy="12" r="1.6" fill="currentColor" />
          <circle cx="5" cy="17" r="1.6" fill="currentColor" />
          <path d="M9.5 7h10M9.5 12h10M9.5 17h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>,
        'Bullet list',
        editor.isActive('bulletList'),
        () => c().toggleBulletList().run(),
      )}
      {btn(
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <text x="2" y="9.5" fontSize="7.5" fontWeight="700" fill="currentColor" fontFamily="sans-serif">1</text>
          <text x="2" y="19.5" fontSize="7.5" fontWeight="700" fill="currentColor" fontFamily="sans-serif">2</text>
          <path d="M9.5 7h10M9.5 17h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>,
        'Numbered list',
        editor.isActive('orderedList'),
        () => c().toggleOrderedList().run(),
      )}
      {btn(
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <path d="M4 5h16M11 10h9M11 14h9M4 19h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M4 9l3.5 3L4 15z" fill="currentColor" />
        </svg>,
        'Indent (move the point in a level, Tab)',
        false,
        () => c().sinkListItem('listItem').run(),
        !canIndent(editor),
      )}
      {btn(
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <path d="M4 5h16M11 10h9M11 14h9M4 19h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M7.5 9L4 12l3.5 3z" fill="currentColor" />
        </svg>,
        'Outdent (move the point back out, Shift+Tab)',
        false,
        () => c().liftListItem('listItem').run(),
        !canOutdent(editor),
      )}
      {btn(<span className="rt-quote">❝</span>, 'Quote', editor.isActive('blockquote'), () => c().toggleBlockquote().run())}
      {end && <span className="rt-end">{end}</span>}
    </div>
  );
}

const RichText = forwardRef<RichTextHandle, Props>(function RichText({ value, onChange, placeholder, ariaLabel, small, toolsEnd }, ref) {
  // the text this box last sent out: a different value coming in means it was changed elsewhere
  // (a licensed-text swap, the newer copy from another device), so the box shows that instead
  const sent = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const edRef = useRef<Editor | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
        code: false,
        codeBlock: false,
        strike: false,
        horizontalRule: false,
      }),
      Placeholder.configure({ placeholder: placeholder ?? '' }),
      // Ctrl/⌘+U as well as the button; saved as ++words++
      Underline,
      TextSize,
      OutlineKeys,
      LiveVerseNode,
    ],
    content: toDoc(value),
    editorProps: {
      attributes: { class: `note-text rt-area${small ? ' small' : ''}`, 'aria-label': ariaLabel, role: 'textbox', 'aria-multiline': 'true' },
      // plain text with the simple marks in it (an old note, an email) is pasted formatted, not with the marks showing
      handlePaste: (_view, event) => {
        const data = event.clipboardData;
        const text = data?.getData('text/plain') ?? '';
        if (!edRef.current || data?.getData('text/html') || !/^(#{1,3}\s|\s*[-*•]\s|\s*\d{1,3}[.)]\s|>|\[\[)|\*\*[^*\n]+\*\*|\+\+[^+\n]+\+\+|\{[+-][12]\|/m.test(text)) return false;
        edRef.current.chain().focus().insertContent(toDoc(text).content ?? []).run();
        return true;
      },
    },
    // leaving the box: if it holds something notes can't keep (a list inside a quote, say), show what is saved
    onBlur: ({ editor: e }) => {
      const saved = toDoc(sent.current);
      if (shape(e.getJSON() as PMNode) !== shape(saved)) e.commands.setContent(saved, false);
    },
    onUpdate: ({ editor: e }) => {
      const text = fromDoc(e.getJSON() as PMNode);
      if (text === sent.current) return;
      sent.current = text;
      onChangeRef.current(text);
    },
  });

  edRef.current = editor;
  useEffect(() => {
    if (!editor || value === sent.current) return;
    sent.current = value;
    editor.commands.setContent(toDoc(value), false);
  }, [value, editor]);

  useImperativeHandle(
    ref,
    () => ({
      insert: (text: string) => {
        if (!editor) return;
        const content = toDoc(text).content ?? [];
        // in a list or a quote, a verse goes after it (notes can't keep a verse inside a list point)
        const { $from } = editor.state.selection;
        const inside = $from.depth > 1 && ['bulletList', 'orderedList', 'blockquote'].includes($from.node(1).type.name);
        if (inside) editor.chain().focus().insertContentAt($from.after(1), content).run();
        else editor.chain().focus().insertContent(content).run();
      },
      focus: () => editor?.commands.focus(),
    }),
    [editor],
  );

  if (!editor) return <div className={`note-text rt-area rt-loading${small ? ' small' : ''}`} />;
  return (
    <div className="rt">
      <Tools editor={editor} end={toolsEnd} />
      <EditorContent editor={editor} />
    </div>
  );
});

export default RichText;
