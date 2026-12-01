import { getOptionalRequestContext } from '@cloudflare/next-on-pages';
import { NextRequest, NextResponse } from 'next/server';

import { isAdminRequest } from '@/lib/admin-auth';
import { getConfig } from '@/lib/config';
import {
  isPlaybackDebugSchemaMissingError,
  listPlaybackDebugLogs,
} from '@/lib/playback-debug/logs';

export const runtime = 'edge';

const SCHEMA_MIGRATION_HINT =
  '数据库缺少 playback_debug_logs 表，请先执行 migrations/2026-05-31_playback_debug_logs.sql';

type RuntimeEnv = Record<string, unknown>;

function resolveEnv(): RuntimeEnv {
  try {
    const requestContext = getOptionalRequestContext();
    return (requestContext?.env || process.env) as RuntimeEnv;
  } catch {
    return process.env as unknown as RuntimeEnv;
  }
}

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get('limit') || '100');
    const config = await getConfig();

    try {
      const logs = await listPlaybackDebugLogs(resolveEnv(), limit);

      return NextResponse.json(
        {
          enabled: Boolean(config.SiteConfig.PlaybackDebugEnabled),
          logs,
        },
        {
          headers: {
            'Cache-Control': 'no-store',
          },
        }
      );
    } catch (error) {
      // 迁移未执行属于部署配置问题，不该在管理面板里显示成“读取失败”。
      if (isPlaybackDebugSchemaMissingError(error)) {
        return NextResponse.json(
          {
            enabled: Boolean(config.SiteConfig.PlaybackDebugEnabled),
            logs: [],
            warning: SCHEMA_MIGRATION_HINT,
          },
          {
            status: 200,
            headers: {
              'Cache-Control': 'no-store',
            },
          }
        );
      }

      throw error;
    }
  } catch (error) {
    return NextResponse.json(
      {
        error: '获取播放调试日志失败',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
