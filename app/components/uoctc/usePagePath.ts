import { useRouterState } from '@tanstack/react-router';

/** The current path without the language prefix: `/ar/training` and `/training` both give `/training`. */
export function stripLocale(pathname: string): string {
  const path = pathname.replace(/^\/(ar|en)(?=\/|$)/, '');
  return path === '' ? '/' : path.replace(/\/+$/, '') || '/';
}

export function usePagePath(): string {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return stripLocale(pathname);
}
