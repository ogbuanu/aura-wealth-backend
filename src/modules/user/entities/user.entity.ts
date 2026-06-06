import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { UserStatus } from '../../../commons/constants';

/**
 * Represents a registered platform user.
 *
 * OTP fields (otpCode / otpExpiry / otpPurpose) are reused for every
 * OTP-gated flow (email verification, forgot-password, change-password).
 * Only one OTP is active per user at a time; submitting a new one
 * overwrites the previous one.
 */
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Unique login email – indexed for fast lookup during auth. */
  @Column({ type: 'varchar', unique: true })
  @Index()
  email: string;

  /** bcrypt-hashed password – never returned to the client. */
  @Column({ type: 'varchar' })
  passwordHash: string;

  /**
   * Auto-generated handle derived from the email local-part on signup.
   * Example: john.doe@gmail.com → johndoe_a3b1
   */
  @Column({ type: 'varchar', unique: true })
  @Index()
  username: string;

  @Column({ type: 'varchar', nullable: true })
  firstName: string;

  @Column({ type: 'varchar', nullable: true })
  lastName: string;

  @Column({ type: 'varchar', nullable: true })
  profilePicture: string;

  /** Short referral code generated at signup, used in invite links. */
  @Column({ type: 'varchar', unique: true })
  @Index()
  referralCode: string;

  /** ID of the user who referred this user, null if organic signup. */
  @Column({ type: 'uuid', nullable: true })
  referredById: string;

  /** Set to true once the user submits the post-registration email OTP. */
  @Column({ type: 'boolean', default: false })
  isEmailVerified: boolean;

  @Column({ type: 'boolean', default: false })
  is2FAEnabled: boolean;

  /** Base32 TOTP secret stored only after generate-2fa is called. */
  @Column({ type: 'varchar', nullable: true })
  twoFactorSecret: string;

  // ── OTP fields ────────────────────────────────────────────────────────────

  /** 6-digit one-time code for the active OTP flow. */
  @Column({ type: 'varchar', nullable: true })
  otpCode: string | null;

  /** UTC timestamp after which the OTP is considered expired (10 min TTL). */
  @Column({ type: 'timestamp', nullable: true })
  otpExpiry: Date | null;

  /**
   * Disambiguates which flow the stored OTP belongs to so stale OTPs
   * from a different flow cannot be replayed.
   */
  @Column({ type: 'varchar', nullable: true })
  otpPurpose: string | null;

  // ── Status & timestamps ───────────────────────────────────────────────────

  @Column({ type: 'varchar', default: UserStatus.ACTIVE })
  status: UserStatus;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;
}
