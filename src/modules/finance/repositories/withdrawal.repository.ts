import { Injectable } from '@nestjs/common';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { Withdrawal } from '../entities/withdrawal.entity';
import { ITransactionOptionalParams } from '../../../commons/interfaces';

@Injectable()
export class WithdrawalRepository extends Repository<Withdrawal> {
  constructor(private readonly dataSource: DataSource) {
    super(Withdrawal, dataSource.createEntityManager());
  }

  async createWithdrawal(data: Partial<Withdrawal>, options?: Partial<ITransactionOptionalParams>): Promise<Withdrawal> {
    if (options?.manager) {
      const entity = options.manager.create(Withdrawal, data);
      return options.manager.save(Withdrawal, entity);
    }
    const entity = this.create(data);
    return this.save(entity);
  }

  async fetchByField(fields: FindOptionsWhere<Withdrawal>): Promise<Withdrawal | null> {
    return this.findOne({ where: fields });
  }
}
