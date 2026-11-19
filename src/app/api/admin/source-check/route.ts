/* eslint-disable no-console */

import { NextRequest, NextResponse } from 'next/server';

import { getAuthInfoFromCookie } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { probeSources } from '@/lib/source-presets';

export const runtime = 'edge';

const MAX_BATCH_SIZE = 12;

/**
 * 批量检测 CMS 采集接口是否可用。
 * 客户端按批调用，避免单次请求探测过多源导致超时。
 */
export async function POST(request: NextRequest) {
  const storageType = process.env.NEXT_PUBLIC_STORAGE_TYPE || 'localstorage';
  if (storageType === 'localstorage') {
    return NextResponse.json(
      { error: '不支持本地存储进行管理员配置' },
      { status: 400 }
    );
  }

  const authInfo = await getAuthInfoFromCookie(request);
  if (!authInfo || !authInfo.username) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const adminConfig = await getConfig();
  if (authInfo.username !== process.env.USERNAME) {
    const userEntry = adminConfig.UserConfig.Users.find(
      (u) => u.username === authInfo.username
    );
    if (!userEntry || userEntry.role !== 'admin') {
      return NextResponse.json({ error: '权限不足' }, { status: 401 });
    }
  }

  try {
    const body = (await request.json()) as {
      sources?: Array<{ key?: unknown; api?: unknown }>;
    };
    const list = Array.isArray(body.sources) ? body.sources : [];

    const sources = list
      .map((item) => ({
        key: typeof item?.key === 'string' ? item.key : '',
        api: typeof item?.api === 'string' ? item.api.trim() : '',
      }))
      .filter((item) => item.key && /^https?:\/\//i.test(item.api))
      .slice(0, MAX_BATCH_SIZE);

    if (sources.length === 0) {
      return NextResponse.json(
        { error: '缺少待检测的源' },
        { status: 400 }
      );
    }

    const results = await probeSources(sources, 6);

    return NextResponse.json(
      { results },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('源有效性检测失败:', error);
    return NextResponse.json(
      {
        error: '源有效性检测失败',
        details: error instanceof Error ? error.message : undefined,
      },
      { status: 500 }
    );
  }
}
