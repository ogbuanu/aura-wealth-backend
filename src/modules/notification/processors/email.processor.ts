import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { EMAIL_QUEUE, EmailJobType } from '../../../commons/constants';
import { EmailService } from '../services/email.service';

/**
 * EmailProcessor consumes jobs from the BullMQ "email" queue.
 *
 * Each job.name maps to an EmailJobType value. The processor selects the
 * correct HTML template, calls EmailService.sendMail(), and returns.
 * BullMQ handles retries automatically when sendMail throws.
 *
 * Template design notes:
 *  - Inline styles only — most email clients strip <style> blocks.
 *  - The OTP is displayed in a large monospaced block for easy reading.
 *  - All links point to FRONTEND_URL (env var) so the templates work in
 *    local dev, staging, and production without code changes.
 */
@Processor(EMAIL_QUEUE)
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  /** Entry point called by BullMQ for every dequeued job. */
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
        this.logger.warn(`Unknown email job type: ${job.name}`);
    }
  }

  // ── Private handlers ────────────────────────────────────────────────────────

  /** Sends the post-registration welcome email with email-verification OTP. */
  private async handleRegistrationOtp(job: Job): Promise<void> {
    const { to, otp, username } = job.data as { to: string; otp: string; username: string };
    const from = this.getFromAddress();

    await this.emailService.sendMail({
      from,
      to,
      subject: 'Welcome to AURA Wealth — Verify Your Email',
      html: this.buildOtpEmail({
        greeting: `Welcome, ${username}!`,
        bodyText:
          'Thank you for creating your AURA Wealth account. ' +
          'Use the verification code below to confirm your email address.',
        otp,
        expiryNote: 'This code expires in 10 minutes.',
        footerNote: 'If you did not create an account, you can safely ignore this email.',
      }),
    });

    this.logger.log(`Sent registration OTP to ${to}`);
  }

  /** Sends the forgot-password OTP email. */
  private async handleForgotPasswordOtp(job: Job): Promise<void> {
    const { to, otp, firstName } = job.data as { to: string; otp: string; firstName?: string };
    const from = this.getFromAddress();

    await this.emailService.sendMail({
      from,
      to,
      subject: 'AURA Wealth — Password Reset Code',
      html: this.buildOtpEmail({
        greeting: `Hi ${firstName || 'there'},`,
        bodyText:
          'We received a request to reset your AURA Wealth password. ' +
          'Enter the code below on the reset-password page to choose a new password.',
        otp,
        expiryNote: 'This code expires in 10 minutes and can only be used once.',
        footerNote: "If you didn't request a password reset, you can safely ignore this email — your account is secure.",
      }),
    });

    this.logger.log(`Sent forgot-password OTP to ${to}`);
  }

  /** Sends the change-password confirmation OTP to an authenticated user. */
  private async handleChangePasswordOtp(job: Job): Promise<void> {
    const { to, otp, firstName } = job.data as { to: string; otp: string; firstName?: string };
    const from = this.getFromAddress();

    await this.emailService.sendMail({
      from,
      to,
      subject: 'AURA Wealth — Confirm Password Change',
      html: this.buildOtpEmail({
        greeting: `Hi ${firstName || 'there'},`,
        bodyText:
          'You requested to change your AURA Wealth account password. ' +
          'Enter the code below to confirm this action.',
        otp,
        expiryNote: 'This code expires in 10 minutes.',
        footerNote: 'If you did not request this, please contact support immediately.',
      }),
    });

    this.logger.log(`Sent change-password OTP to ${to}`);
  }

  // ── Template builder ────────────────────────────────────────────────────────

  /**
   * Builds a consistent, branded HTML email containing a prominent OTP code block.
   * All styles are inlined so the layout survives Gmail / Outlook stripping.
   */
  private buildOtpEmail(opts: {
    greeting: string;
    bodyText: string;
    otp: string;
    expiryNote: string;
    footerNote: string;
  }): string {
    return `
      <!DOCTYPE html>
      <html lang="en">
      <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
      <body style="margin:0;padding:0;background:#09090b;font-family:Arial,sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background:#09090b;padding:40px 0;">
          <tr><td align="center">
            <table width="480" cellpadding="0" cellspacing="0"
                   style="background:#18181b;border:1px solid #27272a;border-radius:12px;overflow:hidden;">

              <!-- Header -->
              <tr>
                <td style="background:linear-gradient(135deg,#10b981,#059669);padding:32px;text-align:center;">
                  <p style="margin:0;font-size:28px;font-weight:700;color:#fff;letter-spacing:2px;">AURA</p>
                  <p style="margin:4px 0 0;font-size:12px;color:rgba(255,255,255,.7);letter-spacing:1px;">AI SECURE VAULT</p>
                </td>
              </tr>

              <!-- Body -->
              <tr>
                <td style="padding:40px 32px;">
                  <p style="margin:0 0 12px;font-size:20px;font-weight:600;color:#fff;">${opts.greeting}</p>
                  <p style="margin:0 0 32px;font-size:15px;color:#a1a1aa;line-height:1.6;">${opts.bodyText}</p>

                  <!-- OTP block -->
                  <div style="background:#09090b;border:1px solid #3f3f46;border-radius:8px;padding:24px;text-align:center;margin-bottom:24px;">
                    <p style="margin:0 0 8px;font-size:12px;color:#71717a;letter-spacing:1px;text-transform:uppercase;">Your verification code</p>
                    <p style="margin:0;font-size:42px;font-weight:700;color:#10b981;letter-spacing:12px;font-family:'Courier New',monospace;">${opts.otp}</p>
                  </div>

                  <p style="margin:0 0 24px;font-size:13px;color:#71717a;">${opts.expiryNote}</p>
                  <hr style="border:none;border-top:1px solid #27272a;margin:0 0 24px;" />
                  <p style="margin:0;font-size:12px;color:#52525b;">${opts.footerNote}</p>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="background:#09090b;padding:20px 32px;text-align:center;border-top:1px solid #27272a;">
                  <p style="margin:0;font-size:11px;color:#3f3f46;">
                    &copy; ${new Date().getFullYear()} AURA Wealth. All rights reserved.
                  </p>
                </td>
              </tr>

            </table>
          </td></tr>
        </table>
      </body>
      </html>
    `;
  }

  /** Reads the "From" address from env, falling back to a sensible default. */
  private getFromAddress(): string {
    const from = this.configService.get<string>('SMTP_FROM', 'noreply@aurawealth.io');
    return `"AURA Wealth" <${from}>`;
  }
}
