/** Token keys used to inject TypeORM repositories via NestJS DI. */
export const REPOSITORY_KEYS = {
  DATA_SOURCE: 'DATA_SOURCE',
  USER_REPOSITORY: 'USER_REPOSITORY',
  KYC_REPOSITORY: 'KYC_REPOSITORY',
  DEPOSIT_REPOSITORY: 'DEPOSIT_REPOSITORY',
  INVESTMENT_REPOSITORY: 'INVESTMENT_REPOSITORY',
  WITHDRAWAL_REPOSITORY: 'WITHDRAWAL_REPOSITORY',
  REFERRAL_PROGRESS_REPOSITORY: 'REFERRAL_PROGRESS_REPOSITORY',
  USER_NOTIFICATION_REPOSITORY: 'USER_NOTIFICATION_REPOSITORY',
  AUDIT_LOG_REPOSITORY: 'AUDIT_LOG_REPOSITORY',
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
  REGISTRATION_OTP = 'registration-otp',
  FORGOT_PASSWORD_OTP = 'forgot-password-otp',
  CHANGE_PASSWORD_OTP = 'change-password-otp',
}

/**
 * Identifies which user-facing flow issued the stored OTP so an OTP from
 * one flow cannot be replayed against a different one.
 */
export enum OtpPurpose {
  EMAIL_VERIFICATION = 'EMAIL_VERIFICATION',
  FORGOT_PASSWORD    = 'FORGOT_PASSWORD',
  CHANGE_PASSWORD    = 'CHANGE_PASSWORD',
  /** OTP sent to email when user initiates 2FA setup from account settings. */
  TWO_FA_SETUP       = 'TWO_FA_SETUP',
  /** OTP sent to email when a 2FA-enabled user attempts to sign in. */
  TWO_FA_SIGNIN      = 'TWO_FA_SIGNIN',
}

// ── In-app notifications ──────────────────────────────────────────────────────

/**
 * Categorises in-app notifications so the frontend can apply icons/colours
 * per type without inspecting the message body.
 */
export enum NotificationType {
  /** Account lifecycle events (signup, email verified, etc.) */
  ACCOUNT = 'ACCOUNT',
  /** Deposit-related events */
  DEPOSIT = 'DEPOSIT',
  /** Withdrawal-related events */
  WITHDRAWAL = 'WITHDRAWAL',
  /** Investment allocation / maturity events */
  INVESTMENT = 'INVESTMENT',
  /** Security events (password change, 2FA toggle) */
  SECURITY = 'SECURITY',
  /** Generic platform / admin messages */
  SYSTEM = 'SYSTEM',
}

// ── Audit log ────────────────────────────────────────────────────────────────

/**
 * Exhaustive list of auditable user actions.
 * Add a new value here whenever a new action needs to be logged.
 */
export enum AuditAction {
  SIGNUP = 'SIGNUP',
  SIGNIN = 'SIGNIN',
  EMAIL_VERIFIED = 'EMAIL_VERIFIED',
  PASSWORD_RESET_REQUESTED = 'PASSWORD_RESET_REQUESTED',
  PASSWORD_RESET = 'PASSWORD_RESET',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  PROFILE_UPDATED = 'PROFILE_UPDATED',
  TWO_FA_ENABLED = 'TWO_FA_ENABLED',
  DEPOSIT_INITIATED = 'DEPOSIT_INITIATED',
  DEPOSIT_CONFIRMED = 'DEPOSIT_CONFIRMED',
  WITHDRAWAL_REQUESTED = 'WITHDRAWAL_REQUESTED',
  INVESTMENT_ALLOCATED = 'INVESTMENT_ALLOCATED',
  INVESTMENT_CLAIMED = 'INVESTMENT_CLAIMED',
}
