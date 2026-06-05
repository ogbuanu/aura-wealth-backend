import { Injectable } from '@nestjs/common';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { Deposit } from '../entities/deposit.entity';
import { ITransactionOptionalParams } from '../../../commons/interfaces';

@Injectable()
export class DepositRepository extends Repository<Deposit> {
  constructor(private readonly dataSource: DataSource) {
    super(Deposit, dataSource.createEntityManager());
  }

  async createDeposit(data: Partial<Deposit>, options?: Partial<ITransactionOptionalParams>): Promise<Deposit> {
    if (options?.manager) {
      const entity = options.manager.create(Deposit, data);
      return options.manager.save(Deposit, entity);
    }
    const entity = this.create(data);
    return this.save(entity);
  }

  async fetchByField(fields: FindOptionsWhere<Deposit>): Promise<Deposit | null> {
    return this.findOne({ where: fields });
  }

  async updateByField(fields: FindOptionsWhere<Deposit>, data: Partial<Deposit>): Promise<void> {
    await this.update(fields, data);
  }

  async fetchAllByUserId(userId: string): Promise<Deposit[]> {
    return this.find({ where: { userId }, order: { createdAt: 'DESC' } });
  }

  async sumConfirmedDepositsByUserId(userId: string): Promise<number> {
    const result = await this.createQueryBuilder('deposit')
      .select('COALESCE(SUM(deposit.amount), 0)', 'total')
      .where('deposit.userId = :userId', { userId })
      .andWhere("deposit.status = 'CONFIRMED'")
      .getRawOne();
    return parseFloat(result.total || '0');
  }
}
