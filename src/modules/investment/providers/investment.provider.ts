import { DataSource } from 'typeorm';
import { REPOSITORY_KEYS } from '../../../commons/constants';
import { InvestmentRepository } from '../repositories/investment.repository';

const InvestmentProvider = {
  provide: REPOSITORY_KEYS.INVESTMENT_REPOSITORY,
  useFactory: (dataSource: DataSource) => new InvestmentRepository(dataSource),
  inject: [REPOSITORY_KEYS.DATA_SOURCE],
};
export default InvestmentProvider;
