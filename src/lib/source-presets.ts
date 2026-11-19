/**
 * 一键导入的第三方源清单与解析工具。
 *
 * 这里只保存清单地址与解析规则，不在仓库内保存任何具体源地址，
 * 导入时由客户端触发、服务端实时拉取，避免把第三方源固化进代码库。
 */

export type SourcePresetFormat = 'cms-json' | 'cms-text' | 'kvideo-json';

export interface SourcePreset {
  id: string;
  label: string;
  description: string;
  url: string;
  format: SourcePresetFormat;
}

export interface ImportedSource {
  key: string;
  name: string;
  api: string;
  detail?: string;
}

export interface ParsedPreset {
  preset: SourcePreset;
  sources: ImportedSource[];
  /** 清单内被跳过的条目（停用、字段缺失或格式不合法） */
  skipped: number;
}

export const SOURCE_PRESETS: SourcePreset[] = [
  {
    id: 'full_status',
    label: 'CMS 全网状态源',
    description: 'full_status.json，含启用状态标记',
    url: 'https://raw.githubusercontent.com/puppet680/cms-config/refs/heads/main/full_status.json',
    format: 'cms-json',
  },
  {
    id: 'ziyuanzu',
    label: '资源组采集接口',
    description: 'ziyuanzu-cms-interfaces.txt，按行列出接口',
    url: 'https://www.ziyuanzu.com/download/ziyuanzu-cms-interfaces.txt',
    format: 'cms-text',
  },
  {
    id: 'kvideo',
    label: 'KVideo 配置源',
    description: 'KVideo-config 的 adult.json',
    url: 'https://raw.githubusercontent.com/puppet680/KVideo-config/refs/heads/main/adult.json',
    format: 'kvideo-json',
  },
];

export function getSourcePreset(id: string): SourcePreset | null {
  return SOURCE_PRESETS.find((preset) => preset.id === id) || null;
}

function normalizeKey(raw: string | undefined, api: string): string {
  const base = (raw || '').trim();
  const derived = base
    ? base
    : (() => {
        try {
          const parsed = new URL(api);
          return `${parsed.hostname}${parsed.pathname}`;
        } catch {
          return '';
        }
      })();

  const key = derived
    .toLowerCase()
    .replace(/https?:\/\//g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);

  return key || 'source';
}

function normalizeApi(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const api = raw.trim();
  if (!/^https?:\/\//i.test(api)) return '';
  try {
    // 只做格式校验，不发起请求
    new URL(api);
    return api;
  } catch {
    return '';
  }
}

function hostKeyBase(api: string): string {
  try {
    return new URL(api).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function normalizeName(raw: unknown, api: string): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  try {
    return new URL(api).hostname;
  } catch {
    return api;
  }
}

function dedupe(sources: ImportedSource[]): {
  sources: ImportedSource[];
  removed: number;
} {
  const seenApi = new Set<string>();
  const seenKey = new Set<string>();
  const result: ImportedSource[] = [];
  let removed = 0;
  for (const source of sources) {
    const api = source.api.replace(/\/+$/, '');
    if (seenApi.has(api)) {
      removed += 1;
      continue;
    }
    let key = source.key;
    let suffix = 2;
    while (seenKey.has(key)) {
      key = `${source.key}_${suffix}`;
      suffix += 1;
    }
    seenApi.add(api);
    seenKey.add(key);
    result.push({ ...source, api, key });
  }
  return { sources: result, removed };
}

export function parseCmsJson(payload: unknown): {
  sources: ImportedSource[];
  skipped: number;
} {
  if (!Array.isArray(payload)) {
    throw new Error('清单格式错误：期望 JSON 数组');
  }
  const sources: ImportedSource[] = [];
  let skipped = 0;
  for (const entry of payload) {
    if (!entry || typeof entry !== 'object') {
      skipped += 1;
      continue;
    }
    const record = entry as Record<string, unknown>;
    const enabled =
      record.isEnabled !== false && record.enabled !== false;
    const api = normalizeApi(record.url ?? record.api ?? record.baseUrl);
    if (!enabled || !api) {
      skipped += 1;
      continue;
    }
    sources.push({
      key: normalizeKey(
        typeof record.id === 'string' ? record.id : undefined,
        api
      ),
      name: normalizeName(record.name, api),
      api,
    });
  }
  const deduped = dedupe(sources);
  return {
    sources: deduped.sources,
    skipped: skipped + deduped.removed,
  };
}

export function parseKvideoJson(payload: unknown): {
  sources: ImportedSource[];
  skipped: number;
} {
  return parseCmsJson(payload);
}

export function parseCmsText(text: string): {
  sources: ImportedSource[];
  skipped: number;
} {
  const sources: ImportedSource[] = [];
  let skipped = 0;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('|').map((part) => part.trim());
    const api = normalizeApi(parts[1]);
    if (!api) {
      skipped += 1;
      continue;
    }
    sources.push({
      key: normalizeKey(hostKeyBase(api), api),
      name: normalizeName(parts[0], api),
      api,
    });
  }
  const deduped = dedupe(sources);
  return {
    sources: deduped.sources,
    skipped: skipped + deduped.removed,
  };
}

export function parsePresetPayload(
  preset: SourcePreset,
  body: string
): { sources: ImportedSource[]; skipped: number } {
  if (preset.format === 'cms-text') {
    return parseCmsText(body);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    throw new Error('清单解析失败：返回内容不是合法 JSON');
  }
  return preset.format === 'kvideo-json'
    ? parseKvideoJson(payload)
    : parseCmsJson(payload);
}

export interface SourceProbeOutcome {
  key: string;
  api: string;
  ok: boolean;
  status?: number;
  latencyMs: number;
  /** 接口返回的节目条数，用于快速判断接口是否真的可用 */
  itemCount?: number;
  error?: string;
}

const PROBE_TIMEOUT_MS = 8000;

async function fetchOnce(url: string): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    return await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept: 'application/json,text/plain,*/*',
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

function joinApi(api: string, query: string): string {
  const separator = api.includes('?') ? '&' : '?';
  return `${api}${separator}${query}`;
}

/**
 * 通过一次真实检索请求判断 CMS 采集接口是否可用。
 * 先按 videolist 检索，失败后回退到 list 列表接口。
 */
export async function probeSourceApi(
  key: string,
  api: string
): Promise<SourceProbeOutcome> {
  const startedAt = Date.now();
  const targets = [
    joinApi(api, `ac=videolist&wd=${encodeURIComponent('测试')}&pg=1`),
    joinApi(api, 'ac=list'),
  ];
  let lastError = '';

  for (const target of targets) {
    try {
      const response = await fetchOnce(target);
      const latencyMs = Date.now() - startedAt;
      if (!response.ok) {
        lastError = `HTTP ${response.status}`;
        continue;
      }
      const body = await response.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(body);
      } catch {
        lastError = '返回内容不是 JSON';
        continue;
      }
      const record = parsed as { code?: unknown; list?: unknown };
      if (!Array.isArray(record.list)) {
        lastError =
          typeof record.code !== 'undefined'
            ? `接口返回 code=${String(record.code)}，缺少 list`
            : '返回内容缺少 list 字段';
        continue;
      }
      return {
        key,
        api,
        ok: true,
        status: response.status,
        latencyMs,
        itemCount: record.list.length,
      };
    } catch (error) {
      lastError =
        error instanceof Error
          ? error.name === 'AbortError'
            ? '请求超时'
            : error.message
          : '请求失败';
    }
  }

  return {
    key,
    api,
    ok: false,
    latencyMs: Date.now() - startedAt,
    error: lastError || '接口不可用',
  };
}

/** 并发受限地批量探测，避免同时打出过多请求。 */
export async function probeSources(
  sources: Array<{ key: string; api: string }>,
  concurrency = 6
): Promise<SourceProbeOutcome[]> {
  const results: SourceProbeOutcome[] = new Array(sources.length);
  let cursor = 0;

  const worker = async () => {
    while (cursor < sources.length) {
      const index = cursor;
      cursor += 1;
      const source = sources[index];
      results[index] = await probeSourceApi(source.key, source.api);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, sources.length) }, worker)
  );
  return results;
}
