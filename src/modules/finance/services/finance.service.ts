import { Inject, Injectable, Logger } from '@nestjs/common';
import { REPOSITORY_KEYS, DepositStatus, AuditAction, NotificationType } from '../../../commons/constants';
import { IResponse } from '../../../commons/interfaces';
import { successResponse, errorResponse } from '../../../commons/utils/helper';
import { Utils } from '../../../commons/utils';
import { DepositRepository } from '../repositories/deposit.repository';
import { WithdrawalRepository } from '../repositories/withdrawal.repository';
import { AuditLogService } from '../../activity/services/audit-log.service';
import { UserNotificationService } from '../../notification/services/user-notification.service';
import { DepositStep1Dto } from '../dtos/deposit-step1.dto';
import { DepositStep2Dto } from '../dtos/deposit-step2.dto';
import { WithdrawDto } from '../dtos/withdraw.dto';

@Injectable()
export class FinanceService {
  private readonly logger = new Logger(FinanceService.name);

  constructor(
    @Inject(REPOSITORY_KEYS.DEPOSIT_REPOSITORY)
    private readonly depositRepository: DepositRepository,
    @Inject(REPOSITORY_KEYS.WITHDRAWAL_REPOSITORY)
    private readonly withdrawalRepository: WithdrawalRepository,
    private readonly auditLogService: AuditLogService,
    private readonly notificationService: UserNotificationService,
  ) {}

  async depositStep1(userId: string, dto: DepositStep1Dto): Promise<IResponse<any>> {
    try {
      const platformDepositWallet = Utils.generatePlatformWallet();

      const deposit = await this.depositRepository.createDeposit({
        userId,
        amount: dto.amount,
        asset: dto.asset,
        userOriginWallet: dto.userOriginWallet,
        platformDepositWallet,
        status: DepositStatus.INTAKE,
        blockConfirmations: 0,
      });

      this.auditLogService.log(userId, AuditAction.DEPOSIT_INITIATED, `Deposit initiated: ${dto.amount} ${dto.asset}`).catch(() => {});
      this.notificationService.create(userId, NotificationType.DEPOSIT, 'Deposit Initiated', `Your deposit of ${dto.amount} ${dto.asset} has been initiated. Send funds to the provided wallet address.`).catch(() => {});

      return successResponse(
        {
          depositId: deposit.id,
          platformDepositWallet: deposit.platformDepositWallet,
          amount: deposit.amount,
          asset: deposit.asset,
          network: deposit.network,
          status: deposit.status,
        },
        'Deposit intake created. Send funds to platformDepositWallet and proceed to step 2.',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Deposit intake failed');
    }
  }

  async depositStep2(userId: string, dto: DepositStep2Dto): Promise<IResponse<any>> {
    try {
      const deposit = await this.depositRepository.fetchByField({ id: dto.depositId, userId });
      if (!deposit) return errorResponse(null, 'Deposit record not found');
      if (deposit.status !== DepositStatus.INTAKE) return errorResponse(null, `Deposit is already in status: ${deposit.status}`);

      await this.depositRepository.updateByField(
        { id: dto.depositId },
        { txHash: dto.txHash, status: DepositStatus.PENDING_BLOCKCHAIN },
      );

      this.notificationService.create(userId, NotificationType.DEPOSIT, 'Blockchain Confirmation Pending', `Transaction submitted. Waiting for blockchain confirmations on your ${deposit.asset} deposit.`).catch(() => {});

      this.simulateBlockchainConfirmation(dto.depositId, userId, deposit.amount, deposit.asset);

      return successResponse(
        { depositId: dto.depositId, status: DepositStatus.PENDING_BLOCKCHAIN },
        'Transaction hash submitted. Blockchain confirmation is in progress.',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Deposit confirmation failed');
    }
  }

  private simulateBlockchainConfirmation(depositId: string, userId: string, amount: any, asset: string): void {
    let confirmations = 0;
    const interval = setInterval(async () => {
      try {
        confirmations++;
        await this.depositRepository.updateByField({ id: depositId }, { blockConfirmations: confirmations });

        if (confirmations >= 12) {
          clearInterval(interval);
          await this.depositRepository.updateByField(
            { id: depositId },
            { status: DepositStatus.CONFIRMED, blockConfirmations: 12 },
          );
          this.logger.log(`Deposit ${depositId} confirmed after 12 block confirmations`);

          // Notify user once confirmed
          this.auditLogService.log(userId, AuditAction.DEPOSIT_CONFIRMED, `Deposit confirmed: ${amount} ${asset}`).catch(() => {});
          this.notificationService.create(userId, NotificationType.DEPOSIT, 'Deposit Confirmed!', `Your deposit of ${amount} ${asset} has been confirmed and added to your available balance.`).catch(() => {});
        }
      } catch (err: any) {
        this.logger.error(`Blockchain simulation error for deposit ${depositId}: ${err.message}`);
        clearInterval(interval);
      }
    }, 5000);
  }

  async getDepositHistory(userId: string): Promise<IResponse<any>> {
    try {
      const deposits = await this.depositRepository.fetchAllByUserId(userId);
      return successResponse({ deposits, total: deposits.length }, 'Deposit history fetched');
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Failed to fetch deposit history');
    }
  }

  async withdraw(userId: string, dto: WithdrawDto): Promise<IResponse<any>> {
    try {
      const availableBalance = await this.depositRepository.sumConfirmedDepositsByUserId(userId);
      if (dto.amount > availableBalance) return errorResponse(null, 'Insufficient balance');

      const withdrawal = await this.withdrawalRepository.createWithdrawal({
        userId,
        amount: dto.amount,
        destinationAddress: dto.destinationAddress,
      });

      this.auditLogService.log(userId, AuditAction.WITHDRAWAL_REQUESTED, `Withdrawal requested: ${dto.amount} to ${dto.destinationAddress}`).catch(() => {});
      this.notificationService.create(userId, NotificationType.WITHDRAWAL, 'Withdrawal Submitted', `Your withdrawal request of ${dto.amount} USDT to ${dto.destinationAddress} has been submitted for review.`).catch(() => {});

      return successResponse(
        {
          withdrawalId: withdrawal.id,
          status: withdrawal.status,
          amount: withdrawal.amount,
          destinationAddress: withdrawal.destinationAddress,
        },
        'Withdrawal request submitted for review',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Withdrawal request failed');
    }
  }
}
