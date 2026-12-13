import { useCallback, useEffect, useState } from 'react';
import useAuthStore from '../store/useAuthStore';

export type LeadsView = 'list' | 'pipeline';

const readView = (storageKey: string): LeadsView => {
  try {
    return localStorage.getItem(storageKey) === 'pipeline' ? 'pipeline' : 'list';
  } catch {
    return 'list';
  }
};

/** List or Pipeline on All Leads, remembered per user and workspace in this browser. */
export const useLeadsView = () => {
  const user = useAuthStore((state) => state.user);
  const storageKey = `seeakk.leadsView.${user?.id || 'guest'}.${user?.workspaceId || 'default'}`;
  const [view, setView] = useState<LeadsView>(() => readView(storageKey));

  useEffect(() => setView(readView(storageKey)), [storageKey]);

  const changeView = useCallback(
    (next: LeadsView) => {
      setView(next);
      try {
        localStorage.setItem(storageKey, next);
      } catch {
        // Storage may be blocked; the choice then lasts until the page is reloaded.
      }
    },
    [storageKey],
  );

  return [view, changeView] as const;
};
