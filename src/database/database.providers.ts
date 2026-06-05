import { DataSource } from 'typeorm';
import { REPOSITORY_KEYS } from '../commons/constants';

export const DatabaseProviders = [
  {
    provide: REPOSITORY_KEYS.DATA_SOURCE,
    useFactory: async (): Promise<DataSource> => {
      const { AppDataSource } = await import('./data-source');
      return AppDataSource.initialize();
    },
  },
];
