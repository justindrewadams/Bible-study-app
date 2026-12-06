/**
 * A period's card: opened from the "Period N of 17" line above a chapter. Just the summary, with a way on to the
 * full entry on the Periods page (side panel on desktop, bottom sheet on phones, like the other cards).
 */
import { PERIODS } from '../data/periods';
import ShareButton from './ShareButton';

interface Props {
  id: string;
  onClose: () => void;
  onOpenPage: (id: string) => void;
}

export default function PeriodCard({ id, onClose, onOpenPage }: Props) {
  const p = PERIODS.find((x) => x.id === id);
  if (!p) return null;
  return (
    <aside className="place-card person-card period-card" aria-label={`About ${p.name}`} style={{ '--c': p.color } as React.CSSProperties}>
      <header className="pc-head">
        <div>
          <div className="pc-kicker">
            Period {p.n} of {PERIODS.length}
          </div>
          <h2 className="pc-name">{p.name}</h2>
          {p.dates && <div className="pc-type">{p.dates}</div>}
        </div>
        <span className="pc-tools">
          <ShareButton target={{ k: 'period', id: p.id, name: p.name }} />
          <button className="icon-btn" onClick={onClose} aria-label="Close period info">
            ✕
          </button>
        </span>
      </header>
      <div className="pc-body">
        <p className="pc-extract">{p.summary}</p>
        <button className="pc-measure" onClick={() => onOpenPage(p.id)}>
          Open on the Periods page ›
        </button>
      </div>
    </aside>
  );
}
