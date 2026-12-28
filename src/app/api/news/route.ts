import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";
import { RSS_SOURCES, type RssSourceConfig } from "@/data/catalog";
import fallbackSnapshot from "@/data/fallbackNews.json";
import type { NewsApiResponse, RawNewsArticle, SourceStatus } from "@/domain/types";

export const runtime = "nodejs";

const FULL_CACHE_TTL_MS = 10 * 60 * 1000;
const PARTIAL_CACHE_TTL_MS = 2 * 60 * 1000;
const REFRESH_COOLDOWN_MS = 15 * 1000;
const SOURCE_TIMEOUT_MS = 5000;
const MAX_PER_SOURCE = 12;

let cachedResult: { data: NewsApiResponse; expiresAt: number; fetchedAtMs: number } | null = null;
let inFlightFetch: Promise<{ status: number; data: NewsApiResponse }> | null = null;

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
  isArray: (tagName) => ["item", "entry", "category", "link"].includes(tagName),
});

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: "\"",
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  laquo: "«",
  raquo: "»",
  hellip: "…",
};

function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (_, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    }
    return NAMED_ENTITIES[entity] ?? " ";
  });
}

function cleanPlainText(raw: unknown, maxLen?: number): string {
  if (raw == null) return "";
  const str =
    typeof raw === "string"
      ? raw
      : typeof raw === "object" && "#text" in raw
        ? String((raw as Record<string, unknown>)["#text"] ?? "")
        : String(raw);
  const stripped = decodeHtmlEntities(str.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
  if (maxLen && stripped.length > maxLen) {
    return `${stripped.slice(0, maxLen - 1).trimEnd()}…`;
  }
  return stripped;
}

function extractSafeHttpUrl(rawLink: unknown): string | null {
  let candidate = "";
  if (typeof rawLink === "string") {
    candidate = rawLink.trim();
  } else if (Array.isArray(rawLink)) {
    const alt = rawLink.find(
      (item) =>
        typeof item === "string" ||
        (item && typeof item === "object" && (item as Record<string, unknown>)["@_rel"] === "alternate")
    ) ?? rawLink[0];
    return extractSafeHttpUrl(alt);
  } else if (rawLink && typeof rawLink === "object") {
    const obj = rawLink as Record<string, unknown>;
    if (typeof obj["@_href"] === "string") candidate = obj["@_href"].trim();
    else if (typeof obj["#text"] === "string") candidate = obj["#text"].trim();
  }

  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeUrlForHash(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    for (const key of [...u.searchParams.keys()]) {
      if (key.toLowerCase().startsWith("utm_")) u.searchParams.delete(key);
    }
    u.hash = "";
    return u.toString().replace(/\/$/, "");
  } catch {
    return rawUrl;
  }
}

function makeArticleId(url: string): string {
  return crypto
    .createHash("sha256")
    .update(normalizeUrlForHash(url))
    .digest("hex")
    .slice(0, 16);
}

function normalizeIsoDate(rawDate: unknown, fallbackIso: string): string {
  const str = cleanPlainText(rawDate);
  if (!str) return fallbackIso;
  const ms = Date.parse(str);
  if (Number.isNaN(ms)) return fallbackIso;
  return new Date(ms).toISOString();
}

async function fetchSingleSource(
  source: RssSourceConfig,
  nowIso: string
): Promise<{ articles: RawNewsArticle[]; status: SourceStatus }> {
  try {
    const res = await fetch(source.url, {
      signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS),
      headers: {
        "User-Agent": "PersonalPortalRSS/1.0 (+https://localhost)",
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        articles: [],
        status: {
          sourceId: source.id,
          sourceName: source.name,
          category: source.category,
          ok: false,
          count: 0,
          error: `HTTP ${res.status}`,
        },
      };
    }

    const xml = await res.text();
    const parsed = xmlParser.parse(xml) as Record<string, unknown>;
    const rssChannel = (parsed.rss as Record<string, unknown> | undefined)?.channel as
      | Record<string, unknown>
      | undefined;
    const atomFeed = parsed.feed as Record<string, unknown> | undefined;

    const rawItems = (
      (rssChannel?.item as unknown[]) ??
      (atomFeed?.entry as unknown[]) ??
      []
    );

    const items: RawNewsArticle[] = [];
    for (const raw of rawItems) {
      if (!raw || typeof raw !== "object") continue;
      const rec = raw as Record<string, unknown>;
      const url = extractSafeHttpUrl(rec.link);
      const title = cleanPlainText(rec.title);
      if (!url || !title) continue;

      const summary = cleanPlainText(
        rec.description ?? rec.summary ?? rec["content:encoded"] ?? rec.content,
        220
      );
      const publishedAt = normalizeIsoDate(
        rec.pubDate ?? rec.published ?? rec.updated ?? rec["dc:date"],
        nowIso
      );

      items.push({
        id: makeArticleId(url),
        title,
        summary,
        url,
        publishedAt,
        sourceId: source.id,
        sourceName: source.name,
        category: source.category,
      });
    }

    items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    const sliced = items.slice(0, MAX_PER_SOURCE);

    return {
      articles: sliced,
      status: {
        sourceId: source.id,
        sourceName: source.name,
        category: source.category,
        ok: sliced.length > 0,
        count: sliced.length,
        error: sliced.length === 0 ? "Пустая лента" : undefined,
      },
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === "TimeoutError"
        ? "Таймаут (5 сек)"
        : "Источник недоступен";
    return {
      articles: [],
      status: {
        sourceId: source.id,
        sourceName: source.name,
        category: source.category,
        ok: false,
        count: 0,
        error: message,
      },
    };
  }
}

async function fetchAllSources(): Promise<{ status: number; data: NewsApiResponse }> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const results = await Promise.all(RSS_SOURCES.map((src) => fetchSingleSource(src, nowIso)));

  const seen = new Set<string>();
  const articles: RawNewsArticle[] = [];
  const sourcesStatus: SourceStatus[] = [];

  for (const res of results) {
    sourcesStatus.push(res.status);
    for (const art of res.articles) {
      if (!seen.has(art.id)) {
        seen.add(art.id);
        articles.push(art);
      }
    }
  }

  const okCount = sourcesStatus.filter((s) => s.ok).length;
  const data: NewsApiResponse = {
    mode: "live",
    fetchedAt: nowIso,
    articles,
    sourcesStatus,
  };

  if (okCount === 0) {
    return { status: 503, data };
  }

  const ttl = okCount === sourcesStatus.length ? FULL_CACHE_TTL_MS : PARTIAL_CACHE_TTL_MS;
  cachedResult = {
    data,
    expiresAt: nowMs + ttl,
    fetchedAtMs: nowMs,
  };

  return { status: 200, data };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  if (searchParams.get("fallback") === "1") {
    const snapshotResponse: NewsApiResponse = {
      mode: "snapshot",
      fetchedAt: fallbackSnapshot.snapshotAt,
      articles: fallbackSnapshot.articles as RawNewsArticle[],
      sourcesStatus: RSS_SOURCES.map((s) => ({
        sourceId: s.id,
        sourceName: s.name,
        category: s.category,
        ok: false,
        count: 0,
        error: "Офлайн-снимок",
      })),
    };
    return NextResponse.json(snapshotResponse, { status: 200 });
  }

  const nowMs = Date.now();
  const wantsRefresh = searchParams.get("refresh") === "1";
  const withinCooldown =
    cachedResult !== null && nowMs - cachedResult.fetchedAtMs < REFRESH_COOLDOWN_MS;

  if (cachedResult && nowMs < cachedResult.expiresAt && (!wantsRefresh || withinCooldown)) {
    return NextResponse.json(
      { ...cachedResult.data, mode: "cache" as const },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  }

  if (!inFlightFetch) {
    inFlightFetch = fetchAllSources().finally(() => {
      inFlightFetch = null;
    });
  }

  const result = await inFlightFetch;
  return NextResponse.json(result.data, {
    status: result.status,
    headers:
      result.status === 200
        ? { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" }
        : { "Cache-Control": "no-store" },
  });
}
