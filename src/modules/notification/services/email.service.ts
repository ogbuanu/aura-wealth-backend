import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EMAIL_QUEUE, EmailJobType } from '../../../commons/constants';

/**
 * EmailService is the single entry-point for all outbound email.
 *
 * Responsibilities:
 *  - Enqueue email jobs onto the BullMQ "email" queue.
 *  - Each helper method corresponds to one EmailJobType and accepts the
 *    minimal context needed to render the otp.hbs template.
 *
 * Actual SMTP delivery is handled by EmailProcessor, which runs inside a
 * BullMQ worker and uses MailerService (@nestjs-modules/mailer).
 * Decoupling queue from delivery gives us automatic retries and ensures
 * the HTTP response is not blocked by SMTP latency.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue,
  ) {}

  /**
   * Queues a welcome + email-verification OTP for a newly registered user.
   * @param to        Recipient email address
   * @param otp       6-digit verification code
   * @param username  Auto-generated handle shown in the greeting line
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
   * Queues a password-reset OTP for an unauthenticated forgot-password request.
   * @param to        Recipient email address
   * @param otp       6-digit reset code
   * @param firstName User's first name for the greeting (optional)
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
   * Queues a change-password OTP for an authenticated user initiating a
   * password change from their account settings.
   * @param to        Recipient email address
   * @param otp       6-digit confirmation code
   * @param firstName User's first name for the greeting (optional)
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
