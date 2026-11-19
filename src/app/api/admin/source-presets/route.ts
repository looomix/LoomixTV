/* eslint-disable no-console */

import { NextRequest, NextResponse } from 'next/server';

import { getAuthInfoFromCookie } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { getSourcePreset, parsePresetPayload } from '@/lib/source-presets';

export const runtime = 'edge';

async function requireAdmin(request: NextRequest) {
  const authInfo = await getAuthInfoFromCookie(request);
  if (!authInfo || !authInfo.username) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  const adminConfig = await getConfig();
  if (authInfo.username !== process.env.USERNAME) {
    const userEntry = adminConfig.UserConfig.Users.find(
      (u) => u.username === authInfo.username
    );
    if (!userEntry || userEntry.role !== 'admin') {
      return { error: NextResponse.json({ error: '权限不足' }, { status: 401 }) };
    }
  }
  return { username: authInfo.username };
}

/**
 * 拉取并解析第三方源清单。
 * 只返回解析结果，不写入配置，写入由 /api/admin/source 的 bulkAdd 完成。
 */
export async function GET(request: NextRequest) {
  const storageType = process.env.NEXT_PUBLIC_STORAGE_TYPE || 'localstorage';
  if (storageType === 'localstorage') {
    return NextResponse.json(
      { error: '不支持本地存储进行管理员配置' },
      { status: 400 }
    );
  }

  const guard = await requireAdmin(request);
  if ('error' in guard) return guard.error;

  const presetId = new URL(request.url).searchParams.get('preset') || '';
  const preset = getSourcePreset(presetId);
  if (!preset) {
    return NextResponse.json({ error: '未知的源清单' }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    const response = await fetch(preset.url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      },
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      return NextResponse.json(
        { error: `清单拉取失败: HTTP ${response.status}` },
        { status: 502 }
      );
    }

    const body = await response.text();
    const { sources, skipped } = parsePresetPayload(preset, body);

    return NextResponse.json(
      {
        preset: {
          id: preset.id,
          label: preset.label,
          url: preset.url,
        },
        total: sources.length,
        skipped,
        sources,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('源清单解析失败:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.name === 'AbortError'
              ? '清单拉取超时'
              : error.message
            : '源清单解析失败',
      },
      { status: 502 }
    );
  }
}
