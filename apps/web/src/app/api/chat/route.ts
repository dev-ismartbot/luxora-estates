import { apiBase } from '../../../lib/api-config';
import { createChatProxy } from '../../../lib/chat-proxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export const POST = createChatProxy({ baseUrl: apiBase });
