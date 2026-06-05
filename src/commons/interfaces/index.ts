export interface IResponse<T> {
  status: boolean;
  message: string;
  data: T | null;
}

export interface ITransactionOptionalParams {
  manager: import('typeorm').EntityManager;
}
