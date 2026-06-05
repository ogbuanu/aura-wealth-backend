import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { EMAIL_QUEUE, EmailJobType } from '../../../commons/constants';

/**
 * EmailService is the single point of contact for all outbound email.
 *
 * Responsibilities:
 *  1. Own the nodemailer SMTP transporter (created once at module init).
 *  2. Expose typed helper methods (queueXxxEmail) that add jobs to the
 *     BullMQ email queue — callers never touch the queue directly.
 *  3. Expose a low-level `sendMail()` used internally by EmailProcessor
 *     to perform the actual SMTP delivery inside a queued job.
 *
 * Why a queue?
 *  Sending email is I/O-bound and can fail transiently (SMTP timeouts,
 *  rate limits). Queuing decouples the API response time from delivery
 *  and gives us automatic retries with exponential back-off.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  /** Nodemailer transporter instance; reused for every sendMail call. */
  readonly transporter: nodemailer.Transporter;

  constructor(
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue,
    private readonly configService: ConfigService,
  ) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
      port: this.configService.get<number>('SMTP_PORT', 587),
      /** Set to true only when SMTP_PORT is 465 (implicit TLS). */
      secure: this.configService.get<string>('SMTP_SECURE', 'false') === 'true',
      auth: {
        user: this.configService.get<string>('SMTP_USER'),
        pass: this.configService.get<string>('SMTP_PASS'),
      },
    });
  }

  /**
   * Low-level send — called from EmailProcessor inside a queued job.
   * Not intended for direct use from services.
   */
  async sendMail(options: nodemailer.SendMailOptions): Promise<void> {
    await this.transporter.sendMail(options);
  }

  // ── Queue helpers (one per EmailJobType) ────────────────────────────────────

  /**
   * Queues a welcome + email-verification OTP for a newly registered user.
   * @param to        Recipient email address
   * @param otp       6-digit code to embed in the email
   * @param username  Auto-generated handle shown in the greeting
   */
  async queueRegistrationOtp(to: string, otp: string, username: string): Promise<void> {
    await this.emailQueue.add(
      EmailJobType.REGISTRATION_OTP,
      { to, otp, username },
      { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
    this.logger.log(`Queued ${EmailJobType.REGISTRATION_OTP} → ${to}`);
  }

  /**
   * Queues a password-reset OTP for an unauthenticated user.
   * @param to        Recipient email address
   * @param otp       6-digit reset code
   * @param firstName First name used in the greeting (may be null for new users)
   */
  async queueForgotPasswordOtp(to: string, otp: string, firstName?: string): Promise<void> {
    await this.emailQueue.add(
      EmailJobType.FORGOT_PASSWORD_OTP,
      { to, otp, firstName },
      { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
    this.logger.log(`Queued ${EmailJobType.FORGOT_PASSWORD_OTP} → ${to}`);
  }

  /**
   * Queues a change-password OTP for a logged-in user.
   * @param to        Recipient email address
   * @param otp       6-digit code
   * @param firstName First name used in the greeting
   */
  async queueChangePasswordOtp(to: string, otp: string, firstName?: string): Promise<void> {
    await this.emailQueue.add(
      EmailJobType.CHANGE_PASSWORD_OTP,
      { to, otp, firstName },
      { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
    this.logger.log(`Queued ${EmailJobType.CHANGE_PASSWORD_OTP} → ${to}`);
  }
}
