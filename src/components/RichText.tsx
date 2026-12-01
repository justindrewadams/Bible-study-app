/**
 * The writing box for notes, pages and lesson steps: formatting shows as you type (no "#", ">" or "**" on
 * screen), with one row of buttons. Underneath, the note is still saved as the same simple text
 * (lib/noteFormat.ts), so everything that reads notes works as before.
 *
 * Built on Tiptap (MIT licence), loaded only when someone opens a note to write.
 */
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Extension } from '@tiptap/core';
import Placeholder from '@tiptap/extension-placeholder';
import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { fromDoc, toDoc, type PMNode } from '../lib/noteFormat';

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

/** Tab stays a way to leave the box (notes keep one list level, so it doesn't indent lists). */
const NoTabIndent = Extension.create({
  name: 'noTabIndent',
  addKeyboardShortcuts() {
    return { Tab: () => false, 'Shift-Tab': () => false };
  },
});

/** a document's shape, ignoring details notes don't store (to see whether the box shows more than is saved) */
function shape(n: PMNode): string {
  const level = n.type === 'heading' ? `${n.attrs?.level}` : '';
  const marks = (n.marks ?? []).map((m) => m.type).sort().join('+');
  return `${n.type}${level}${marks ? `[${marks}]` : ''}${n.text ?? ''}(${(n.content ?? []).map(shape).join(',')})`;
}

function Tools({ editor, end }: { editor: Editor; end?: React.ReactNode }) {
  const btn = (label: React.ReactNode, title: string, on: boolean, run: () => void) => (
    <button
      type="button"
      className={on ? 'on' : undefined}
      title={title}
      aria-label={title}
      aria-pressed={on}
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
      NoTabIndent,
    ],
    content: toDoc(value),
    editorProps: {
      attributes: { class: `note-text rt-area${small ? ' small' : ''}`, 'aria-label': ariaLabel, role: 'textbox', 'aria-multiline': 'true' },
      // plain text with the simple marks in it (an old note, an email) is pasted formatted, not with the marks showing
      handlePaste: (_view, event) => {
        const data = event.clipboardData;
        const text = data?.getData('text/plain') ?? '';
        if (!edRef.current || data?.getData('text/html') || !/^(#{1,3}\s|\s*[-*•]\s|\s*\d{1,3}[.)]\s|>)|\*\*[^*\n]+\*\*/m.test(text)) return false;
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
        editor.chain().focus().insertContent(toDoc(text).content ?? []).run();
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
