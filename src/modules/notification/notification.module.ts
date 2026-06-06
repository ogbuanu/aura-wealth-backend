import { join } from "path";
import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { MailerModule } from "@nestjs-modules/mailer";
import { HandlebarsAdapter } from "@nestjs-modules/mailer/dist/adapters/handlebars.adapter";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { EMAIL_QUEUE } from "../../commons/constants";
import { DatabaseModule } from "../../database/database.module";
import { EmailService } from "./services/email.service";
import { EmailProcessor } from "./processors/email.processor";
import { UserNotificationService } from "./services/user-notification.service";
import UserNotificationProvider from "./providers/user-notification.provider";
import { NotificationController } from "./controllers/notification.controller";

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
          host: config.get<string>("EMAIL_HOST", "live.smtp.mailtrap.io"),
          port: config.get<number>("EMAIL_PORT", 465),

          secure: true, // true for 465, false for other ports
          auth: {
            user: config.get<string>("EMAIL_USER"),
            pass: config.get<string>("EMAIL_PASSWORD"),
          },
        },
        defaults: {
          from: `"AURA Wealth" <${config.get<string>("EMAIL_FROM")}>`,
        },
        template: {
          /** Absolute path resolved at runtime — works for both dev and dist. */
          dir: join(__dirname, "../../../assets/email"),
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
          host: config.get<string>("REDIS_HOST", "localhost"),
          port: config.get<number>("REDIS_PORT", 6379),
        },
      }),
    }),

    BullModule.registerQueue({ name: EMAIL_QUEUE }),
    DatabaseModule,
  ],
  providers: [EmailService, EmailProcessor, UserNotificationService, UserNotificationProvider],
  controllers: [NotificationController],
  exports: [EmailService, UserNotificationService],
})
export class NotificationModule {}
