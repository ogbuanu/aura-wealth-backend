import { Inject, Injectable, Logger } from '@nestjs/common';
import { REPOSITORY_KEYS, InvestmentStatus, ClaimOption, AuditAction, NotificationType } from '../../../commons/constants';
import { IResponse } from '../../../commons/interfaces';
import { successResponse, errorResponse } from '../../../commons/utils/helper';
import { Utils } from '../../../commons/utils';
import { InvestmentRepository } from '../repositories/investment.repository';
import { DepositRepository } from '../../finance/repositories/deposit.repository';
import { UserRepository } from '../../user/repositories/user.repository';
import { ReferralProgressRepository } from '../../referral/repositories/referral-progress.repository';
import { AuditLogService } from '../../activity/services/audit-log.service';
import { UserNotificationService } from '../../notification/services/user-notification.service';
import { AllocateInvestmentDto } from '../dtos/allocate-investment.dto';
import { ClaimOptionsDto } from '../dtos/claim-options.dto';

@Injectable()
export class InvestmentService {
  private readonly logger = new Logger(InvestmentService.name);

  constructor(
    @Inject(REPOSITORY_KEYS.INVESTMENT_REPOSITORY)
    private readonly investmentRepository: InvestmentRepository,
    @Inject(REPOSITORY_KEYS.DEPOSIT_REPOSITORY)
    private readonly depositRepository: DepositRepository,
    @Inject(REPOSITORY_KEYS.USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    @Inject(REPOSITORY_KEYS.REFERRAL_PROGRESS_REPOSITORY)
    private readonly referralProgressRepository: ReferralProgressRepository,
    private readonly auditLogService: AuditLogService,
    private readonly notificationService: UserNotificationService,
  ) {}

  async allocate(userId: string, dto: AllocateInvestmentDto): Promise<IResponse<any>> {
    try {
      if (dto.targetRoi > 20) {
        return errorResponse(null, 'Target ROI cannot exceed 20%');
      }

      const confirmedDeposits = await this.depositRepository.sumConfirmedDepositsByUserId(userId);
      const lockedCapital = await this.investmentRepository.sumActiveInvestmentsByUserId(userId);
      const availableBalance = confirmedDeposits - lockedCapital;

      if (dto.amount > availableBalance) {
        return errorResponse(null, 'Insufficient available balance');
      }

      const unlockAt = Utils.calculateUnlockAt(dto.packageName);

      const investment = await this.investmentRepository.createInvestment({
        userId,
        packageName: dto.packageName,
        amount: dto.amount,
        targetRoi: dto.targetRoi,
        status: InvestmentStatus.ACTIVE,
        unlockAt,
      });

      await this.triggerReferralMilestoneHook(userId);

      this.auditLogService.log(userId, AuditAction.INVESTMENT_ALLOCATED, `Investment allocated: ${dto.amount} in ${dto.packageName}`).catch(() => {});
      this.notificationService.create(userId, NotificationType.INVESTMENT, 'Investment Allocated', `${dto.amount} has been locked into the ${dto.packageName} package at ${dto.targetRoi}% target ROI.`).catch(() => {});

      return successResponse(
        {
          investmentId: investment.id,
          packageName: investment.packageName,
          amount: investment.amount,
          targetRoi: investment.targetRoi,
          unlockAt: investment.unlockAt,
          status: investment.status,
        },
        'Investment allocated successfully',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Investment allocation failed');
    }
  }

  private async triggerReferralMilestoneHook(userId: string): Promise<void> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user || !user.referredById) {
        return;
      }

      const referrerProgress = await this.referralProgressRepository.fetchByField({ userId: user.referredById });
      if (!referrerProgress) {
        return;
      }

      await this.referralProgressRepository.incrementQualifiedInvested(user.referredById);

      const refreshed = await this.referralProgressRepository.fetchByField({ userId: user.referredById });
      if (refreshed && refreshed.qualifiedInvested === 10) {
        this.logger.log(
          `Referral milestone reached for user ${user.referredById}: 10 qualified investors unlocked`,
        );
      }
    } catch (err: any) {
      this.logger.error(`Referral milestone hook error: ${err.message}`);
    }
  }

  async claimOptions(userId: string, dto: ClaimOptionsDto): Promise<IResponse<any>> {
    try {
      const investment = await this.investmentRepository.fetchByField({
        id: dto.investmentId,
        userId,
      });

      if (!investment) {
        return errorResponse(null, 'Investment not found');
      }

      if (investment.status !== InvestmentStatus.ACTIVE) {
        return errorResponse(null, `Investment is not active. Current status: ${investment.status}`);
      }

      const now = new Date();
      if (now < investment.unlockAt) {
        return errorResponse(null, `Investment is locked until ${investment.unlockAt.toISOString()}`);
      }

      if (dto.option === ClaimOption.WITHDRAW_TO_BALANCE) {
        await this.investmentRepository.updateByField(
          { id: dto.investmentId },
          { status: InvestmentStatus.WITHDRAWN },
        );
        this.auditLogService.log(userId, AuditAction.INVESTMENT_CLAIMED, `Investment withdrawn: ${investment.amount} from ${investment.packageName}`).catch(() => {});
        this.notificationService.create(userId, NotificationType.INVESTMENT, 'Investment Withdrawn', `Your matured investment of ${investment.amount} from the ${investment.packageName} package has been credited to your balance.`).catch(() => {});
        return successResponse(
          { investmentId: dto.investmentId, action: 'WITHDRAWN', amount: investment.amount },
          'Investment withdrawn to balance successfully',
        );
      }

      if (dto.option === ClaimOption.REINVEST_SWEET_DEAL) {
        await this.investmentRepository.updateByField(
          { id: dto.investmentId },
          { status: InvestmentStatus.REINVESTED },
        );

        const bonusRoi = Utils.calculateReinvestBonus(Number(investment.targetRoi));
        const newUnlockAt = Utils.calculateUnlockAt(investment.packageName);

        const newInvestment = await this.investmentRepository.createInvestment({
          userId,
          packageName: investment.packageName,
          amount: investment.amount,
          targetRoi: bonusRoi,
          status: InvestmentStatus.ACTIVE,
          unlockAt: newUnlockAt,
        });

        return successResponse(
          {
            previousInvestmentId: dto.investmentId,
            newInvestmentId: newInvestment.id,
            amount: newInvestment.amount,
            originalRoi: investment.targetRoi,
            bonusRoi: newInvestment.targetRoi,
            unlockAt: newInvestment.unlockAt,
          },
          'Investment reinvested with bonus ROI',
        );
      }

      return errorResponse(null, 'Invalid claim option');
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Claim option processing failed');
    }
  }
}
