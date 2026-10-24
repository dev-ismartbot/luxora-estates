import { Body, Controller, Get, Inject, Post, Req, Res } from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { once } from 'node:events';
import { setInterval, clearInterval } from 'node:timers';
import {
  ChatEventSchemas,
  ChatReadySchema,
  ChatRequestSchema,
  type ChatEmit,
  type z,
} from '@luxora/contracts';
import { ApiException } from '../http/api-exception.js';
import type { ApiRequest } from '../http/request.js';
import { ManualResponse, Serialize } from '../http/response.interceptor.js';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { OptionalAuthentication, Public } from '../security/authorization.js';
import { ChatService } from './chat.service.js';
import { ChatSessions, type ChatTurn } from './chat.sessions.js';
import { ChatLimits } from './chat.limits.js';

@Controller('rag')
export class ChatController {
  constructor(
    @Inject(ChatService) private readonly service: ChatService,
    @Inject(ChatSessions) private readonly sessions: ChatSessions,
    @Inject(ChatLimits) private readonly limits: ChatLimits,
  ) {}
  @Get('ready')
  @Public()
  @Serialize(ChatReadySchema)
  ready() {
    return this.service.readiness();
  }

  @Post('recommend')
  @OptionalAuthentication()
  @ManualResponse()
  async recommend(
    @Req() request: ApiRequest,
    @Res() response: ServerResponse,
    @Body(new ZodValidationPipe(ChatRequestSchema)) body: z.infer<typeof ChatRequestSchema>,
  ) {
    if (!this.sessions.configured()) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    const owner = this.sessions.owner(request, response);
    const releaseCapacity = await this.limits.acquireShared(
      `${owner.kind}:${owner.id}`,
      request.ip ?? request.socket.remoteAddress ?? 'unknown',
      owner.kind === 'user',
    );
    let turn: ChatTurn | undefined;
    const abort = new AbortController();
    const deadline = setTimeout(() => abort.abort(new Error('deadline')), 90_000);
    const disconnect = () => {
      if (!response.writableEnded) abort.abort(new Error('disconnect'));
    };
    response.once('close', disconnect);
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    try {
      turn = await this.sessions.acquire(owner, body.sessionToken);
      abort.signal.throwIfAborted();
      response.statusCode = 200;
      response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      response.setHeader('Cache-Control', 'no-cache, no-transform');
      response.setHeader('X-Accel-Buffering', 'no');
      response.flushHeaders();
      const emit: ChatEmit = async (event, data) => {
        abort.signal.throwIfAborted();
        const payload = ChatEventSchemas[event].parse(data);
        if (!response.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`))
          await once(response, 'drain', { signal: abort.signal });
      };
      heartbeat = setInterval(() => {
        if (!response.destroyed && !response.writableNeedDrain) response.write(': keepalive\n\n');
      }, 15_000);
      // A provider that ignores cancellation cannot hold the HTTP request open past the deadline.
      let onAbort: () => void = () => undefined;
      const cancelled = new Promise<never>((_, reject) => {
        onAbort = () => reject(abort.signal.reason);
        abort.signal.addEventListener('abort', onAbort, { once: true });
        if (abort.signal.aborted) onAbort();
      });
      try {
        await Promise.race([
          this.service.run(turn, body.message, emit, abort.signal, body.requestId),
          cancelled,
        ]);
      } finally {
        abort.signal.removeEventListener('abort', onAbort);
      }
    } catch (error) {
      if (!response.headersSent) throw error;
      if (!response.destroyed && !response.writableEnded) {
        const code = abort.signal.aborted
          ? 'CHAT_TIMEOUT'
          : error instanceof Error && error.message === 'provider_http_429'
            ? 'CHAT_RATE_LIMITED'
            : error instanceof ApiException && error.code === 'DEPENDENCY_UNAVAILABLE'
              ? 'CHAT_UNAVAILABLE'
              : 'CHAT_FAILED';
        const payload = ChatEventSchemas.error.parse({
          code,
          message:
            code === 'CHAT_RATE_LIMITED'
              ? 'The AI provider is busy or its request allowance has been reached. Please wait before trying again.'
              : code === 'CHAT_TIMEOUT'
                ? 'The request took too long. Please try again.'
                : 'The advisor could not complete this request. Please try again.',
          retryable: true,
        });
        response.write(
          `event: error\ndata: ${JSON.stringify(payload)}\n\nevent: done\ndata: {"outcome":"error"}\n\n`,
        );
      }
    } finally {
      clearTimeout(deadline);
      if (heartbeat) clearInterval(heartbeat);
      response.off('close', disconnect);
      // Finish the stream at the deadline even if database cleanup is slow.
      if (response.headersSent && !response.writableEnded) response.end();
      // Token matching prevents an old/cancelled turn from unlocking a newer turn.
      try {
        if (turn) await this.sessions.release(turn);
      } finally {
        await releaseCapacity();
      }
    }
  }
}
