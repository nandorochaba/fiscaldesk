interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 10_000;
const buckets = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const IP_VALUE_REGEX = /^[a-fA-F0-9:.]{3,45}$/;

function sanitizeIpCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^\[|\]$/g, "");
  if (!cleaned || !IP_VALUE_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned.toLowerCase();
}

/**
 * Extrai o IP do cliente priorizando cabeçalhos confiáveis de borda (Vercel/Cloudflare/proxy)
 * e, no fallback de X-Forwarded-For, utiliza o salto mais à direita adicionado pelo proxy
 * em vez do primeiro valor controlável pelo cliente.
 */
export function extractClientIp(headerStore: Pick<Headers, "get">): string | null {
  const vercelIp = sanitizeIpCandidate(headerStore.get("x-vercel-forwarded-for")?.split(",")[0]);
  if (vercelIp) return vercelIp;

  const cfIp = sanitizeIpCandidate(headerStore.get("cf-connecting-ip"));
  if (cfIp) return cfIp;

  const realIp = sanitizeIpCandidate(headerStore.get("x-real-ip"));
  if (realIp) return realIp;

  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const candidate = sanitizeIpCandidate(parts[i]);
      if (candidate) return candidate;
    }
  }

  return null;
}

function evictOverflowBuckets(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;

  buckets.forEach((v, k) => {
    if (v.resetAt <= now) {
      buckets.delete(k);
    }
  });

  // Se o mapa ainda estiver no limite (rajada de chaves novas), remove as mais antigas (FIFO)
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

/**
 * Limitador de taxa por instância com teto rígido de memória para proteção contra abuso.
 * Em arquiteturas distribuídas multi-região, deve ser complementado por camada externa (WAF/Redis).
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  now = Date.now()
): RateLimitResult {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (!existing) {
      evictOverflowBuckets(now);
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function getRateLimitBucketCount(): number {
  return buckets.size;
}

export function clearRateLimitBucketsForTest(): void {
  buckets.clear();
}
