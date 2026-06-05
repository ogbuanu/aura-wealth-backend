import { Injectable } from '@nestjs/common';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { ITransactionOptionalParams } from '../../../commons/interfaces';

/**
 * Data-access layer for the users table.
 * All persistence operations for User records go through this class.
 */
@Injectable()
export class UserRepository extends Repository<User> {
  constructor(dataSource: DataSource) {
    super(User, dataSource.createEntityManager());
  }

  /**
   * Persists a new User record.
   * Supports an optional EntityManager for transactional contexts.
   */
  async createUser(data: Partial<User>, options?: Partial<ITransactionOptionalParams>): Promise<User> {
    if (options?.manager) {
      const entity = options.manager.create(User, data);
      return options.manager.save(User, entity);
    }
    const entity = this.create(data);
    return this.save(entity);
  }

  /**
   * Finds a single user matching ALL provided field/value pairs.
   * Returns null when no matching record exists.
   */
  async fetchByField(fields: FindOptionsWhere<User>): Promise<User | null> {
    return this.findOne({ where: fields });
  }

  /**
   * Looks up a user by their active OTP code.
   * Used during OTP verification to avoid requiring the caller to pass
   * extra parameters beyond the code itself.
   */
  async fetchByOtpCode(otpCode: string): Promise<User | null> {
    return this.findOne({ where: { otpCode } });
  }

  /**
   * Applies a partial update to all rows matching the given fields.
   * Does not return the updated entity — callers should re-fetch if needed.
   */
  async updateByField(fields: FindOptionsWhere<User>, data: Partial<User>): Promise<void> {
    await this.update(fields, data);
  }

  /**
   * Clears the OTP triplet (code + expiry + purpose) for the given user.
   * Called after successful OTP verification to prevent replay.
   */
  async clearOtp(userId: string): Promise<void> {
    await this.update({ id: userId }, { otpCode: null, otpExpiry: null, otpPurpose: null });
  }
}
