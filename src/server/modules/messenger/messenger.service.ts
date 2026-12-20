const GRAPH_API_VERSION = 'v18.0';
const GRAPH_API_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}/me/messages`;

export class MessengerConfigError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class MessengerApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly fbCode?: number,
    public readonly fbSubcode?: number
  ) {
    super(message);
  }
}

function getPageToken(pageId: string | null): string | null {
  if (!pageId) return null;

  const tokenMap = new Map<string, string | undefined>();
  const gentHomeId = process.env.PAGE_ID_GENTHOME?.trim();
  const nheaKneaId = process.env.PAGE_ID_NHEAKNEA?.trim();

  if (gentHomeId) tokenMap.set(gentHomeId, process.env.PAGE_TOKEN_GENTHOME);
  if (nheaKneaId) tokenMap.set(nheaKneaId, process.env.PAGE_TOKEN_NHEAKNEA);

  return tokenMap.get(pageId)?.trim() || null;
}

export async function sendMessengerText(
  recipientId: string,
  text: string,
  pageId: string | null,
  tag?: 'HUMAN_AGENT'
): Promise<{ message_id?: string }> {
  const pageToken = getPageToken(pageId);
  if (!pageToken) {
    throw new MessengerConfigError('Messenger is not configured for this page');
  }

  const response = await fetch(GRAPH_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${pageToken}`,
    },
    body: JSON.stringify({
      recipient: { id: recipientId },
      message: { text },
      ...(tag ? { messaging_type: 'MESSAGE_TAG', tag } : { messaging_type: 'RESPONSE' }),
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const data = (await response.json().catch(() => ({}))) as {
    message_id?: string;
    error?: { message?: string; code?: number; error_subcode?: number };
  };

  if (!response.ok) {
    throw new MessengerApiError(
      data.error?.message || `Graph API ${response.status}`,
      response.status,
      data.error?.code,
      data.error?.error_subcode
    );
  }

  return { message_id: data.message_id };
}
