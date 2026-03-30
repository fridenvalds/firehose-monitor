const BASE = 'https://api.firehose.com';

export type FirehoseDocument = {
  url: string;
  title?: string;
  publish_time?: string;
  page_category?: string[];
  page_types?: string[];
  language?: string;
  markdown?: string;
};

export type FirehoseEvent = {
  query_id: string;
  matched_at: string;
  tap_id: string;
  document: FirehoseDocument;
};

export async function createTap(mgmtKey: string, name: string) {
  const res = await fetch(`${BASE}/v1/taps`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${mgmtKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`createTap ${res.status}: ${text}`);
  }
  return res.json() as Promise<{ data: { id: string }; token: string }>;
}

export async function createRule(
  tapToken: string,
  value: string,
  tag: string
) {
  const res = await fetch(`${BASE}/v1/rules`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tapToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ value, tag }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`createRule ${res.status}: ${text}`);
  }
  return res.json() as Promise<{ data: { id: string; value: string; tag: string } }>;
}

export async function fetchStreamEvents(
  tapToken: string,
  since = '1h'
): Promise<FirehoseEvent[]> {
  const url = `${BASE}/v1/stream?since=${since}&limit=1000&timeout=25`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${tapToken}` },
    // Allow up to 30s for the SSE drain
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`fetchStream ${res.status}: ${text}`);
  }

  const text = await res.text();
  const events: FirehoseEvent[] = [];

  for (const line of text.split('\n')) {
    if (!line.startsWith('data: ')) continue;
    try {
      const data = JSON.parse(line.slice(6));
      if (data?.document?.url) events.push(data as FirehoseEvent);
    } catch {
      // skip malformed lines
    }
  }

  return events;
}
