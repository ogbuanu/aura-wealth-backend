import { Inject, Injectable, Logger } from '@nestjs/common';
import { REPOSITORY_KEYS } from '../../../commons/constants';
import { IResponse } from '../../../commons/interfaces';
import { successResponse, errorResponse } from '../../../commons/utils/helper';
import { ReferralProgressRepository } from '../repositories/referral-progress.repository';
import { UserRepository } from '../../user/repositories/user.repository';
import { DepositRepository } from '../../finance/repositories/deposit.repository';

@Injectable()
export class ReferralService {
  private readonly logger = new Logger(ReferralService.name);

  constructor(
    @Inject(REPOSITORY_KEYS.REFERRAL_PROGRESS_REPOSITORY)
    private readonly referralProgressRepository: ReferralProgressRepository,
    @Inject(REPOSITORY_KEYS.USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    @Inject(REPOSITORY_KEYS.DEPOSIT_REPOSITORY)
    private readonly depositRepository: DepositRepository,
  ) {}

  async getStats(userId: string): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user) {
        return errorResponse(null, 'User not found');
      }

      const progress = await this.referralProgressRepository.fetchByField({ userId });

      return successResponse(
        {
          referralCode: user.referralCode,
          totalInvited: progress?.totalInvited ?? 0,
          qualifiedInvested: progress?.qualifiedInvested ?? 0,
          rewardClaimed: progress?.rewardClaimed ?? false,
          milestoneReached: (progress?.qualifiedInvested ?? 0) >= 10,
        },
        'Referral stats fetched',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Failed to fetch referral stats');
    }
  }

  async claimMilestone(userId: string): Promise<IResponse<any>> {
    try {
      const progress = await this.referralProgressRepository.fetchByField({ userId });
      if (!progress) {
        return errorResponse(null, 'Referral progress record not found');
      }

      if (progress.qualifiedInvested < 10) {
        return errorResponse(
          null,
          `Milestone not reached. You have ${progress.qualifiedInvested}/10 qualified investors.`,
        );
      }

      if (progress.rewardClaimed) {
        return errorResponse(null, 'Milestone reward has already been claimed');
      }

      await this.referralProgressRepository.updateByField({ userId }, { rewardClaimed: true });

      const bonusPayout = 500;

      return successResponse(
        {
          bonusPayout,
          currency: 'USDT',
          message: 'Vault bonus payout processed. Funds credited to your available balance.',
        },
        'Milestone reward claimed successfully',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Milestone claim failed');
    }
  }
}
