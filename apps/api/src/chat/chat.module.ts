import { Module } from '@nestjs/common';
import { PropertiesModule } from '../properties/properties.module.js';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { ChatSessions } from './chat.sessions.js';
import { ChatInventory } from './chat.inventory.js';
import { ChatLimits } from './chat.limits.js';
import { ChatProvider, HttpChatProvider } from './chat.provider.js';

@Module({
  imports: [PropertiesModule],
  controllers: [ChatController],
  providers: [
    ChatService,
    ChatSessions,
    ChatInventory,
    ChatLimits,
    { provide: ChatProvider, useClass: HttpChatProvider },
  ],
  exports: [ChatProvider, ChatSessions, ChatInventory, ChatService],
})
export class ChatModule {}
