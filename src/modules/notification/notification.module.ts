import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EMAIL_QUEUE } from '../../commons/constants';
import { EmailService } from './services/email.service';
import { EmailProcessor } from './processors/email.processor';

/**
 * NotificationModule owns all outbound communication infrastructure.
 *
 * Currently handles email only via BullMQ + nodemailer.
 * BullMQ is configured globally here (forRootAsync) so any other module
 * that later needs its own queue can use BullModule.registerQueue() without
 * re-specifying the Redis connection.
 *
 * Exported: EmailService — imported by UserModule so AuthService can queue emails.
 */
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST', 'localhost'),
          port: config.get<number>('REDIS_PORT', 6379),
        },
      }),
    }),
    BullModule.registerQueue({ name: EMAIL_QUEUE }),
  ],
  providers: [EmailService, EmailProcessor],
  exports: [EmailService],
})
export class NotificationModule {}
