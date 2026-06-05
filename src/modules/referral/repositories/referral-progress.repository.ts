import { Injectable } from '@nestjs/common';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { ReferralProgress } from '../entities/referral-progress.entity';
import { ITransactionOptionalParams } from '../../../commons/interfaces';

@Injectable()
export class ReferralProgressRepository extends Repository<ReferralProgress> {
  constructor(private readonly dataSource: DataSource) {
    super(ReferralProgress, dataSource.createEntityManager());
  }

  async createReferralProgress(data: Partial<ReferralProgress>, options?: Partial<ITransactionOptionalParams>): Promise<ReferralProgress> {
    if (options?.manager) {
      const entity = options.manager.create(ReferralProgress, data);
      return options.manager.save(ReferralProgress, entity);
    }
    const entity = this.create(data);
    return this.save(entity);
  }

  async fetchByField(fields: FindOptionsWhere<ReferralProgress>): Promise<ReferralProgress | null> {
    return this.findOne({ where: fields });
  }

  async updateByField(fields: FindOptionsWhere<ReferralProgress>, data: Partial<ReferralProgress>): Promise<void> {
    await this.update(fields, data);
  }

  async incrementQualifiedInvested(userId: string): Promise<void> {
    await this.createQueryBuilder()
      .update(ReferralProgress)
      .set({ qualifiedInvested: () => '"qualifiedInvested" + 1' })
      .where('userId = :userId', { userId })
      .execute();
  }

  async incrementTotalInvited(userId: string): Promise<void> {
    await this.createQueryBuilder()
      .update(ReferralProgress)
      .set({ totalInvited: () => '"totalInvited" + 1' })
      .where('userId = :userId', { userId })
      .execute();
  }
}
