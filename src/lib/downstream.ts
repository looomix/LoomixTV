import { API_CONFIG, ApiSite, getConfig } from '@/lib/config';
import { normalizeSourceQuery } from '@/lib/source-query';
import type { SearchResult } from '@/lib/types';
import { cleanHtmlTags } from '@/lib/utils';

interface ApiSearchItem {
  vod_id: string;
  vod_name: string;
  vod_pic: string;
  vod_remarks?: string;
  vod_play_url?: string;
  vod_class?: string;
  vod_year?: string;
  vod_content?: string;
  vod_douban_id?: number;
  vod_douban_score?: number | string;
  type_name?: string;
}

interface SearchFromApiOptions {
  maxSearchPages?: number;
}

function parsePlayUrlGroups(value?: string | null): string[][] {
  if (typeof value !== 'string') return [];
  return value.split('$$$').map((group) =>
    group
      .split('#')
      .map((episode) => {
        const candidate = episode.slice(episode.indexOf('$') + 1).trim();
        const url = candidate.replace(/\s+\([^)]*\)\s*$/, '');
        try {
          const parsed = new URL(url);
          return /^https?:$/.test(parsed.protocol) && !/\s/.test(url)
            ? url
            : '';
        } catch {
          return '';
        }
      })
      .filter(Boolean)
  );
}

function selectPlaylistGroup(groups: string[][]): string[] {
  let selected: string[] = [];
  let playlistCount = 0;
  for (const group of groups) {
    const playlists = group.filter((url) =>
      /\.m3u8$/i.test(new URL(url).pathname)
    );
    if (playlists.length > playlistCount) {
      selected = group;
      playlistCount = playlists.length;
    }
  }
  return selected;
}

export function normalizeDoubanScore(
  value?: number | string | null
): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const score = typeof value === 'number' ? value : Number.parseFloat(value);
  if (!Number.isFinite(score) || score <= 0 || score > 10) return undefined;
  return score.toFixed(1);
}

function normalizeYear(value?: number | string | null): string {
  if (value === undefined || value === null || value === '') return 'unknown';
  return String(value).match(/\d{4}/)?.[0] || '';
}

function toSearchResult(item: ApiSearchItem, apiSite: ApiSite): SearchResult {
  return {
    id: String(item.vod_id ?? ''),
    title: String(item.vod_name ?? '')
      .trim()
      .replace(/\s+/g, ' '),
    poster: item.vod_pic,
    episodes: Array.from(
      new Set(selectPlaylistGroup(parsePlayUrlGroups(item.vod_play_url)))
    ),
    source: apiSite.key,
    source_name: apiSite.name,
    class: item.vod_class,
    year: normalizeYear(item.vod_year),
    desc: cleanHtmlTags(item.vod_content || ''),
    type_name: item.type_name,
    douban_id: item.vod_douban_id,
    rate: normalizeDoubanScore(item.vod_douban_score),
  };
}

export async function searchFromApi(
  apiSite: ApiSite,
  query: string,
  options?: SearchFromApiOptions
): Promise<SearchResult[]> {
  query = normalizeSourceQuery(query);
  if (!query) return [];
  const { maxSearchPages } = options ?? {};

  try {
    const apiBaseUrl = apiSite.api;
    const apiUrl =
      apiBaseUrl + API_CONFIG.search.path + encodeURIComponent(query);

    // 添加超时处理
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(apiUrl, {
      headers: API_CONFIG.search.headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    if (
      !data ||
      !data.list ||
      !Array.isArray(data.list) ||
      data.list.length === 0
    ) {
      return [];
    }
    // 处理第一页结果
    const results = data.list.map((item: ApiSearchItem) =>
      toSearchResult(item, apiSite)
    );

    const MAX_SEARCH_PAGES: number =
      maxSearchPages ?? (await getConfig()).SiteConfig.SearchDownstreamMaxPage;

    // 获取总页数
    const pageCount = data.pagecount || 1;
    // 确定需要获取的额外页数
    const pagesToFetch = Math.min(pageCount - 1, MAX_SEARCH_PAGES - 1);

    // 如果有额外页数，获取更多页的结果
    if (pagesToFetch > 0) {
      const additionalPagePromises = [];

      for (let page = 2; page <= pagesToFetch + 1; page++) {
        const pageUrl =
          apiBaseUrl +
          API_CONFIG.search.pagePath
            .replace('{query}', encodeURIComponent(query))
            .replace('{page}', page.toString());

        const pagePromise = (async () => {
          try {
            const pageController = new AbortController();
            const pageTimeoutId = setTimeout(
              () => pageController.abort(),
              8000
            );

            const pageResponse = await fetch(pageUrl, {
              headers: API_CONFIG.search.headers,
              signal: pageController.signal,
            });

            clearTimeout(pageTimeoutId);

            if (!pageResponse.ok) {
              return [];
            }

            const pageData = await pageResponse.json();

            if (!pageData || !pageData.list || !Array.isArray(pageData.list)) {
              return [];
            }

            return pageData.list.map((item: ApiSearchItem) =>
              toSearchResult(item, apiSite)
            );
          } catch {
            return [];
          }
        })();

        additionalPagePromises.push(pagePromise);
      }

      // 等待所有额外页的结果
      const additionalResults = await Promise.all(additionalPagePromises);

      // 合并所有页的结果
      additionalResults.forEach((pageResults) => {
        if (pageResults.length > 0) {
          results.push(...pageResults);
        }
      });
    }

    return results;
  } catch {
    return [];
  }
}

// 匹配 m3u8 链接的正则
const M3U8_PATTERN = /(https?:\/\/[^"'\s#$<>]+?\.m3u8(?:\?[^"'\s#$<>]*)?)/g;

export async function getDetailFromApi(
  apiSite: ApiSite,
  id: string
): Promise<SearchResult> {
  if (apiSite.detail) {
    return handleSpecialSourceDetail(id, apiSite);
  }

  const detailUrl = `${apiSite.api}${API_CONFIG.detail.path}${id}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  const response = await fetch(detailUrl, {
    headers: API_CONFIG.detail.headers,
    signal: controller.signal,
  });

  clearTimeout(timeoutId);

  if (!response.ok) {
    throw new Error(`详情请求失败: ${response.status}`);
  }

  const data = await response.json();

  if (
    !data ||
    !data.list ||
    !Array.isArray(data.list) ||
    data.list.length === 0
  ) {
    throw new Error('获取到的详情内容无效');
  }

  const videoDetail = data.list[0];
  const groups = parsePlayUrlGroups(videoDetail.vod_play_url);
  const playlists = selectPlaylistGroup(groups);
  let episodes = playlists.length > 0 ? playlists : groups[0] || [];

  // 如果播放源为空，则尝试从内容中解析 m3u8
  if (episodes.length === 0 && videoDetail.vod_content) {
    const matches = videoDetail.vod_content.match(M3U8_PATTERN) || [];
    episodes = matches.map((link: string) => link.replace(/^\$/, ''));
  }

  return {
    id: id.toString(),
    title: String(videoDetail.vod_name ?? ''),
    poster: videoDetail.vod_pic,
    episodes,
    source: apiSite.key,
    source_name: apiSite.name,
    class: videoDetail.vod_class,
    year: normalizeYear(videoDetail.vod_year),
    desc: cleanHtmlTags(videoDetail.vod_content),
    type_name: videoDetail.type_name,
    douban_id: videoDetail.vod_douban_id,
    rate: normalizeDoubanScore(videoDetail.vod_douban_score),
  };
}

async function handleSpecialSourceDetail(
  id: string,
  apiSite: ApiSite
): Promise<SearchResult> {
  const detailUrl = `${apiSite.detail}/index.php/vod/detail/id/${id}.html`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  const response = await fetch(detailUrl, {
    headers: API_CONFIG.detail.headers,
    signal: controller.signal,
  });

  clearTimeout(timeoutId);

  if (!response.ok) {
    throw new Error(`详情页请求失败: ${response.status}`);
  }

  const html = await response.text();
  let matches: string[] = [];

  if (apiSite.key === 'ffzy') {
    const ffzyPattern =
      /\$(https?:\/\/[^"'\s#$<>]+?\/\d{8}\/\d+_[a-f0-9]+\/index\.m3u8(?:\?[^"'\s#$<>]*)?)/g;
    matches = html.match(ffzyPattern) || [];
  }

  if (matches.length === 0) {
    matches = html.match(M3U8_PATTERN) || [];
  }

  // 去重并清理链接前缀
  matches = Array.from(new Set(matches)).map((link: string) => {
    return link.replace(/^\$/, '');
  });

  // 提取标题
  const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/);
  const titleText = titleMatch ? titleMatch[1].trim() : '';

  // 提取描述
  const descMatch = html.match(
    /<div[^>]*class=["']sketch["'][^>]*>([\s\S]*?)<\/div>/
  );
  const descText = descMatch ? cleanHtmlTags(descMatch[1]) : '';

  // 提取封面
  const coverMatch = html.match(/(https?:\/\/[^"'\s]+?\.jpg)/g);
  const coverUrl = coverMatch ? coverMatch[0].trim() : '';

  // 提取年份
  const yearMatch = html.match(/>(\d{4})</);
  const yearText = yearMatch ? yearMatch[1] : 'unknown';

  return {
    id,
    title: titleText,
    poster: coverUrl,
    episodes: matches,
    source: apiSite.key,
    source_name: apiSite.name,
    class: '',
    year: yearText,
    desc: descText,
    type_name: '',
    douban_id: 0,
  };
}
