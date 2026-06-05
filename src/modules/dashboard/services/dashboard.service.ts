import { Inject, Injectable, Logger } from '@nestjs/common';
import { REPOSITORY_KEYS } from '../../../commons/constants';
import { IResponse } from '../../../commons/interfaces';
import { successResponse, errorResponse } from '../../../commons/utils/helper';
import { Utils } from '../../../commons/utils';
import { UserRepository } from '../../user/repositories/user.repository';
import { DepositRepository } from '../../finance/repositories/deposit.repository';
import { InvestmentRepository } from '../../investment/repositories/investment.repository';
import { WithdrawalRepository } from '../../finance/repositories/withdrawal.repository';
import { UpdateSettingsDto } from '../dtos/update-settings.dto';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    @Inject(REPOSITORY_KEYS.USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    @Inject(REPOSITORY_KEYS.DEPOSIT_REPOSITORY)
    private readonly depositRepository: DepositRepository,
    @Inject(REPOSITORY_KEYS.INVESTMENT_REPOSITORY)
    private readonly investmentRepository: InvestmentRepository,
    @Inject(REPOSITORY_KEYS.WITHDRAWAL_REPOSITORY)
    private readonly withdrawalRepository: WithdrawalRepository,
  ) {}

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
    try {
      const updates: Record<string, any> = {};
      if (dto.firstName !== undefined) updates.firstName = dto.firstName;
      if (dto.lastName !== undefined) updates.lastName = dto.lastName;
      if (dto.profilePicture !== undefined) updates.profilePicture = dto.profilePicture;

      if (Object.keys(updates).length === 0) {
        return errorResponse(null, 'No fields provided to update');
      }

      await this.userRepository.updateByField({ id: userId }, updates);
      const user = await this.userRepository.fetchByField({ id: userId });

      return successResponse(
        {
          firstName: user.firstName,
          lastName: user.lastName,
          profilePicture: user.profilePicture,
        },
        'Profile updated successfully',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Profile update failed');
    }
  }
}
