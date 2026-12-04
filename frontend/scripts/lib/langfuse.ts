// Reads Langfuse generations through the v2 observations API, page by page.

const BASE_URL = 'https://langfuse.btech.software';

/** A v2 observation as returned with `fields=core,basic,io,model,usage`. */
export interface RawObservation {
  id: string;
  traceId: string;
  sessionId: string | null;
  type: string;
  name: string | null;
  startTime: string;
  endTime: string | null;
  completionStartTime: string | null;
  model: string | null;
  modelParameters: Record<string, unknown> | null;
  usageDetails: Record<string, number> | null;
  /** Seconds. */
  latency: number | null;
  /** Seconds. */
  timeToFirstToken: number | null;
  /** JSON string of the message array sent to the model. */
  input: string | null;
  /**
   * JSON string of the reply: an assistant message `{role, content, tool_calls?}`,
   * or, when the model called tools, an array of `{type: "function_call", name, ...}` items.
   */
  output: string | null;
}

interface Page {
  data: RawObservation[];
  meta?: { cursor?: string };
}

type FetchImpl = (url: string, init?: RequestInit) => Promise<Response>;

export async function* fetchSessionObservations(
  sessionId: string,
  fetchImpl: FetchImpl = fetch,
): AsyncIterable<RawObservation> {
  const headers = {
    Authorization: `Basic ${process.env['LANGFUSE_API_KEY']}`,
    'User-Agent': 'landscapes-sync',
  };
  let cursor: string | undefined;
  do {
    const url = new URL('/api/public/v2/observations', BASE_URL);
    url.search = new URLSearchParams({
      type: 'GENERATION',
      sessionId,
      fields: 'core,basic,io,model,usage',
      limit: '20',
      ...(cursor ? { cursor } : {}),
    }).toString();
    const response = await fetchImpl(url.toString(), { headers });
    if (!response.ok) {
      throw new Error(`Langfuse ${response.status} for session ${sessionId}: ${await response.text()}`);
    }
    const page = (await response.json()) as Page;
    yield* page.data;
    cursor = page.meta?.cursor;
  } while (cursor);
}
