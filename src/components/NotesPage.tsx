/**
 * The My Content page (#notes): notebooks → folders → pages, all verse notes, your own journeys and lists,
 * and search. (Called "Notes" in the code and the address; the owner renamed the page "My Content".)
 *   #notes              start (on phones: the list of notebooks)
 *   #notes/nb/<id>      a notebook or folder
 *   #notes/page/<id>    a page
 *   #notes/verse        every verse note, in Bible order
 * Computers show the notebooks beside the page; phones show one level at a time.
 */
import { Suspense, useEffect, useMemo, useState } from 'react';
import {
  byPosition,
  deleteNotebook,
  loadNotes,
  noteSpan,
  notebooksOf,
  orderNotebooks,
  pagesIn,
  placeName,
  saveNotebook,
  searchNotes,
  useNotes,
  type Note,
  type NoteDraft,
} from '../lib/notes';
import { bookIndex, spanFromOsis, spanLabel, type Span } from '../lib/refs';
import NoteEditor from './NoteEditor';
import MineEditor from './MineEditor';
import { myLessonNotes, myListNotes, myJourneyNotes, saveNote as saveMine } from '../lib/notes';
import LessonEditor from './LessonEditor';
import { useShares } from '../lib/lessons';
import { PALETTE } from '../lib/mine';
import { LESSONS_ENABLED, MINE_ENABLED } from '../config';
import type { Translation } from '../lib/bible';
import { lazyPart } from '../lib/lazyPart';
import { usePersistentState } from '../lib/usePersistentState';
import NewVerseNote from './NewVerseNote';
import type { ExportTarget } from './ExportDialog';

const ExportDialog = lazyPart(() => import('./ExportDialog'));

interface Props {
  route: string;
  onClose: () => void;
  onOpenRef: (s: Span) => void;
  signedIn: boolean;
  onSignIn: () => void;
  /** follow your own journey / study your own list in the reader */
  onFollowMine: (kind: 'journey' | 'list', noteId: string) => void;
  /** start one of your lessons in the reader */
  onStartLesson: (noteId: string) => void;
  /** the translation being read (offered for printing, and shown when writing a new verse note) */
  translation: Translation;
  esvKey: string;
}

type SectionKey = 'notebooks' | 'lessons' | 'journeys' | 'lists';

const ICONS: Record<string, string> = {
  pencil: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4zM5 17a3 3 0 0 1 3-3h11',
  present: 'M3 4h18M5 4v10h14V4M12 14v3M8 21l4-4 4 4',
  route: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  plus: 'M12 5v14M5 12h14',
  right: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.8-4.8',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
};
function Icon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg className={`ns-icon${className ? ` ${className}` : ''}`} width="18" height="18" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

const go = (h: string) => {
  window.location.hash = h;
};

const pageOrder = (a: Note, b: Note) => (b.date ?? '').localeCompare(a.date ?? '') || b.updatedAt - a.updatedAt;
const when = (n: Note) =>
  n.date ? new Date(n.date + 'T12:00').toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
const snippet = (body: string) =>
  body
    // a live verse shows as its reference: "[[John 3:16 | ESV]]" → "John 3:16 (ESV)"
    .replace(/^\s*\[\[\s*([^|\]\n]+?)\s*\|\s*([A-Za-z0-9-]+)\s*\]\]\s*$/gm, '$1 ($2)')
    .replace(/\{[+-][12]\|([^{}\n]+?)\}/g, '$1')
    .replace(/[*_#>]+|\+\+/g, '')
    .replace(/^\s*(?:[-•]|\d+[.)])\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

export default function NotesPage({ route, onOpenRef, signedIn, onSignIn, onFollowMine, onStartLesson, translation, esvKey }: Props) {
  const [exporting, setExporting] = useState<ExportTarget | null>(null);
  const download = (t: ExportTarget, label = 'Download') => (
    <button className="link-button notes-download small" onClick={() => setExporting(t)}>
      ⤓ {label}
    </button>
  );
  const { shares } = useShares();
  const store = useNotes();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState<NoteDraft | null>(null);
  const [openVerseNote, setOpenVerseNote] = useState<string | null>(null);
  const [openSections, setOpenSections] = usePersistentState<SectionKey[]>('notesSideOpen', []);
  const parts = route.split('/'); // ["#notes", "nb", id]
  const view = parts[1] ?? '';
  const id = parts[2] ?? '';

  useEffect(() => {
    if (signedIn) loadNotes();
  }, [signedIn]);
  const [managing, setManaging] = useState(false);
  useEffect(() => {
    setCreating(null);
    setManaging(false);
  }, [route]);

  const notebook = view === 'nb' ? store.notebooks.find((b) => b.id === id) : undefined;
  const page = view === 'page' ? store.notes.find((n) => n.id === id) : undefined;
  const mine = view === 'journey' || view === 'list' ? store.notes.find((n) => n.id === id && n.kind === view) : undefined;
  const lessonNote = view === 'lesson' ? store.notes.find((n) => n.id === id && n.kind === 'lesson') : undefined;
  const newLesson = async () => {
    try {
      const n = await saveMine({ kind: 'lesson', notebookId: null, title: 'My lesson', summary: '', steps: [], body: '' });
      go(`notes/lesson/${n.id}`);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Couldn’t create it.');
    }
  };
  const newMine = async (kind: 'journey' | 'list') => {
    try {
      const n = await saveMine({
        kind,
        notebookId: null,
        title: kind === 'journey' ? 'My journey' : 'My list',
        color: PALETTE[(myJourneyNotes(store).length + myListNotes(store).length) % PALETTE.length],
        summary: '',
        ...(kind === 'journey' ? { stops: [] } : { items: [] }),
        body: '',
      });
      go(`notes/${kind}/${n.id}`);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Couldn’t create it.');
    }
  };
  const results = useMemo(() => (query.trim() ? searchNotes(query, store) : []), [query, store]);
  const verseNotes = useMemo(
    () =>
      store.notes
        .filter((n) => n.kind === 'verse')
        .sort((a, b) => {
          const x = noteSpan(a);
          const y = noteSpan(b);
          return bookIndex(x?.osis ?? '') - bookIndex(y?.osis ?? '') || (x?.chapter ?? 0) - (y?.chapter ?? 0) || (x?.verse ?? 0) - (y?.verse ?? 0);
        }),
    [store.notes],
  );

  const newNotebook = async (parentId: string | null) => {
    const name = prompt(parentId ? 'Name for the new folder (e.g. 2026, or a series):' : 'Name for the new notebook (e.g. Sunday sermons):');
    if (!name?.trim()) return;
    try {
      const nid = await saveNotebook({ name: name.trim(), parentId });
      go(`notes/nb/${nid}`);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Couldn’t create it.');
    }
  };
  const rename = async (b: { id: string; name: string }) => {
    const name = prompt('New name:', b.name);
    if (!name?.trim() || name.trim() === b.name) return;
    try {
      await saveNotebook({ id: b.id, name: name.trim() });
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Couldn’t rename it.');
    }
  };
  const remove = async (b: { id: string; name: string; parentId: string | null }) => {
    const count = pagesIn(b.id, true, store).length;
    const what = b.parentId ? 'folder' : 'notebook';
    const msg = count
      ? `Delete the ${what} “${b.name}” and the ${count} page${count === 1 ? '' : 's'} in it? This can’t be undone.`
      : `Delete the ${what} “${b.name}”?`;
    if (!confirm(msg)) return;
    try {
      await deleteNotebook(b.id, true);
      go(b.parentId ? `notes/nb/${b.parentId}` : 'notes');
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Couldn’t delete it.');
    }
  };
  const move = async (b: { id: string; parentId: string | null }, d: number) => {
    const sibs = notebooksOf(b.parentId, store.notebooks);
    const i = sibs.findIndex((x) => x.id === b.id);
    const j = i + d;
    if (j < 0 || j >= sibs.length) return;
    const ids = sibs.map((x) => x.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    orderNotebooks(ids).catch(() => {});
  };
  const startPage = (notebookId: string | null) =>
    setCreating({ kind: 'page', notebookId, title: '', date: new Date().toISOString().slice(0, 10), passages: [], body: '' });

  // ------------------------------------------------------------------------------ the sidebar
  // Each section folds to one line (its name and how many it holds), so the sidebar stays short however
  // much is added. Open sections are remembered on this device; the one holding what you're viewing opens.
  const tops = notebooksOf(null, store.notebooks);
  const here: SectionKey | null =
    view === 'nb' || view === 'page' ? 'notebooks' : view === 'lesson' ? 'lessons' : view === 'journey' ? 'journeys' : view === 'list' ? 'lists' : null;
  const isOpen = (k: SectionKey) => openSections.includes(k) || k === here;
  const toggle = (k: SectionKey) => {
    if (k === here && !openSections.includes(k)) return; // it's open because you're in it
    setOpenSections(openSections.includes(k) ? openSections.filter((x) => x !== k) : [...openSections, k]);
  };
  const section = (k: SectionKey, label: string, icon: JSX.Element, count: number, onNew: () => void, newLabel: string, items: JSX.Element | null) => {
    const open = isOpen(k);
    return (
      <div className={`ns-group${open ? ' open' : ''}`} key={k}>
        <div className="ns-sec">
          <button className="ns-sec-btn" onClick={() => toggle(k)} aria-expanded={open}>
            {icon}
            <span className="ns-name">{label}</span>
            <span className="ns-count">{count}</span>
            <Icon name={open ? 'down' : 'right'} className="ns-chev" />
          </button>
          <button className="ns-plus" onClick={onNew} title={newLabel} aria-label={newLabel}>
            <Icon name="plus" />
          </button>
        </div>
        {open && <div className="ns-items">{items}</div>}
      </div>
    );
  };
  const item = (key: string, on: boolean, label: React.ReactNode, count: number | null, onClick: () => void, extra?: { folder?: boolean; color?: string }) => (
    <button
      key={key}
      className={`ns-item${on ? ' on' : ''}${extra?.folder ? ' folder' : ''}`}
      onClick={onClick}
      style={extra?.color ? ({ '--c': extra.color } as React.CSSProperties) : undefined}
    >
      {extra?.color && <span className="mine-dot" aria-hidden />}
      <span className="ns-item-name">{label}</span>
      {count != null && <span className="ns-count">{count}</span>}
    </button>
  );
  const empty = (text: string) => <p className="ns-empty">{text}</p>;
  const lessons = myLessonNotes(store);
  const sidebar = (
    <nav className="notes-side" aria-label="My Content">
      <div className="ns-search">
        <Icon name="search" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search my content"
          aria-label="Search my content"
        />
      </div>
      <div className={`ns-group${view === 'verse' ? ' here' : ''}`}>
        <div className={`ns-sec${view === 'verse' && id !== 'new' ? ' on' : ''}`}>
          <button className="ns-sec-btn" onClick={() => go('notes/verse')}>
            <Icon name="pencil" />
            <span className="ns-name">Verse notes</span>
            <span className="ns-count">{verseNotes.length}</span>
            <span className="ns-chev" aria-hidden />
          </button>
          <button className="ns-plus" onClick={() => go('notes/verse/new')} title="New verse note" aria-label="New verse note">
            <Icon name="plus" />
          </button>
        </div>
      </div>
      {section(
        'notebooks',
        'Notebooks',
        <Icon name="book" />,
        tops.length,
        () => newNotebook(null),
        'New notebook',
        tops.length === 0 && store.status === 'ready' ? (
          empty('No notebooks yet')
        ) : (
          <>
            {tops.map((b) => {
              const inside =
                notebook?.id === b.id ||
                notebook?.parentId === b.id ||
                (page?.notebookId && (page.notebookId === b.id || store.notebooks.find((f) => f.id === page.notebookId)?.parentId === b.id));
              return (
                <div key={b.id}>
                  {item(b.id, notebook?.id === b.id, b.name, pagesIn(b.id, true, store).length, () => go(`notes/nb/${b.id}`))}
                  {inside &&
                    notebooksOf(b.id, store.notebooks).map((f) =>
                      item(f.id, notebook?.id === f.id, f.name, pagesIn(f.id, false, store).length, () => go(`notes/nb/${f.id}`), { folder: true }),
                    )}
                </div>
              );
            })}
          </>
        ),
      )}
      {LESSONS_ENABLED &&
        section(
          'lessons',
          'Lessons',
          <Icon name="present" />,
          lessons.length,
          newLesson,
          'New lesson',
          lessons.length === 0 && store.status === 'ready' ? (
            empty('No lessons yet')
          ) : (
            <>
              {lessons.map((n) =>
                item(
                  n.id,
                  lessonNote?.id === n.id,
                  <>
                    <span className="ns-item-text">{n.title || 'My lesson'}</span>
                    {shares.some((x) => x.noteId === n.id) && <span className="ns-tag" title="Shared by link">Shared</span>}
                  </>,
                  n.steps?.length ?? 0,
                  () => go(`notes/lesson/${n.id}`),
                ),
              )}
            </>
          ),
        )}
      {(MINE_ENABLED ? (['journey', 'list'] as const) : []).map((kind) => {
        const items = kind === 'journey' ? myJourneyNotes(store) : myListNotes(store);
        return section(
          kind === 'journey' ? 'journeys' : 'lists',
          kind === 'journey' ? 'Journeys' : 'Lists',
          <Icon name={kind === 'journey' ? 'route' : 'list'} />,
          items.length,
          () => newMine(kind),
          kind === 'journey' ? 'New journey' : 'New list',
          items.length === 0 && store.status === 'ready' ? (
            empty(kind === 'journey' ? 'No journeys yet. Or open any journey and choose “Make my own copy”.' : 'No lists yet')
          ) : (
            <>
              {items.map((n) =>
                item(
                  n.id,
                  mine?.id === n.id,
                  n.title || (kind === 'journey' ? 'My journey' : 'My list'),
                  ((kind === 'journey' ? n.stops : n.items)?.length ?? 0),
                  () => go(`notes/${kind}/${n.id}`),
                  { color: n.color },
                ),
              )}
            </>
          ),
        );
      })}
      {store.notes.length > 0 && (
        <div className="notes-side-foot">
          <button className="ns-download" onClick={() => setExporting({ kind: 'all' })}>
            <Icon name="download" />
            Download all my content
          </button>
        </div>
      )}
    </nav>
  );

  const pageList = (list: Note[]) =>
    list.length === 0 ? (
      <p className="muted small">No pages yet.</p>
    ) : (
      <ul className="notes-list">
        {[...list].sort(pageOrder).map((p) => (
          <li key={p.id}>
            <button className="notes-row" onClick={() => go(`notes/page/${p.id}`)}>
              <span className="notes-row-title">{p.title || 'Untitled page'}</span>
              <span className="notes-row-meta muted small">
                {[when(p), ...(p.passages ?? []).slice(0, 2).map((x) => {
                  const sp = spanFromOsis(x);
                  return sp ? spanLabel(sp) : '';
                })].filter(Boolean).join(' · ')}
              </span>
              {p.body && <span className="notes-row-snip muted small">{snippet(p.body)}</span>}
            </button>
          </li>
        ))}
      </ul>
    );

  // --------------------------------------------------------------------------------- the main view
  let main: JSX.Element;
  if (!signedIn) {
    main = (
      <div className="notes-welcome">
        <h2>My Content</h2>
        <p>
          Sign in to write notes on verses, keep notebooks for sermons and classes, and make your own journeys and lists.
          They follow you to all your devices.
        </p>
        <button className="btn primary" onClick={onSignIn}>
          Sign in or create an account
        </button>
      </div>
    );
  } else if (creating) {
    main = (
      <div className="notes-pageview">
        <p className="notes-crumbs muted small">{placeName(creating.notebookId, store) || 'New page'}</p>
        <NoteEditor
          key="creating"
          note={creating}
          editing
          onOpenRef={onOpenRef}
          onSaved={(n) => history.replaceState(null, '', `#notes/page/${n.id}`)}
          onDeleted={() => setCreating(null)}
        />
      </div>
    );
  } else if (query.trim()) {
    main = (
      <div>
        <h2 className="notes-h">
          {results.length} result{results.length === 1 ? '' : 's'} for “{query.trim()}”
        </h2>
        <ul className="notes-list">
          {results.map((n) => {
            const sp = noteSpan(n);
            return (
              <li key={n.id}>
                <button
                  className="notes-row"
                  onClick={() => {
                    setQuery('');
                    if (n.kind === 'page') go(`notes/page/${n.id}`);
                    else if (n.kind === 'journey' || n.kind === 'list' || n.kind === 'lesson') go(`notes/${n.kind}/${n.id}`);
                    else {
                      setOpenVerseNote(n.id);
                      go('notes/verse');
                    }
                  }}
                >
                  <span className="notes-row-title">
                    {n.kind === 'verse' ? (sp ? spanLabel(sp) : 'Verse note') : n.title || 'Untitled'}
                  </span>
                  <span className="notes-row-meta muted small">
                    {n.kind === 'journey' ? 'My journey' : n.kind === 'list' ? 'My list' : n.kind === 'lesson' ? 'My lesson' : placeName(n.notebookId, store) || (n.kind === 'verse' ? 'Verse note' : '')}
                  </span>
                  <span className="notes-row-snip muted small">{snippet(n.kind === 'journey' || n.kind === 'list' || n.kind === 'lesson' ? n.summary ?? '' : n.body)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  } else if (lessonNote) {
    main = (
      <div className="notes-pageview">
        <div className="notes-crumbrow">
          <p className="notes-crumbs muted small">My lessons</p>
          {download({ kind: 'lesson', id: lessonNote.id })}
        </div>
        <LessonEditor key={lessonNote.id} note={lessonNote} onStart={onStartLesson} onOpenRef={onOpenRef} onDeleted={() => go('notes')} />
      </div>
    );
  } else if (mine) {
    main = (
      <div className="notes-pageview">
        <div className="notes-crumbrow">
          <p className="notes-crumbs muted small">{mine.kind === 'journey' ? 'My journeys' : 'My lists'}</p>
          {download({ kind: mine.kind as 'journey' | 'list', id: mine.id })}
        </div>
        <MineEditor
          key={mine.id}
          note={mine}
          onOpenRef={onOpenRef}
          onFollow={(nid) => onFollowMine(mine.kind as 'journey' | 'list', nid)}
          onDeleted={() => go('notes')}
        />
      </div>
    );
  } else if (view === 'page' && page) {
    const nb = store.notebooks.find((b) => b.id === page.notebookId);
    main = (
      <div className="notes-pageview">
        <div className="notes-crumbrow">
        <p className="notes-crumbs small">
          {nb ? (
            <button className="link-button" onClick={() => go(`notes/nb/${nb.id}`)}>
              ‹ {placeName(nb.id, store)}
            </button>
          ) : (
            <span className="muted">Not in a notebook</span>
          )}
        </p>
          {download({ kind: 'page', id: page.id })}
        </div>
        <NoteEditor key={page.id} note={page} onOpenRef={onOpenRef} onDeleted={() => go(nb ? `notes/nb/${nb.id}` : 'notes')} />
      </div>
    );
  } else if (view === 'nb' && notebook) {
    const isFolder = !!notebook.parentId;
    const parent = isFolder ? store.notebooks.find((b) => b.id === notebook.parentId) : null;
    const folders = isFolder ? [] : notebooksOf(notebook.id, store.notebooks);
    main = (
      <div>
        {parent && (
          <p className="notes-crumbs small">
            <button className="link-button" onClick={() => go(`notes/nb/${parent.id}`)}>
              ‹ {parent.name}
            </button>
          </p>
        )}
        <div className="notes-headrow">
          <h2 className="notes-h">{notebook.name}</h2>
          <div className="notes-actions">
            <button className="btn primary" onClick={() => startPage(notebook.id)}>
              + New page
            </button>
            {!isFolder && (
              <button className="btn" onClick={() => newNotebook(notebook.id)}>
                + New folder
              </button>
            )}
            <button className={`btn notes-manage-btn${managing ? ' on' : ''}`} onClick={() => setManaging(!managing)} aria-expanded={managing}>
              {managing ? 'Done' : 'Manage'}
            </button>
          </div>
        </div>
        {managing && (
        <div className="notes-manage small">
          <button className="link-button" onClick={() => rename(notebook)}>
            Rename
          </button>
          <button className="link-button wide-only" onClick={() => move(notebook, -1)}>
            Move up
          </button>
          <button className="link-button wide-only" onClick={() => move(notebook, 1)}>
            Move down
          </button>
          <button className="link-button notes-danger" onClick={() => remove(notebook)}>
            Delete
          </button>
          {download({ kind: 'notebook', id: notebook.id })}
        </div>
        )}
        {folders.length > 0 && (
          <ul className="notes-list notes-folders">
            {[...folders].sort(byPosition).map((f) => (
              <li key={f.id}>
                <button className="notes-row folder" onClick={() => go(`notes/nb/${f.id}`)}>
                  <span className="notes-row-title">▸ {f.name}</span>
                  <span className="notes-row-meta muted small">
                    {pagesIn(f.id, false, store).length} page{pagesIn(f.id, false, store).length === 1 ? '' : 's'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {pagesIn(notebook.id, false, store).length > 0 || folders.length === 0 ? pageList(pagesIn(notebook.id, false, store)) : null}
      </div>
    );
  } else if (view === 'verse' && id === 'new') {
    main = (
      <NewVerseNote
        translation={translation}
        esvKey={esvKey}
        onOpenRef={onOpenRef}
        onDone={(sid) => {
          setOpenVerseNote(sid);
          go('notes/verse');
        }}
      />
    );
  } else if (view === 'verse') {
    main = (
      <div>
        <div className="notes-crumbrow">
          <h2 className="notes-h">Verse notes</h2>
          {verseNotes.length > 0 && download({ kind: 'verses' })}
        </div>
        {verseNotes.length === 0 ? (
          <p className="muted">
            Tap <strong>+</strong> beside Verse notes to write one, or select a verse while reading and tap “✎ Note”.
          </p>
        ) : (
          <ul className="notes-list">
            {verseNotes.map((n) => {
              const sp = noteSpan(n);
              const open = openVerseNote === n.id;
              return (
                <li key={n.id} className={open ? 'open' : undefined}>
                  {open ? (
                    <div className="notes-verse-open">
                      <div className="vn-head">
                        <button className="link-button vn-ref" onClick={() => sp && onOpenRef(sp)}>
                          {sp ? spanLabel(sp) : ''}
                        </button>
                        <button className="acct-remove" onClick={() => setOpenVerseNote(null)}>
                          Close
                        </button>
                      </div>
                      <NoteEditor note={n} onOpenRef={onOpenRef} onDeleted={() => setOpenVerseNote(null)} />
                    </div>
                  ) : (
                    <button className="notes-row" onClick={() => setOpenVerseNote(n.id)}>
                      <span className="notes-row-title">{sp ? spanLabel(sp) : 'Verse note'}</span>
                      {n.notebookId && <span className="notes-row-meta muted small">{placeName(n.notebookId, store)}</span>}
                      <span className="notes-row-snip muted small">{snippet(n.body)}</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  } else {
    const recent = store.notes.filter((n) => n.kind === 'page').sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8);
    main =
      store.status === 'loading' ? (
        <p className="muted">Loading your notes…</p>
      ) : store.status === 'error' ? (
        <p className="acct-error">Couldn’t load your notes. Check your connection and try again.</p>
      ) : tops.length === 0 ? (
        <div className="notes-welcome">
          <h2>Start a notebook</h2>
          <p>Notebooks keep sermon and class notes together. Inside a notebook you can make folders (a year, or a series) and pages.</p>
          <div className="notes-actions">
            {['Sunday sermons', 'Class notes', 'Personal study'].map((n) => (
              <button
                key={n}
                className="btn"
                onClick={async () => {
                  try {
                    go(`notes/nb/${await saveNotebook({ name: n, parentId: null })}`);
                  } catch (e) {
                    alert(e instanceof Error ? e.message : 'Couldn’t create it.');
                  }
                }}
              >
                + {n}
              </button>
            ))}
            <button className="btn" onClick={() => newNotebook(null)}>
              + Other…
            </button>
          </div>
        </div>
      ) : (
        <div>
          <h2 className="notes-h">Recent pages</h2>
          {pageList(recent)}
        </div>
      );
  }

  // on phones the notebook list (with the search box) shows only at the start
  const atStart = !view && !creating;
  return (
    <div className={`periods-page notes-page${atStart ? ' at-start' : ''}`}>
      {!atStart && signedIn && (
        <div className="periods-bar">
          <button className="bar-back" onClick={() => go('notes')}>
            ‹ My Content
          </button>
        </div>
      )}
      <div className="notes-layout">
        {signedIn && sidebar}
        <main className="notes-main">{main}</main>
      </div>
      {exporting && signedIn && (
        <Suspense fallback={null}>
          <ExportDialog target={exporting} translation={translation} onClose={() => setExporting(null)} />
        </Suspense>
      )}
    </div>
  );
}
