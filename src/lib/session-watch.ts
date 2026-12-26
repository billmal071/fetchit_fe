/**
 * Tab-level reaction to the stored session changing hands.
 *
 * The tokens live in localStorage, which every tab shares, while each tab keeps
 * its own in-memory state (React Query cache, mounted pages, in-flight
 * callbacks) for the account it was working as. When those two disagree, the
 * per-call guards only protect the call that carries them. This module is the
 * one place that drops the whole tab's state for the old account.
 *
 * Dependency-free on purpose: api-client imports the two signals below, so
 * this file must never import api-client (types aside).
 *
 * The rule, in full (see `createSessionWatch`):
 *
 *  - The tab is "working as" the account named by the session it last adopted
 *    (at load, and after every token write made by this tab itself). When that
 *    session's tokens name no account, the cached /users/me does instead.
 *  - Nothing stored any more, and the tab held a session: signed out
 *    elsewhere. Drop the cache; go to /login.
 *  - The stored session names an account, the tab's account is known, and
 *    they differ: handed over. Drop the cache; go to the entry point, which
 *    re-reads the account and routes on its role.
 *  - Same account (a token rotation), or either side's account unknown: no
 *    action. An unreadable subject is never proof of a change, so a rotation
 *    of tokens without a `sub` cannot reload the tab.
 *  - A write made by this tab's own page (login, register, OAuth callback,
 *    logout) never navigates: the page that made it routes itself. It still
 *    drops the cache when it installs a different account.
 *  - A token refresh made by this tab is not such a write: no page asked for
 *    it and none will route. It renews whatever session is stored, which can
 *    be another account's when its sign-in elsewhere has not been noticed
 *    here yet. So its result is compared like a write from another tab: same
 *    account, nothing; a different one, handed over.
 *  - Navigation happens only from a signed-in area (dashboards, onboarding).
 *    Public and auth pages hold no account state beyond the cache, and must
 *    not be yanked away from a form.
 *  - It reacts to a transition it observed, once, and a reload re-adopts
 *    whatever is stored, so two tabs cannot reload each other in a loop.
 */

/** What storage holds, reduced to what the rule needs. */
export interface StoredSession {
  /** Any token is stored. */
  present: boolean;
  /** Account the stored tokens name, or null when unreadable. */
  userId: string | null;
}

type Signal = 'own-write' | 'check';

const listeners = new Set<(signal: Signal) => void>();

const emit = (signal: Signal): void => {
  listeners.forEach((listener) => listener(signal));
};

/** This tab wrote or cleared the tokens itself (`storage` events skip the writing tab). */
export const noteOwnSessionWrite = (): void => emit('own-write');

/**
 * This tab's token refresh installed its result. Unlike a sign-in, nothing on
 * the page chose the account it names, so it is checked, not adopted.
 */
export const noteOwnSessionRefresh = (): void => emit('check');

/** ApiClient refused to replay a request because the session changed account. */
export const reportSessionChanged = (): void => emit('check');

/** Where a tab goes after a handover: this page re-reads the account and routes on its role. */
export const SESSION_ENTRY_PATH = '/onboarding';
export const SIGNED_OUT_PATH = '/login';

const SIGNED_IN_AREAS = ['/customer', '/handymen', '/shopper', '/admin', '/onboarding'];

const inSignedInArea = (pathname: string): boolean =>
  SIGNED_IN_AREAS.some((area) => pathname === area || pathname.startsWith(`${area}/`));

export interface SessionWatchDeps {
  /** Read the stored session. */
  read: () => StoredSession;
  /** Id of the cached /users/me, if any. */
  cachedUserId: () => string | undefined;
  /** Cancel in-flight reads and empty the query cache. */
  dropCache: () => void;
  /** Full-page navigation (`window.location.replace`); injectable for tests. */
  navigate: (path: string) => void;
  pathname: () => string;
  /** Called on every signal, whatever the rule decides (the push subscription is re-checked on each). */
  onSignal?: () => void;
}

export interface SessionWatch {
  /** Adopt the stored session and start listening. Returns the stop function. */
  start: () => () => void;
  /** Compare storage with what this tab is working as, as another tab's write would. */
  check: () => void;
}

export function createSessionWatch(deps: SessionWatchDeps): SessionWatch {
  let tab: StoredSession = { present: false, userId: null };
  // Set once a navigation was requested: the page is unloading, and anything
  // that still fires must not clear or navigate a second time.
  let leaving = false;

  const leave = (path: string): void => {
    if (!inSignedInArea(deps.pathname())) return;
    leaving = true;
    deps.navigate(path);
  };

  const evaluate = (signal: Signal): void => {
    deps.onSignal?.();
    if (leaving) return;
    const own = signal === 'own-write';
    const stored = deps.read();
    const before = tab;
    const mine = before.userId ?? (before.present ? (deps.cachedUserId() ?? null) : null);

    if (!stored.present) {
      tab = stored;
      // This tab's own logout or session end is handled by whoever called it.
      if (!before.present || own) return;
      deps.dropCache();
      leave(SIGNED_OUT_PATH);
      return;
    }

    if (stored.userId === null) {
      // Cannot tell whose it is: keep what the tab knows about itself.
      tab = { present: true, userId: mine };
      return;
    }

    tab = stored;
    if (mine === null || mine === stored.userId) return;
    deps.dropCache();
    if (!own) leave(SESSION_ENTRY_PATH);
  };

  return {
    start() {
      tab = deps.read();
      leaving = false;
      listeners.add(evaluate);
      return () => {
        listeners.delete(evaluate);
      };
    },
    check: () => evaluate('check'),
  };
}
