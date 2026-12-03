/**
 * A small "Share" button: the phone's share sheet in the apps and most phone browsers, otherwise it copies the
 * link and says so. See lib/share.ts for what a link holds (an address and a title, never Bible wording).
 */
import { useEffect, useState } from 'react';
import { shareLink, type ShareTarget } from '../lib/share';

interface Props {
  target: ShareTarget;
  /** extra class names (e.g. to match the verse bar's buttons) */
  className?: string;
  /** show the word "Share" beside the icon (default true) */
  label?: boolean;
}

export default function ShareButton({ target, className = '', label = true }: Props) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      className={`share-btn ${className}`}
      onClick={async (e) => {
        e.stopPropagation();
        const r = await shareLink(target);
        if (r === 'copied') setCopied(true);
      }}
      title="Share a link"
      aria-label={copied ? 'Link copied' : 'Share a link'}
    >
      <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
        <path d="M10 2v11M6 6l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        <path d="M4 10v8h12v-8" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      {(label || copied) && <span className="share-btn-label">{copied ? 'Link copied' : 'Share'}</span>}
    </button>
  );
}
