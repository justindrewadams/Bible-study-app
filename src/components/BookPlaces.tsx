import { useEffect, useMemo, useState } from 'react';
import { loadBookPlaces, type BookPlace, type Place } from '../lib/geo';

interface Props {
  book: string;
  bookName: string;
  onClose: () => void;
  /** show the place (card + map pin) */
  onPlace: (p: Place) => void;
  /** jump to the verse where the book first names the place */
  onGo: (chapter: number, verse: number, p: Place) => void;
}

/** A popup listing every place named in the open book. */
export default function BookPlaces({ book, bookName, onClose, onPlace, onGo }: Props) {
  const [rows, setRows] = useState<BookPlace[] | null>(null);
  const [sort, setSort] = useState<'order' | 'name' | 'count'>('order');
  const [filter, setFilter] = useState('');

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    loadBookPlaces(book).then((r) => !cancelled && setRows(r));
    return () => {
      cancelled = true;
    };
  }, [book]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const shown = useMemo(() => {
    if (!rows) return [];
    const q = filter.trim().toLowerCase();
    const list = q ? rows.filter((r) => r.place.name.toLowerCase().includes(q)) : [...rows];
    if (sort === 'name') list.sort((a, b) => a.place.name.localeCompare(b.place.name));
    else if (sort === 'count') list.sort((a, b) => b.count - a.count || a.place.name.localeCompare(b.place.name));
    return list;
  }, [rows, sort, filter]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal book-places"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`Places mentioned in ${bookName}`}
      >
        <div className="book-places-head">
          <h2>Places in {bookName}</h2>
          <button className="link-button" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {rows == null ? (
          <p className="muted">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="muted">No places are mentioned in {bookName}.</p>
        ) : (
          <>
            <div className="book-places-tools">
              <input
                type="search"
                placeholder={`Filter ${rows.length} places…`}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                aria-label="Filter places"
              />
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort places">
                <option value="order">First mentioned</option>
                <option value="name">A–Z</option>
                <option value="count">Most mentioned</option>
              </select>
            </div>
            <ul className="book-places-list">
              {shown.map((r) => (
                <li key={r.place.index}>
                  <button className="link" onClick={() => onPlace(r.place)}>
                    {r.place.name}
                  </button>
                  <span className="muted small">
                    {' '}
                    first{' '}
                    <button className="link" onClick={() => onGo(r.first.chapter, r.first.verse, r.place)}>
                      {r.first.chapter}:{r.first.verse}
                    </button>
                    {r.count > 1 ? ` · ${r.count} verses` : ''}
                  </span>
                </li>
              ))}
              {shown.length === 0 && <li className="muted">No place matches “{filter}”.</li>}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
