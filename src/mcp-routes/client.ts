// A client of the dynamic MCP route from a page (ADR 0018): one JSON-RPC message POSTed to
// `<base>/mcp`, answered by the service worker with the lab module (./serve.ts), timed, with who
// answered it. The browser objects are arguments, so test/mcp-routes.test.ts runs it in Node.
import { ANSWERED_BY, MCP_ENDPOINT } from './routes';

/** One request and its answer, as the page shows them. */
export interface Exchange {
  /** The body sent. */
  request: string;
  status: number;
  /** The body received ('' for a notification's 202). */
  response: string;
  /** The answering header: the service worker, its lab module and revision; '' when absent. */
  answeredBy: string;
  /** Milliseconds from the request to the whole answer. */
  ms: number;
}

/** The route's URL under the site's base (with a slash). */
export const endpoint = (base: string): string => `${base}${MCP_ENDPOINT}`;

/** POST one message to the route. */
export async function post(
  base: string, message: unknown,
  fetchFn: typeof fetch = globalThis.fetch.bind(globalThis), now: () => number = () => performance.now(),
): Promise<Exchange> {
  const request = JSON.stringify(message);
  const t0 = now();
  const res = await fetchFn(endpoint(base), {
    method: 'POST', body: request, headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
  });
  const response = await res.text();
  return { request, status: res.status, response, answeredBy: res.headers.get(ANSWERED_BY) ?? '', ms: now() - t0 };
}

/** Whether a reply came from the service worker's lab module, i.e. ran in this browser. */
export const ranLocally = (x: Pick<Exchange, 'answeredBy'>): boolean => x.answeredBy.startsWith('service-worker');

export type Control = 'controlled' | 'unsupported' | 'timeout';

/**
 * Wait until a service worker controls the page: at once when one does, on its `clients.claim()`
 * on a first visit, at most `ms` milliseconds (a dev server registers none; a forced reload
 * bypasses the worker until the next load).
 */
export async function controlled(
  container: Pick<ServiceWorkerContainer, 'controller' | 'addEventListener' | 'removeEventListener'> | undefined,
  ms: number,
): Promise<Control> {
  if (!container) return 'unsupported';
  if (container.controller) return 'controlled';
  return new Promise<Control>((resolve) => {
    const done = (c: Control) => {
      clearTimeout(timer);
      container.removeEventListener('controllerchange', changed);
      resolve(c);
    };
    const changed = () => done('controlled');
    const timer = setTimeout(() => done(container.controller ? 'controlled' : 'timeout'), ms);
    container.addEventListener('controllerchange', changed);
  });
}

/** A body for display: JSON indented, anything else as it is. */
export function pretty(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
