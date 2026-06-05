import { Injectable } from '@nestjs/common';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { Kyc } from '../entities/kyc.entity';
import { ITransactionOptionalParams } from '../../../commons/interfaces';

@Injectable()
export class KycRepository extends Repository<Kyc> {
  constructor(private readonly dataSource: DataSource) {
    super(Kyc, dataSource.createEntityManager());
  }

  async createKyc(data: Partial<Kyc>, options?: Partial<ITransactionOptionalParams>): Promise<Kyc> {
    if (options?.manager) {
      const entity = options.manager.create(Kyc, data);
      return options.manager.save(Kyc, entity);
    }
    const entity = this.create(data);
    return this.save(entity);
  }

  async fetchByField(fields: FindOptionsWhere<Kyc>): Promise<Kyc | null> {
    return this.findOne({ where: fields });
  }

  async updateByField(fields: FindOptionsWhere<Kyc>, data: Partial<Kyc>): Promise<void> {
    await this.update(fields, data);
  }
}
