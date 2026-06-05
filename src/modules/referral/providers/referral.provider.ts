import { DataSource } from 'typeorm';
import { REPOSITORY_KEYS } from '../../../commons/constants';
import { ReferralProgressRepository } from '../repositories/referral-progress.repository';

const ReferralProvider = {
  provide: REPOSITORY_KEYS.REFERRAL_PROGRESS_REPOSITORY,
  useFactory: (dataSource: DataSource) => new ReferralProgressRepository(dataSource),
  inject: [REPOSITORY_KEYS.DATA_SOURCE],
};
export default ReferralProvider;
