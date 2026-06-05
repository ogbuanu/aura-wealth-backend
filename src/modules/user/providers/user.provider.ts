import { DataSource } from 'typeorm';
import { REPOSITORY_KEYS } from '../../../commons/constants';
import { UserRepository } from '../repositories/user.repository';

const UserProvider = {
  provide: REPOSITORY_KEYS.USER_REPOSITORY,
  useFactory: (dataSource: DataSource) => new UserRepository(dataSource),
  inject: [REPOSITORY_KEYS.DATA_SOURCE],
};
export default UserProvider;
