import { D1DatabaseLike, getD1Database } from '@/lib/d1';
import { getClientIp, verifyTurnstileToken } from '@/lib/turnstile';

export interface RegistrationSecurityConfig {
  turnstileRequired: boolean;
  turnstileSecretKey: string;
  passwordMinLength: number;
  ipWindowSeconds: number;
  ipWindowLimit: number;
}

export interface RegistrationSecurityInput {
  username: string;
  password: string;
  ip: string;
  turnstileToken?: string;
  now?: number;
  env?: Record<string, unknown>;
  fetchImpl?: typeof fetch;
}

export interface RegistrationSecurityResult {
  ok: boolean;
  status: number;
  error?: string;
}

interface CountRow {
  count: number;
}

function parseBoolean(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  return value === true || value === 'true';
}

function parseNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, parsed));
}

function getEnvValue(env: Record<string, unknown>, key: string): unknown {
  return env[key] ?? (process.env as unknown as Record<string, unknown>)[key];
}

export function getRegistrationSecurityConfig(
  env: Record<string, unknown> = process.env
): RegistrationSecurityConfig {
  return {
    turnstileRequired: parseBoolean(
      getEnvValue(env, 'REGISTER_TURNSTILE_REQUIRED'),
      true
    ),
    turnstileSecretKey:
      String(getEnvValue(env, 'TURNSTILE_SECRET_KEY') || '').trim(),
    passwordMinLength: parseNumber(
      getEnvValue(env, 'REGISTER_PASSWORD_MIN_LENGTH'),
      8,
      6,
      128
    ),
    ipWindowSeconds: parseNumber(
      getEnvValue(env, 'REGISTER_IP_WINDOW_SECONDS'),
      3600,
      60,
      86400
    ),
    ipWindowLimit: parseNumber(
      getEnvValue(env, 'REGISTER_IP_WINDOW_LIMIT'),
      3,
      1,
      100
    ),
  };
}

export function getRegistrationDatabase(
  env?: Record<string, unknown>
): D1DatabaseLike | null {
  return getD1Database(env);
}

export function getRequestIp(headers: Headers): string {
  return getClientIp(headers);
}

async function checkIpFrequency({
  db,
  ip,
  now,
  config,
}: {
  db: D1DatabaseLike;
  ip: string;
  now: number;
  config: RegistrationSecurityConfig;
}): Promise<RegistrationSecurityResult> {
  const since = now - config.ipWindowSeconds * 1000;
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM registration_audit
       WHERE ip = ? AND created_at >= ?`
    )
    .bind(ip, since)
    .first<CountRow>();

  if ((row?.count ?? 0) >= config.ipWindowLimit) {
    return { ok: false, status: 429, error: '该网络注册过于频繁，请稍后再试' };
  }

  return { ok: true, status: 200 };
}

export async function validateRegistrationSecurity(
  input: RegistrationSecurityInput
): Promise<RegistrationSecurityResult> {
  const config = getRegistrationSecurityConfig(input.env);
  const db = getRegistrationDatabase(input.env);
  const now = input.now ?? Date.now();

  if (input.password.length < config.passwordMinLength) {
    return {
      ok: false,
      status: 400,
      error: `密码长度至少 ${config.passwordMinLength} 位`,
    };
  }

  if (!db && config.ipWindowLimit > 0) {
    return { ok: false, status: 500, error: '注册安全存储未配置' };
  }

  if (config.turnstileRequired) {
    const result = await verifyTurnstileToken({
      token: input.turnstileToken,
      ip: input.ip,
      secretKey: config.turnstileSecretKey,
      fetchImpl: input.fetchImpl,
    });
    if (!result.ok) {
      return result;
    }
  }

  if (db) {
    const frequency = await checkIpFrequency({
      db,
      ip: input.ip,
      now,
      config,
    });
    if (!frequency.ok) {
      return frequency;
    }
  }

  return { ok: true, status: 200 };
}

export async function recordRegistrationAudit(
  input: RegistrationSecurityInput
): Promise<RegistrationSecurityResult> {
  const db = getRegistrationDatabase(input.env);
  const now = input.now ?? Date.now();

  if (!db) {
    return { ok: true, status: 200 };
  }

  await db
    .prepare(
      `INSERT INTO registration_audit (username, ip, created_at)
       VALUES (?, ?, ?)`
    )
    .bind(input.username, input.ip, now)
    .run();

  return { ok: true, status: 200 };
}
