/**
 * Single entry point for data access. UI imports `services` from here and
 * nothing else. Switch VITE_DATA_SOURCE=api to use the real REST backend.
 */
import { apiServices } from './api';
import { mockServices } from './mock';
import type { Services } from './interfaces';

const source = import.meta.env.VITE_DATA_SOURCE ?? 'mock';

export const services: Services = source === 'api' ? apiServices : mockServices;
export const isMockMode = source !== 'api';
export { ApiError } from './api/http';
export type { Services } from './interfaces';
