import { forwardRef, type ComponentType, type MouseEventHandler, type ReactNode } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';

export interface UoLinkProps {
  /** Theme path without the locale prefix, e.g. `/training`. The engine adds the locale. */
  to: string;
  /** Element id to scroll to on the target page. */
  hash?: string;
  /** Query parameters for the target page. */
  search?: Record<string, string | number | undefined>;
  className?: string;
  children?: ReactNode;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  'aria-label'?: string;
  'aria-current'?: 'page' | undefined;
  /** Load the target as a new document instead of a client-side change (the language switch). */
  reloadDocument?: boolean;
  /** Language of the link text and of the target page, for links to the other language. */
  lang?: string;
  hrefLang?: string;
}

// The engine's Link passes props it does not type (hash, search, aria-current) straight on to
// TanStack Router's Link, so the theme can use them without leaving the engine's adapter.
const EngineLink = Link as unknown as ComponentType<Record<string, unknown>>;

/** Internal link for the UOCTC pages: client-side navigation, preloaded on hover. */
export const UoLink = forwardRef<HTMLAnchorElement, UoLinkProps>(function UoLink(
  { to, hash, search, children, ...rest },
  ref
) {
  return (
    <EngineLink
      ref={ref}
      to={to}
      preload="intent"
      {...(hash ? { hash } : {})}
      {...(search ? { search } : {})}
      {...rest}
    >
      {children}
    </EngineLink>
  );
});
