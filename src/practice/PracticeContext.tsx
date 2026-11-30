import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';

export type Practice = 'PI' | 'WC';
export const PRACTICE_STORAGE_KEY = 'al-practice';

interface Value { practice: Practice; setPractice: (p: Practice) => void }

/*
 * Outside a provider, consumers get PI and a no-op setter. That keeps a section
 * renderable on its own in a test or a preview without crashing the page.
 */
const Ctx = createContext<Value>({ practice: 'PI', setPractice: () => {} });

const isPractice = (v: unknown): v is Practice => v === 'PI' || v === 'WC';

/* Storage may be absent or throw in private modes; a missing preference is not an error. */
function readStored(): Practice | null {
  try {
    const v = window.sessionStorage.getItem(PRACTICE_STORAGE_KEY);
    return isPractice(v) ? v : null;
  } catch {
    return null;
  }
}

function writeStored(p: Practice) {
  try {
    window.sessionStorage.setItem(PRACTICE_STORAGE_KEY, p);
  } catch {
    /* The choice still lives in React state for this page view. */
  }
}

/* Session storage raises no event in the tab that wrote it, so there is nothing to subscribe to. */
const subscribeToNothing = () => () => {};
/* What the build's prerender saw: no visitor, so no stored choice. */
const noStoredChoice = (): Practice | null => null;

/**
 * The visitor's practice, chosen once in Solutions and read by the closing section.
 * Session storage, not local: a choice should not outlive the visit.
 */
export function PracticeProvider({ children, initial = 'PI' }: { children: ReactNode; initial?: Practice }) {
  /*
   * The stored choice is read through useSyncExternalStore, not useState's initializer.
   * Pages are prerendered with no visitor, and therefore no stored choice. Reading storage
   * during the first client render made that render disagree with the HTML for anyone who
   * picked WC earlier in the session (React #425, and the whole page redrawn). Hydration
   * now uses the server snapshot, then React re-renders with the stored choice.
   * A choice made on this page view wins over both.
   */
  const stored = useSyncExternalStore(subscribeToNothing, readStored, noStoredChoice);
  const [chosen, setChosen] = useState<Practice | null>(null);
  const practice = chosen ?? stored ?? initial;
  const setPractice = useCallback((p: Practice) => {
    setChosen(p);
    writeStored(p);
  }, []);
  const value = useMemo(() => ({ practice, setPractice }), [practice, setPractice]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePractice(): Value {
  return useContext(Ctx);
}
