import { Inject, Injectable, Logger } from '@nestjs/common';
import { REPOSITORY_KEYS, KycStatus } from '../../../commons/constants';
import { IResponse } from '../../../commons/interfaces';
import { successResponse, errorResponse } from '../../../commons/utils/helper';
import { KycRepository } from '../repositories/kyc.repository';
import { UserRepository } from '../../user/repositories/user.repository';
import { SubmitKycDto } from '../dtos/submit-kyc.dto';

@Injectable()
export class KycService {
  private readonly logger = new Logger(KycService.name);

  constructor(
    @Inject(REPOSITORY_KEYS.KYC_REPOSITORY)
    private readonly kycRepository: KycRepository,
    @Inject(REPOSITORY_KEYS.USER_REPOSITORY)
    private readonly userRepository: UserRepository,
  ) {}

  async getStatus(userId: string): Promise<IResponse<any>> {
    try {
      const kyc = await this.kycRepository.fetchByField({ userId });
      if (!kyc) {
        return successResponse({ status: KycStatus.UNVERIFIED, kyc: null }, 'No KYC record found');
      }
      return successResponse({ status: kyc.status, kyc }, 'KYC status fetched');
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Failed to fetch KYC status');
    }
  }

  async submitKyc(userId: string, dto: SubmitKycDto): Promise<IResponse<any>> {
    try {
      const existing = await this.kycRepository.fetchByField({ userId });

      if (existing && existing.status === KycStatus.VERIFIED) {
        return errorResponse(null, 'KYC is already verified');
      }

      if (existing && existing.status === KycStatus.PENDING) {
        return errorResponse(null, 'KYC is already pending review');
      }

      if (existing) {
        await this.kycRepository.updateByField(
          { userId },
          {
            firstName: dto.firstName,
            lastName: dto.lastName,
            dob: dto.dob,
            country: dto.country,
            documentType: dto.documentType,
            documentUrl: dto.documentUrl,
            status: KycStatus.PENDING,
            rejectionReason: null,
          },
        );
        const updated = await this.kycRepository.fetchByField({ userId });
        return successResponse(updated, 'KYC re-submitted successfully');
      }

      const kyc = await this.kycRepository.createKyc({
        userId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        dob: dto.dob,
        country: dto.country,
        documentType: dto.documentType,
        documentUrl: dto.documentUrl,
        status: KycStatus.PENDING,
      });

      return successResponse(kyc, 'KYC submitted successfully');
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'KYC submission failed');
    }
  }

  async adminVerifyKyc(userId: string, approve: boolean, rejectionReason?: string): Promise<IResponse<any>> {
    try {
      const kyc = await this.kycRepository.fetchByField({ userId });
      if (!kyc) {
        return errorResponse(null, 'KYC record not found');
      }

      if (approve) {
        await this.kycRepository.updateByField({ userId }, { status: KycStatus.VERIFIED });
        if (kyc.firstName && kyc.lastName) {
          await this.userRepository.updateByField(
            { id: userId },
            { firstName: kyc.firstName, lastName: kyc.lastName },
          );
        }
        return successResponse(null, 'KYC approved and user profile updated');
      } else {
        await this.kycRepository.updateByField(
          { userId },
          { status: KycStatus.REJECTED, rejectionReason: rejectionReason || 'Documents could not be verified' },
        );
        return successResponse(null, 'KYC rejected');
      }
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'KYC review failed');
    }
  }
}
