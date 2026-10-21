import type { IncomingMessage } from 'node:http';
import type { Principal } from '@luxora/contracts';

export interface ApiRequest extends IncomingMessage {
  requestId?: string;
  readonly ip?: string;
  principal?: Principal;
  params: Record<string, string | undefined>;
  upload?: { purpose: 'profile-photo' | 'property-media'; bytes: Buffer };
}
