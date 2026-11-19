import { recordRegistrationAudit, validateRegistrationSecurity } from './security';

function createDb({
  audit = [],
}: {
  audit?: Array<{ username: string; ip: string; created_at: number }>;
}) {
  const state = {
    audit: [...audit],
  };

  return {
    state,
    prepare: jest.fn((query: string) => ({
      bind: (...values: unknown[]) => ({
        first: async () => {
          if (query.includes('FROM registration_audit')) {
            const [ip, since] = values;
            return {
              count: state.audit.filter(
                (row) => row.ip === ip && row.created_at >= Number(since)
              ).length,
            };
          }

          return null;
        },
        run: async () => {
          if (query.includes('INSERT INTO registration_audit')) {
            const [username, ip, createdAt] = values;
            state.audit.push({
              username: String(username),
              ip: String(ip),
              created_at: Number(createdAt),
            });
            return { meta: { changes: 1 } };
          }

          return { meta: { changes: 1 } };
        },
      }),
    })),
  };
}

const baseEnv = {
  REGISTER_TURNSTILE_REQUIRED: 'true',
  TURNSTILE_SECRET_KEY: 'secret',
  REGISTER_PASSWORD_MIN_LENGTH: '8',
  REGISTER_IP_WINDOW_SECONDS: '3600',
  REGISTER_IP_WINDOW_LIMIT: '3',
};

describe('registration security', () => {
  it('rejects registration without Turnstile token', async () => {
    const db = createDb({});

    await expect(
      validateRegistrationSecurity({
        username: 'alice',
        password: 'password123',
        ip: '203.0.113.10',
        env: { ...baseEnv, DB: db },
        fetchImpl: jest.fn(),
      })
    ).resolves.toEqual({
      ok: false,
      status: 400,
      error: '请先完成人机验证',
    });
  });

  it('rejects passwords shorter than the configured minimum', async () => {
    const db = createDb({});

    await expect(
      validateRegistrationSecurity({
        username: 'alice',
        password: 'short',
        ip: '203.0.113.10',
        env: { ...baseEnv, DB: db },
        fetchImpl: jest.fn(),
      })
    ).resolves.toEqual({
      ok: false,
      status: 400,
      error: '密码长度至少 8 位',
    });
  });

  it('accepts registration when Turnstile and IP limits pass', async () => {
    const db = createDb({});
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });

    await expect(
      validateRegistrationSecurity({
        username: 'alice',
        password: 'password123',
        ip: '203.0.113.10',
        turnstileToken: 'token',
        env: { ...baseEnv, DB: db },
        fetchImpl,
        now: 1000,
      })
    ).resolves.toEqual({ ok: true, status: 200 });
  });

  it('rejects high-frequency registration from the same IP', async () => {
    const db = createDb({
      audit: [
        { username: 'a', ip: '203.0.113.10', created_at: 1000 },
        { username: 'b', ip: '203.0.113.10', created_at: 1100 },
        { username: 'c', ip: '203.0.113.10', created_at: 1200 },
      ],
    });
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });

    await expect(
      validateRegistrationSecurity({
        username: 'd',
        password: 'password123',
        ip: '203.0.113.10',
        turnstileToken: 'token',
        env: { ...baseEnv, DB: db },
        fetchImpl,
        now: 2000,
      })
    ).resolves.toEqual({
      ok: false,
      status: 429,
      error: '该网络注册过于频繁，请稍后再试',
    });
  });

  it('records a registration audit row when storage is available', async () => {
    const db = createDb({});

    await expect(
      recordRegistrationAudit({
        username: 'alice',
        password: 'password123',
        ip: '203.0.113.10',
        env: { ...baseEnv, DB: db },
        now: 1000,
      })
    ).resolves.toEqual({ ok: true, status: 200 });

    expect(db.state.audit).toEqual([
      { username: 'alice', ip: '203.0.113.10', created_at: 1000 },
    ]);
  });
});
