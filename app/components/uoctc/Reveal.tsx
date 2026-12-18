import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * The prototype's `.wrap.reveal` block: it fades in the first time it scrolls into view
 * (the `seen` class), as the prototype's IntersectionObserver did.
 */
export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [seen]);

  return (
    <div
      ref={ref}
      className={`wrap reveal${className ? ` ${className}` : ''}${seen ? ' seen' : ''}`}
    >
      {children}
    </div>
  );
}
