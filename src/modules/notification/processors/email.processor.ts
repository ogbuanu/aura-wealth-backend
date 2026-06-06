import { join } from 'path';
import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { MailerService } from '@nestjs-modules/mailer';
import { EMAIL_QUEUE, EmailJobType } from '../../../commons/constants';

/**
 * EmailProcessor is the BullMQ worker for the "email" queue.
 *
 * It dequeues jobs produced by EmailService and delivers them via SMTP
 * using @nestjs-modules/mailer (MailerService).
 *
 * Each job.name maps to an EmailJobType value. The processor builds the
 * Handlebars context and calls mailerService.sendMail(), which renders
 * src/assets/email/otp.hbs and delivers via the configured SMTP transport.
 *
 * BullMQ automatically retries failed jobs up to the `attempts` limit set
 * when the job was enqueued (3 × exponential back-off).
 */
@Processor(EMAIL_QUEUE)
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly mailerService: MailerService,
    private readonly config: ConfigService,
  ) {
    super();
  }

  /** Entry point — BullMQ calls this for every dequeued job. */
  async process(job: Job): Promise<void> {
    this.logger.log(`Processing email job "${job.name}" (id=${job.id})`);

    switch (job.name as EmailJobType) {
      case EmailJobType.REGISTRATION_OTP:
        await this.handleRegistrationOtp(job);
        break;
      case EmailJobType.FORGOT_PASSWORD_OTP:
        await this.handleForgotPasswordOtp(job);
        break;
      case EmailJobType.CHANGE_PASSWORD_OTP:
        await this.handleChangePasswordOtp(job);
        break;
      default:
        this.logger.warn(`Unknown email job type: ${job.name} — skipping`);
    }
  }

  // ── Private handlers ────────────────────────────────────────────────────────

  /** Sends the post-registration welcome + email-verification OTP. */
  private async handleRegistrationOtp(job: Job): Promise<void> {
    const { to, otp, username } = job.data as { to: string; otp: string; username: string };

    await this.mailerService.sendMail({
      to,
      subject: 'Welcome to AURA Wealth — Verify Your Email',
      template: join(__dirname, '../../../assets/email/otp'),
      context: this.buildOtpContext({
        greeting: `Welcome, ${username}!`,
        bodyText:
          'Thank you for creating your AURA Wealth account. ' +
          'Use the verification code below to confirm your email address.',
        code: otp,
        expiryNote: 'This code expires in 10 minutes.',
        footerNote: 'If you did not create an account, you can safely ignore this email.',
        subject: 'Welcome to AURA Wealth — Verify Your Email',
      }),
    });

    this.logger.log(`Sent registration OTP → ${to}`);
  }

  /** Sends the forgot-password OTP. */
  private async handleForgotPasswordOtp(job: Job): Promise<void> {
    const { to, otp, firstName } = job.data as { to: string; otp: string; firstName?: string };

    await this.mailerService.sendMail({
      to,
      subject: 'AURA Wealth — Password Reset Code',
      template: join(__dirname, '../../../assets/email/otp'),
      context: this.buildOtpContext({
        greeting: `Hi ${firstName || 'there'},`,
        bodyText:
          'We received a request to reset your AURA Wealth password. ' +
          'Enter the code below on the reset-password page.',
        code: otp,
        expiryNote: 'This code expires in 10 minutes and can only be used once.',
        footerNote: "If you didn't request a password reset, you can safely ignore this email — your account is secure.",
        subject: 'AURA Wealth — Password Reset Code',
      }),
    });

    this.logger.log(`Sent forgot-password OTP → ${to}`);
  }

  /** Sends the change-password confirmation OTP to an authenticated user. */
  private async handleChangePasswordOtp(job: Job): Promise<void> {
    const { to, otp, firstName } = job.data as { to: string; otp: string; firstName?: string };

    await this.mailerService.sendMail({
      to,
      subject: 'AURA Wealth — Confirm Password Change',
      template: join(__dirname, '../../../assets/email/otp'),
      context: this.buildOtpContext({
        greeting: `Hi ${firstName || 'there'},`,
        bodyText:
          'You requested to change your AURA Wealth password. ' +
          'Enter the code below to confirm this action.',
        code: otp,
        expiryNote: 'This code expires in 10 minutes.',
        footerNote: 'If you did not request this change, please contact support immediately.',
        subject: 'AURA Wealth — Confirm Password Change',
      }),
    });

    this.logger.log(`Sent change-password OTP → ${to}`);
  }

  /**
   * Builds the Handlebars context object passed to otp.hbs.
   * All template variables are centralised here so the template stays
   * in sync with what the processor provides.
   */
  private buildOtpContext(opts: {
    greeting:   string;
    bodyText:   string;
    code:       string;
    expiryNote: string;
    footerNote: string;
    subject:    string;
  }) {
    return {
      ...opts,
      year:    new Date().getFullYear(),
      company: {
        email:   this.config.get<string>('EMAIL_FROM', 'noreply@aurawealth.io'),
        website: this.config.get<string>('FRONTEND_URL', 'http://localhost:3001'),
      },
    };
  }

  // ── Worker lifecycle events ─────────────────────────────────────────────────

  @OnWorkerEvent('active')
  onActive(job: Job) {
    this.logger.log(`Job started: ${job.name} (id=${job.id})`);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Job completed: ${job.name} (id=${job.id})`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Job failed: ${job.name} (id=${job.id}) — attempt ${job.attemptsMade}`);
    this.logger.error(error.message);
  }
}
