import { join } from 'path';
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { MailerModule } from '@nestjs-modules/mailer';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { HandlebarsAdapter } = require('@nestjs-modules/mailer/dist/adapters/handlebars.adapter');
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EMAIL_QUEUE } from '../../commons/constants';
import { EmailService } from './services/email.service';
import { EmailProcessor } from './processors/email.processor';

/**
 * NotificationModule owns all outbound communication infrastructure.
 *
 * Stack:
 *  - @nestjs-modules/mailer (wraps nodemailer) with Handlebars template adapter
 *  - BullMQ for reliable, retry-capable async email delivery
 *  - otp.hbs — single Handlebars template for all OTP email types
 *
 * Template directory: src/assets/email  (copied to dist/assets/email on build)
 * SMTP credentials are read from env vars: EMAIL_HOST / EMAIL_PORT /
 * EMAIL_USER / EMAIL_PASSWORD / EMAIL_FROM
 */
@Module({
  imports: [
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        transport: {
          host: config.get<string>('EMAIL_HOST', 'live.smtp.mailtrap.io'),
          port: config.get<number>('EMAIL_PORT', 587),
          secure: false,
          auth: {
            user: config.get<string>('EMAIL_USER'),
            pass: config.get<string>('EMAIL_PASSWORD'),
          },
        },
        defaults: {
          from: `"AURA Wealth" <${config.get<string>('EMAIL_FROM')}>`,
        },
        template: {
          /** Absolute path resolved at runtime — works for both dev and dist. */
          dir: join(__dirname, '../../../assets/email'),
          adapter: new HandlebarsAdapter(),
          options: { strict: true },
        },
      }),
    }),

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
