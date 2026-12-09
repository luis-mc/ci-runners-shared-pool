// The one API wrapper (R5.8..R5.11, R6.2). It adds the CSRF token to changes, turns an error answer into
// an ApiError with the contract's code, and tells the session when a call finds the session ended.
import { createApiClient, type ApiClient, type components } from '@crsp/contract';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { dedupeFetch } from './dedupe';

export type Schemas = components['schemas'];

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: readonly { kind?: string; id?: string; text?: string }[];
  constructor(
    code: string,
    message: string,
    status: number,
    details: readonly { kind?: string; id?: string; text?: string }[] = [],
  ) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/**
 * Why a session ended by time (D163): `idle` after `minutes` without use, or `max_age`. Undefined when the
 * controller only said "not signed in" (signed out in another tab, or everywhere).
 */
export type SignedOutReason = { kind: 'idle'; minutes: number } | { kind: 'max_age' };

/** Reads the reason of a 401 `unauthenticated` answer from its details. */
export function signedOutReason(
  details: readonly { kind?: string; id?: string }[] | undefined,
): SignedOutReason | undefined {
  const d = details?.[0];
  if (d?.kind === 'max_age') return { kind: 'max_age' };
  if (d?.kind === 'idle') return { kind: 'idle', minutes: Number(d.id) || 0 };
  return undefined;
}

/**
 * The header that marks a request the person caused (D163). The page notes real input (a click, a key) and the
 * next request carries the header once; a page that only polls or listens to live updates never sends it, so it
 * does not keep an idle sign-in alive. Opening or reloading the page counts as use.
 */
export const ACTIVITY_HEADER = 'X-CRSP-Activity';

interface ApiContextValue {
  client: ApiClient;
  /** Set by the session: the CSRF token to send on changes. */
  setCsrf: (token: string | undefined) => void;
  /** Set by the session: called when a call finds the session ended (R5.11). */
  onSessionEnded: { current: (() => void) | undefined };
  /** Set by the session: called when a call answers "not signed in" (D163), with the reason when it ended by time. */
  onSignedOut: { current: ((reason: SignedOutReason | undefined) => void) | undefined };
}

const ApiContext = createContext<ApiContextValue | null>(null);

const ME_PATH = '/api/v1/me';

/** One shared re-check of the session. /api/v1/me runs the same response check, so a 401 there signs out. */
let recheck: Promise<unknown> | undefined;
function askMe(client: ApiClient): Promise<unknown> {
  recheck ??= client
    .GET(ME_PATH)
    .catch(() => undefined)
    .finally(() => {
      recheck = undefined;
    });
  return recheck;
}

export function ApiProvider({
  children,
  client: given,
}: {
  children: ReactNode;
  client?: ApiClient;
}) {
  const csrf = useRef<string | undefined>(undefined);
  const ended = useRef<(() => void) | undefined>(undefined);
  const signedOut = useRef<((reason: SignedOutReason | undefined) => void) | undefined>(
    undefined,
  );
  const used = useRef(true);
  useEffect(() => {
    const mark = () => {
      used.current = true;
    };
    const opts = { capture: true, passive: true } as const;
    document.addEventListener('pointerdown', mark, opts);
    document.addEventListener('keydown', mark, opts);
    return () => {
      document.removeEventListener('pointerdown', mark, opts);
      document.removeEventListener('keydown', mark, opts);
    };
  }, []);
  const value = useMemo<ApiContextValue>(() => {
    const client = given ?? createApiClient('', dedupeFetch());
    client.use({
      onRequest({ request }) {
        if (csrf.current && request.method !== 'GET' && request.method !== 'HEAD') {
          request.headers.set('X-CSRF-Token', csrf.current);
        }
        if (used.current) {
          used.current = false;
          request.headers.set(ACTIVITY_HEADER, '1');
        }
        return request;
      },
      async onResponse({ request, response }) {
        if (response.status === 401) {
          const body = (await response
            .clone()
            .json()
            .catch(() => null)) as {
            error?: { code?: string; details?: { kind?: string; id?: string }[] };
          } | null;
          if (body?.error?.code === 'session_expired') ended.current?.();
          if (body?.error?.code === 'unauthenticated') {
            // Only the session check decides the sign-in: another call that answers 401 asks /me once
            // before the page leaves, and /me signs out when it answers 401 too (LOOK232).
            if (new URL(request.url).pathname === ME_PATH)
              signedOut.current?.(signedOutReason(body.error.details));
            else await askMe(client);
          }
        }
        return response;
      },
    });
    return {
      client,
      setCsrf: (t) => {
        csrf.current = t;
      },
      onSessionEnded: ended,
      onSignedOut: signedOut,
    };
  }, [given]);
  return <ApiContext.Provider value={value}>{children}</ApiContext.Provider>;
}

export function useApi(): ApiContextValue {
  const v = useContext(ApiContext);
  if (!v) throw new Error('useApi needs an ApiProvider');
  return v;
}

export function useClient(): ApiClient {
  return useApi().client;
}

interface Answer<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Read one answer: the data, or an ApiError carrying the contract's code. */
export async function unwrap<T>(call: Promise<Answer<T>>): Promise<T> {
  let answer: Answer<T>;
  try {
    answer = await call;
  } catch (e) {
    throw new ApiError('unavailable', e instanceof Error ? e.message : 'No answer.', 0);
  }
  if (answer.response.ok) return answer.data as T;
  const env = answer.error as
    { error?: { code?: string; message?: string; details?: never } } | undefined;
  const e = env?.error;
  throw new ApiError(
    e?.code ?? 'internal',
    e?.message ?? `The controller answered ${answer.response.status}.`,
    answer.response.status,
    (e as { details?: ApiError['details'] } | undefined)?.details ?? [],
  );
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong.';
}
