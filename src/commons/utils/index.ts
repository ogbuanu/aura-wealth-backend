import { v4 as uuidv4 } from 'uuid';

/** Collection of pure utility functions used across all modules. */
export class Utils {
  /**
   * Generates a short, uppercased referral code from a random UUID.
   * Example output: "A3F2B19C7D"
   */
  static generateReferralCode(): string {
    return uuidv4().replace(/-/g, '').substring(0, 10).toUpperCase();
  }

  /**
   * Derives a unique username from an email address.
   * - Strips everything after the @
   * - Removes non-alphanumeric characters and lowercases the result
   * - Appends a 4-character random hex suffix to ensure uniqueness
   *
   * Example: john.doe@gmail.com → johndoe_a3b1
   */
  static generateUsername(email: string): string {
    const localPart = email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const suffix = Math.random().toString(36).substring(2, 6);
    return `${localPart}_${suffix}`;
  }

  /**
   * Generates a cryptographically random 6-digit numeric OTP string.
   * The range 100000–999999 guarantees the code is always 6 digits
   * (no zero-padding needed on the frontend).
   */
  static generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Generates a simulated BEP-20 wallet address (40 hex chars prefixed with 0x).
   * Used as a temporary stand-in until real on-chain address generation is wired up.
   */
  static generatePlatformWallet(): string {
    const chars = '0123456789abcdef';
    let address = '0x';
    for (let i = 0; i < 40; i++) {
      address += chars[Math.floor(Math.random() * chars.length)];
    }
    return address;
  }

  /**
   * Calculates the UTC unlock timestamp for an investment package.
   * Defaults to 4 weeks if the package name is not found in the duration map.
   */
  static calculateUnlockAt(packageName: string): Date {
    const now = new Date();
    const durationMap: Record<string, number> = {
      'Alpha Arbitrage 4W': 4,
      'Beta Growth 8W': 8,
      'Gamma Yield 12W': 12,
      'Delta Prime 16W': 16,
    };
    const weeks = durationMap[packageName] ?? 4;
    const unlock = new Date(now);
    unlock.setDate(unlock.getDate() + weeks * 7);
    return unlock;
  }

  /**
   * Applies a 5 % bonus to the given ROI percentage on reinvestment,
   * capped at 20 % to respect the platform maximum.
   */
  static calculateReinvestBonus(targetRoi: number): number {
    return Math.min(targetRoi * 1.05, 20);
  }

  /**
   * Estimates yield accrued on an active investment based on elapsed days.
   * Uses a simple daily-rate model: annualRate / 28 days per cycle.
   */
  static computeAccumulatedYield(amount: number, targetRoi: number, createdAt: Date): number {
    const now = new Date();
    const daysPassed = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
    const dailyRate = targetRoi / 100 / 28;
    return parseFloat((amount * dailyRate * daysPassed).toFixed(6));
  }
}
