import { v4 as uuidv4 } from 'uuid';

export class Utils {
  static generateReferralCode(): string {
    return uuidv4().replace(/-/g, '').substring(0, 10).toUpperCase();
  }

  static generatePlatformWallet(): string {
    const chars = '0123456789abcdef';
    let address = '0x';
    for (let i = 0; i < 40; i++) {
      address += chars[Math.floor(Math.random() * chars.length)];
    }
    return address;
  }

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

  static calculateReinvestBonus(targetRoi: number): number {
    return Math.min(targetRoi * 1.05, 20);
  }

  static computeAccumulatedYield(amount: number, targetRoi: number, createdAt: Date): number {
    const now = new Date();
    const daysPassed = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
    const dailyRate = targetRoi / 100 / 28;
    return parseFloat((amount * dailyRate * daysPassed).toFixed(6));
  }
}
