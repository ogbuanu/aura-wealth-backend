import { Inject, Injectable, Logger } from '@nestjs/common';
import { REPOSITORY_KEYS, KycStatus, AuditAction, NotificationType } from '../../../commons/constants';
import { IResponse } from '../../../commons/interfaces';
import { successResponse, errorResponse } from '../../../commons/utils/helper';
import { Utils } from '../../../commons/utils';
import { generateCloudinaryCredentials } from '../../../commons/utils/cloudinary';
import { UserRepository } from '../../user/repositories/user.repository';
import { KycRepository } from '../../kyc/repositories/kyc.repository';
import { DepositRepository } from '../../finance/repositories/deposit.repository';
import { InvestmentRepository } from '../../investment/repositories/investment.repository';
import { WithdrawalRepository } from '../../finance/repositories/withdrawal.repository';
import { AuditLogService } from '../../activity/services/audit-log.service';
import { UserNotificationService } from '../../notification/services/user-notification.service';
import { UpdateSettingsDto } from '../dtos/update-settings.dto';
import { UpdateProfileDto } from '../dtos/update-profile.dto';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    @Inject(REPOSITORY_KEYS.USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    @Inject(REPOSITORY_KEYS.KYC_REPOSITORY)
    private readonly kycRepository: KycRepository,
    @Inject(REPOSITORY_KEYS.DEPOSIT_REPOSITORY)
    private readonly depositRepository: DepositRepository,
    @Inject(REPOSITORY_KEYS.INVESTMENT_REPOSITORY)
    private readonly investmentRepository: InvestmentRepository,
    @Inject(REPOSITORY_KEYS.WITHDRAWAL_REPOSITORY)
    private readonly withdrawalRepository: WithdrawalRepository,
    private readonly auditLogService: AuditLogService,
    private readonly notificationService: UserNotificationService,
  ) {}

  /**
   * Returns the authenticated user's full profile plus their current KYC status.
   * Used by the frontend to gate KYC-restricted pages and personalise the UI.
   * Sensitive fields (passwordHash, otpCode, otpExpiry, otpPurpose) are omitted.
   */
  async getUserProfile(userId: string): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user) return errorResponse(null, 'User not found');

      const kyc = await this.kycRepository.fetchByField({ userId });
      const kycStatus: KycStatus = kyc ? kyc.status : KycStatus.UNVERIFIED;

      return successResponse(
        {
          id:               user.id,
          email:            user.email,
          username:         user.username,
          firstName:        user.firstName,
          lastName:         user.lastName,
          profilePicture:   user.profilePicture,
          referralCode:     user.referralCode,
          isEmailVerified:  user.isEmailVerified,
          is2FAEnabled:     user.is2FAEnabled,
          status:           user.status,
          kycStatus,
          createdAt:        user.createdAt,
        },
        'User profile fetched',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Failed to fetch user profile');
    }
  }

  async getOverview(userId: string): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user) {
        return errorResponse(null, 'User not found');
      }

      const confirmedDeposits = await this.depositRepository.sumConfirmedDepositsByUserId(userId);
      const lockedCapital = await this.investmentRepository.sumActiveInvestmentsByUserId(userId);
      const availableBalance = confirmedDeposits - lockedCapital;

      const activeInvestments = await this.investmentRepository.fetchAllActiveByUserId(userId);
      const accumulatedYield = activeInvestments.reduce((sum, inv) => {
        return sum + Utils.computeAccumulatedYield(Number(inv.amount), Number(inv.targetRoi), inv.createdAt);
      }, 0);

      const recentDeposits = await this.depositRepository.fetchAllByUserId(userId);
      const recentTransactions = recentDeposits.slice(0, 5).map((d) => ({
        type: 'DEPOSIT',
        amount: d.amount,
        status: d.status,
        asset: d.asset,
        createdAt: d.createdAt,
      }));

      return successResponse(
        {
          profile: {
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            profilePicture: user.profilePicture,
            referralCode: user.referralCode,
            is2FAEnabled: user.is2FAEnabled,
            status: user.status,
          },
          wallet: {
            availableBalance: parseFloat(availableBalance.toFixed(8)),
            lockedCapital: parseFloat(lockedCapital.toFixed(8)),
            accumulatedYield: parseFloat(accumulatedYield.toFixed(8)),
          },
          recentTransactions,
        },
        'Dashboard overview fetched',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Failed to fetch dashboard overview');
    }
  }

  async updateSettings(userId: string, dto: UpdateSettingsDto): Promise<IResponse<any>> {
    const updates: Record<string, any> = {};
    if (dto.firstName    !== undefined) updates.firstName    = dto.firstName;
    if (dto.lastName     !== undefined) updates.lastName     = dto.lastName;
    if (dto.profilePicture !== undefined) updates.profilePicture = dto.profilePicture;
    if (Object.keys(updates).length === 0) return errorResponse(null, 'No fields provided to update');
    return this.applyProfileUpdate(userId, updates);
  }

  /**
   * Updates firstName, lastName, and/or profilePicture (Cloudinary URL).
   * Logs the change in the audit trail and pushes an in-app notification.
   */
  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<IResponse<any>> {
    const updates: Record<string, any> = {};
    if (dto.firstName      !== undefined) updates.firstName      = dto.firstName;
    if (dto.lastName       !== undefined) updates.lastName       = dto.lastName;
    if (dto.profilePicture !== undefined) updates.profilePicture = dto.profilePicture;
    if (Object.keys(updates).length === 0) return errorResponse(null, 'No fields provided to update');
    return this.applyProfileUpdate(userId, updates);
  }

  /** Shared implementation used by both updateSettings and updateProfile. */
  private async applyProfileUpdate(userId: string, updates: Record<string, any>): Promise<IResponse<any>> {
    try {
      await this.userRepository.updateByField({ id: userId }, updates);
      const user = await this.userRepository.fetchByField({ id: userId });

      this.auditLogService.log(userId, AuditAction.PROFILE_UPDATED, 'Profile updated').catch(() => {});
      this.notificationService
        .create(userId, NotificationType.ACCOUNT, 'Profile Updated', 'Your profile information has been updated.')
        .catch(() => {});

      return successResponse(
        { firstName: user.firstName, lastName: user.lastName, profilePicture: user.profilePicture },
        'Profile updated successfully',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Profile update failed');
    }
  }

  /**
   * Returns a signed Cloudinary credential set for direct browser uploads.
   *
   * Frontend flow:
   *  1. Call this endpoint to get { signature, timestamp, apiKey, cloudName, folder }
   *  2. POST file directly to https://api.cloudinary.com/v1_1/<cloudName>/image/upload
   *  3. Use the returned secure_url in PATCH /api/dashboard/profile
   */
  async getCloudinaryCredentials(): Promise<IResponse<any>> {
    try {
      const credentials = await generateCloudinaryCredentials();
      return successResponse(credentials, 'Cloudinary credentials generated');
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, 'Failed to generate Cloudinary credentials');
    }
  }
}
