import { DataSource } from 'typeorm';
import { REPOSITORY_KEYS } from '../../../commons/constants';
import { DepositRepository } from '../repositories/deposit.repository';
import { WithdrawalRepository } from '../repositories/withdrawal.repository';

const FinanceProviders = [
  {
    provide: REPOSITORY_KEYS.DEPOSIT_REPOSITORY,
    useFactory: (dataSource: DataSource) => new DepositRepository(dataSource),
    inject: [REPOSITORY_KEYS.DATA_SOURCE],
  },
  {
    provide: REPOSITORY_KEYS.WITHDRAWAL_REPOSITORY,
    useFactory: (dataSource: DataSource) => new WithdrawalRepository(dataSource),
    inject: [REPOSITORY_KEYS.DATA_SOURCE],
  },
];
export default FinanceProviders;
