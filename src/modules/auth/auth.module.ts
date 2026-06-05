import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DatabaseModule } from '../../database/database.module';
import { AuthService } from './services/auth.service';
import { AuthController } from './controllers/auth.controller';
import UserProvider from '../user/providers/user.provider';
import ReferralProvider from '../referral/providers/referral.provider';

@Module({
  imports: [
    DatabaseModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: { expiresIn: config.get<string>('JWT_EXPIRES_IN', '7d') as any },
      }),
    }),
  ],
  providers: [AuthService, UserProvider, ReferralProvider],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
