import { DataSource } from 'typeorm';
import { REPOSITORY_KEYS } from '../../../commons/constants';
import { UserNotificationRepository } from '../repositories/user-notification.repository';

const UserNotificationProvider = {
  provide: REPOSITORY_KEYS.USER_NOTIFICATION_REPOSITORY,
  useFactory: (dataSource: DataSource) => new UserNotificationRepository(dataSource),
  inject: [REPOSITORY_KEYS.DATA_SOURCE],
};

export default UserNotificationProvider;
