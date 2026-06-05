import { Injectable } from '@nestjs/common';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { ITransactionOptionalParams } from '../../../commons/interfaces';

@Injectable()
export class UserRepository extends Repository<User> {
  constructor(private readonly dataSource: DataSource) {
    super(User, dataSource.createEntityManager());
  }

  async createUser(data: Partial<User>, options?: Partial<ITransactionOptionalParams>): Promise<User> {
    if (options?.manager) {
      const entity = options.manager.create(User, data);
      return options.manager.save(User, entity);
    }
    const entity = this.create(data);
    return this.save(entity);
  }

  async fetchByField(fields: FindOptionsWhere<User>): Promise<User | null> {
    return this.findOne({ where: fields });
  }

  async updateByField(fields: FindOptionsWhere<User>, data: Partial<User>): Promise<void> {
    await this.update(fields, data);
  }
}
