'use client';

import { ExecutionMethod } from 'appwrite';
import { APPWRITE_FUNCTION_ID } from '@/lib/constants';
import { functions } from '@/lib/appwrite/client';
import { getSessionJwt } from '@/lib/appwrite/auth';
import type { ApiEnvelope } from '@/lib/types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  authenticated?: boolean;
}

const executionMethods = {
  GET: ExecutionMethod.GET,
  POST: ExecutionMethod.POST,
  PUT: ExecutionMethod.PUT,
  PATCH: ExecutionMethod.PATCH,
  DELETE: ExecutionMethod.DELETE,
} as const;

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const jwt = options.authenticated === false ? null : await getSessionJwt();
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (jwt) headers['x-appwrite-user-jwt'] = jwt;

  let execution;
  try {
    execution = await functions.createExecution({
      functionId: APPWRITE_FUNCTION_ID,
      body: options.body === undefined ? '' : JSON.stringify(options.body),
      async: false,
      xpath: path,
      method: executionMethods[method],
      headers,
    });
  } catch {
    throw new ApiError(
      'The ZentrixCraft service could not be reached. Check the Appwrite Function deployment.',
      503,
      'SERVICE_UNAVAILABLE',
    );
  }

  let envelope: ApiEnvelope<T>;
  try {
    envelope = JSON.parse(execution.responseBody) as ApiEnvelope<T>;
  } catch {
    throw new ApiError('The API returned an invalid response.', 502, 'INVALID_RESPONSE');
  }

  if (!envelope.ok || envelope.data === null) {
    throw new ApiError(
      envelope.error?.message ?? 'The request could not be completed.',
      execution.responseStatusCode,
      envelope.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return envelope.data;
}

export function apiGet<T>(path: string, authenticated = true): Promise<T> {
  return apiRequest<T>(path, { method: 'GET', authenticated });
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body });
}

export function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, { method: 'PATCH', body });
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, { method: 'PUT', body });
}

export function apiDelete<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: 'DELETE' });
}
