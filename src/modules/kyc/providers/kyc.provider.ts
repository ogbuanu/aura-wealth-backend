import { DataSource } from 'typeorm';
import { REPOSITORY_KEYS } from '../../../commons/constants';
import { KycRepository } from '../repositories/kyc.repository';

const KycProvider = {
  provide: REPOSITORY_KEYS.KYC_REPOSITORY,
  useFactory: (dataSource: DataSource) => new KycRepository(dataSource),
  inject: [REPOSITORY_KEYS.DATA_SOURCE],
};
export default KycProvider;
