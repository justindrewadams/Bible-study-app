import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

interface Props {
  /** where Back goes ("Genesis 12", "People"…); none when the page was opened from a link */
  backTo: string | null;
  title: string;
  /** the list this page belongs to: "All people" */
  indexLabel: string;
  /** that list's page name, as backTo would give it ("People"), so the link isn't shown twice */
  indexName: string;
  onIndex: () => void;
  children: ReactNode;
}

/**
 * A person's, nation's or place's own page, with a pinned bar: Back to wherever you came from (the verse you
 * were reading, the People page, another person…), and a link to the whole list.
 */
export default function FullPage({ backTo, title, indexLabel, indexName, onIndex, children }: Props) {
  return (
    <div className="periods-page full-page">
      <div className="periods-bar">
        <button className="bar-back" onClick={backTo ? () => history.back() : onIndex} title={backTo ? `Back to ${backTo}` : indexLabel}>
          ‹ {backTo ? `Back to ${backTo}` : indexLabel}
        </button>
        <span className="bar-title">{title}</span>
        {backTo && backTo !== indexName && (
          <button className="bar-link" onClick={onIndex}>
            {indexLabel}
          </button>
        )}
      </div>
      <div className="full-page-inner">{children}</div>
    </div>
  );
}

/**
 * Keeps a list page (People, Nations, Places) in place while you look at one of its full pages, so Back returns
 * to the same search, filters and scroll position.
 */
export function KeepAlive({ active, children }: { active: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = useRef(0);
  // remember the scroll position as it changes (once hidden, the page can no longer say where it was)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = (e: Event) => {
      if (active && e.target === el.firstElementChild) scroll.current = (e.target as HTMLElement).scrollTop;
    };
    el.addEventListener('scroll', onScroll, true);
    return () => el.removeEventListener('scroll', onScroll, true);
  }, [active]);
  useLayoutEffect(() => {
    const page = ref.current?.firstElementChild as HTMLElement | null;
    if (active && page) page.scrollTop = scroll.current;
  }, [active]);
  return (
    <div className="keep-alive" ref={ref} hidden={!active}>
      {children}
    </div>
  );
}
