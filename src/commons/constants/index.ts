/** Token keys used to inject TypeORM repositories via NestJS DI. */
export const REPOSITORY_KEYS = {
  DATA_SOURCE: 'DATA_SOURCE',
  USER_REPOSITORY: 'USER_REPOSITORY',
  KYC_REPOSITORY: 'KYC_REPOSITORY',
  DEPOSIT_REPOSITORY: 'DEPOSIT_REPOSITORY',
  INVESTMENT_REPOSITORY: 'INVESTMENT_REPOSITORY',
  WITHDRAWAL_REPOSITORY: 'WITHDRAWAL_REPOSITORY',
  REFERRAL_PROGRESS_REPOSITORY: 'REFERRAL_PROGRESS_REPOSITORY',
};

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  FROZEN = 'FROZEN',
}

export enum KycStatus {
  UNVERIFIED = 'UNVERIFIED',
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export enum KycDocumentType {
  PASSPORT = 'PASSPORT',
  NATIONAL_ID = 'NATIONAL_ID',
}

export enum DepositAsset {
  USDT = 'USDT',
  USDC = 'USDC',
}

export enum DepositStatus {
  INTAKE = 'INTAKE',
  PENDING_BLOCKCHAIN = 'PENDING_BLOCKCHAIN',
  CONFIRMED = 'CONFIRMED',
  FAILED = 'FAILED',
}

export enum InvestmentStatus {
  ACTIVE = 'ACTIVE',
  MATURED = 'MATURED',
  REINVESTED = 'REINVESTED',
  WITHDRAWN = 'WITHDRAWN',
}

export enum WithdrawalStatus {
  PENDING_REVIEW = 'PENDING_REVIEW',
  AUTHORIZED = 'AUTHORIZED',
  REJECTED = 'REJECTED',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
}

export enum ClaimOption {
  WITHDRAW_TO_BALANCE = 'WITHDRAW_TO_BALANCE',
  REINVEST_SWEET_DEAL = 'REINVEST_SWEET_DEAL',
}

// ── Notification / BullMQ ─────────────────────────────────────────────────────

/** BullMQ queue name for all outbound email jobs. */
export const EMAIL_QUEUE = 'email';

/**
 * Discriminates email job types inside the EmailProcessor.
 * Each value maps to a distinct email template.
 */
export enum EmailJobType {
  /** Welcome email + post-registration OTP for email verification. */
  REGISTRATION_OTP = 'registration-otp',
  /** OTP to initiate a password reset (unauthenticated flow). */
  FORGOT_PASSWORD_OTP = 'forgot-password-otp',
  /** OTP to confirm a password change (authenticated flow). */
  CHANGE_PASSWORD_OTP = 'change-password-otp',
}

/**
 * Identifies which user-facing flow issued the stored OTP.
 * Prevents an OTP from one flow being replayed against another.
 */
export enum OtpPurpose {
  EMAIL_VERIFICATION = 'EMAIL_VERIFICATION',
  FORGOT_PASSWORD = 'FORGOT_PASSWORD',
  CHANGE_PASSWORD = 'CHANGE_PASSWORD',
}
