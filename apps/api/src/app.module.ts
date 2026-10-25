import { Module, type DynamicModule } from '@nestjs/common';
import { ApiConfigModule } from './config/config.module.js';
import { DatabaseModule } from './db/database.module.js';
import { HttpFoundationModule } from './http/http.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AuthService } from './auth/auth.service.js';
import { UsersModule } from './users/users.module.js';
import { MediaModule } from './media/media.module.js';
import { AccessTokenVerifier } from './security/authorization.js';
import { PropertiesModule } from './properties/properties.module.js';
import { FavoritesModule } from './favorites/favorites.module.js';
import { SubscriptionModule } from './subscription/subscription.module.js';
import { PublicFormsModule } from './public-forms/public-forms.module.js';
import { ChatModule } from './chat/chat.module.js';
import { InventoryModule } from './inventory/inventory.module.js';

@Module({})
export class AppModule {
  static register(env: unknown): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ApiConfigModule.register(env),
        DatabaseModule,
        AuthModule,
        UsersModule,
        MediaModule,
        PropertiesModule,
        FavoritesModule,
        SubscriptionModule,
        PublicFormsModule,
        ChatModule,
        InventoryModule,
        HttpFoundationModule.register({
          imports: [AuthModule],
          tokenVerifier: { provide: AccessTokenVerifier, useExisting: AuthService },
        }),
      ],
    };
  }
}
