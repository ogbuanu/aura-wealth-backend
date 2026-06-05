import { IResponse } from '../interfaces';

export function successResponse<T>(data: T, message: string): IResponse<T> {
  return { status: true, message, data };
}

export function errorResponse(error: any, message: string): IResponse<null> {
  return { status: false, message, data: null };
}
