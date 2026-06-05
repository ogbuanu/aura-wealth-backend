import { Injectable } from '@nestjs/common';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { Investment } from '../entities/investment.entity';
import { InvestmentStatus } from '../../../commons/constants';
import { ITransactionOptionalParams } from '../../../commons/interfaces';

@Injectable()
export class InvestmentRepository extends Repository<Investment> {
  constructor(private readonly dataSource: DataSource) {
    super(Investment, dataSource.createEntityManager());
  }

  async createInvestment(data: Partial<Investment>, options?: Partial<ITransactionOptionalParams>): Promise<Investment> {
    if (options?.manager) {
      const entity = options.manager.create(Investment, data);
      return options.manager.save(Investment, entity);
    }
    const entity = this.create(data);
    return this.save(entity);
  }

  async fetchByField(fields: FindOptionsWhere<Investment>): Promise<Investment | null> {
    return this.findOne({ where: fields });
  }

  async updateByField(fields: FindOptionsWhere<Investment>, data: Partial<Investment>): Promise<void> {
    await this.update(fields, data);
  }

  async fetchAllActiveByUserId(userId: string): Promise<Investment[]> {
    return this.find({ where: { userId, status: InvestmentStatus.ACTIVE }, order: { createdAt: 'DESC' } });
  }

  async sumActiveInvestmentsByUserId(userId: string): Promise<number> {
    const result = await this.createQueryBuilder('investment')
      .select('COALESCE(SUM(investment.amount), 0)', 'total')
      .where('investment.userId = :userId', { userId })
      .andWhere("investment.status = 'ACTIVE'")
      .getRawOne();
    return parseFloat(result.total || '0');
  }
}
