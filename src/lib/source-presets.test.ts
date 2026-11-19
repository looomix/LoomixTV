import {
  parseCmsJson,
  parseCmsText,
  parseKvideoJson,
  probeSourceApi,
} from './source-presets';

describe('source-presets 解析', () => {
  it('解析 full_status 风格的 JSON 清单，跳过停用条目', () => {
    const result = parseCmsJson([
      { id: 'alpha', name: '甲源', url: 'https://alpha.example.com/api.php/provide/vod', isEnabled: true },
      { id: 'beta', name: '乙源', url: 'https://beta.example.com/api.php/provide/vod', isEnabled: false },
      { id: 'gamma', name: '丙源', url: 'not-a-url', isEnabled: true },
    ]);

    expect(result.sources).toEqual([
      {
        key: 'alpha',
        name: '甲源',
        api: 'https://alpha.example.com/api.php/provide/vod',
      },
    ]);
    expect(result.skipped).toBe(2);
  });

  it('按接口地址去重并让 key 保持唯一', () => {
    const result = parseCmsJson([
      { id: 'same', name: '甲', url: 'https://a.example.com/vod/' },
      { id: 'same', name: '乙', url: 'https://b.example.com/vod' },
      { id: 'dup', name: '丙', url: 'https://a.example.com/vod' },
    ]);

    expect(result.sources.map((item) => item.key)).toEqual([
      'same',
      'same_2',
    ]);
    expect(result.skipped).toBe(1);
  });

  it('解析竖线分隔的文本清单，跳过注释和非法行', () => {
    const text = [
      '# 资源组接口清单',
      '甲源|https://a.example.com/api.php/provide/vod/|json|100%',
      '',
      '乙源|ftp://b.example.com|json|100%',
      '丙源|https://c.example.com/api.php/provide/vod|json|99%',
    ].join('\n');

    const result = parseCmsText(text);
    expect(result.sources.map((item) => item.name)).toEqual(['甲源', '丙源']);
    expect(result.sources[0].api).toBe(
      'https://a.example.com/api.php/provide/vod'
    );
    expect(result.skipped).toBe(1);
  });

  it('解析 KVideo 风格清单，字段为 baseUrl/enabled', () => {
    const result = parseKvideoJson([
      { id: 'k1', name: '🎬甲', baseUrl: 'https://k1.example.com/vod', enabled: true },
      { id: 'k2', name: '🎬乙', baseUrl: 'https://k2.example.com/vod', enabled: false },
    ]);

    expect(result.sources).toHaveLength(1);
    expect(result.sources[0]).toMatchObject({
      key: 'k1',
      name: '🎬甲',
      api: 'https://k1.example.com/vod',
    });
  });

  it('非数组清单直接报错', () => {
    expect(() => parseCmsJson({ api_site: {} })).toThrow('清单格式错误');
  });
});

describe('probeSourceApi', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('返回包含 list 的 JSON 时判定为可用', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ code: 1, list: [{ vod_id: 1 }] }),
    }) as unknown as typeof fetch;

    const result = await probeSourceApi('alpha', 'https://a.example.com/vod');
    expect(result.ok).toBe(true);
    expect(result.itemCount).toBe(1);
  });

  it('HTTP 失败时判定为不可用并记录原因', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      text: async () => '',
    }) as unknown as typeof fetch;

    const result = await probeSourceApi('alpha', 'https://a.example.com/vod');
    expect(result.ok).toBe(false);
    expect(result.error).toContain('503');
  });

  it('返回非 JSON 时判定为不可用', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => '<html>blocked</html>',
    }) as unknown as typeof fetch;

    const result = await probeSourceApi('alpha', 'https://a.example.com/vod');
    expect(result.ok).toBe(false);
    expect(result.error).toContain('JSON');
  });
});
