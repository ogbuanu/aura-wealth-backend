import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DatabaseModule } from '../../database/database.module';
import { NotificationModule } from '../notification/notification.module';
import { ActivityModule } from '../activity/activity.module';
import { AuthService } from './services/auth.service';
import UserProvider from './providers/user.provider';
import ReferralProvider from '../referral/providers/referral.provider';

/**
 * UserModule owns all user-related persistence and authentication logic.
 *
 * Exported providers:
 *  - AuthService    — consumed by AuthModule's controller
 *  - UserProvider   — the REPOSITORY_KEYS.USER_REPOSITORY token, re-exported
 *                     so sibling modules (Investment, KYC, Dashboard) can
 *                     continue importing UserProvider directly without change
 *  - ReferralProvider — similarly re-exported for referral-progress lookups
 *
 * JWT config lives here (not in AuthModule) because AuthService is the only
 * consumer that signs/verifies tokens.
 */
@Module({
  imports: [
    DatabaseModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: config.get<string>('JWT_EXPIRES_IN', '7d') as any,
        },
      }),
    }),
    NotificationModule,
    ActivityModule,
  ],
  providers: [AuthService, UserProvider, ReferralProvider],
  exports: [AuthService, UserProvider, ReferralProvider],
})
export class UserModule {}
