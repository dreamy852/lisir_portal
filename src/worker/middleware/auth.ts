import type {Context, MiddlewareHandler} from 'hono';
import type {AdminIdentity, AppVariables, WorkerEnv} from '../types';

interface JwkKey {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

const jwksCache = new Map<string, {keys: JwkKey[]; fetchedAt: number}>();
let ephemeralDevSecret: string | null = null;

function getEphemeralDevSecret(env: WorkerEnv): string {
  if (env.DEV_SESSION_SECRET && env.DEV_SESSION_SECRET.length >= 16) {
    return env.DEV_SESSION_SECRET;
  }
  if (!ephemeralDevSecret) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    ephemeralDevSecret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return ephemeralDevSecret;
}

function base64UrlDecode(str: string): Uint8Array {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function fetchAccessJwks(teamDomain: string): Promise<JwkKey[]> {
  const cleanDomain = teamDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const cached = jwksCache.get(cleanDomain);
  if (cached && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
    return cached.keys;
  }
  const resp = await fetch(`https://${cleanDomain}/cdn-cgi/access/certs`);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Cloudflare Access certs: ${resp.status}`);
  }
  const data = (await resp.json()) as {keys?: JwkKey[]};
  const keys = data.keys ?? [];
  jwksCache.set(cleanDomain, {keys, fetchedAt: Date.now()});
  return keys;
}

export async function verifyCloudflareAccessJwt(
  token: string,
  teamDomain: string,
  expectedAud: string,
): Promise<{email: string} | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const headerJson = JSON.parse(new TextDecoder().decode(base64UrlDecode(headerB64))) as {
    kid?: string;
    alg?: string;
  };
  const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(payloadB64))) as {
    aud?: string | string[];
    iss?: string;
    exp?: number;
    nbf?: number;
    email?: string;
  };

  if (headerJson.alg && headerJson.alg !== 'RS256') return null;

  const now = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp < now) return null;
  if (payload.nbf && payload.nbf > now + 30) return null;

  const cleanDomain = teamDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (payload.iss && payload.iss !== `https://${cleanDomain}`) return null;

  const audList = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audList.includes(expectedAud)) return null;
  if (!payload.email) return null;

  const keys = await fetchAccessJwks(cleanDomain);
  const matchingKey = keys.find((k) => k.kid === headerJson.kid) ?? keys[0];
  if (!matchingKey) return null;

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: matchingKey.kty,
      n: matchingKey.n,
      e: matchingKey.e,
      alg: 'RS256',
      ext: true,
    },
    {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'},
    false,
    ['verify'],
  );

  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const sigBytes = base64UrlDecode(sigB64);
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    sigBytes.buffer as ArrayBuffer,
    signingInput,
  );
  if (!valid) return null;

  return {email: payload.email.toLowerCase()};
}

export function isEmailAllowlisted(email: string, allowlistRaw?: string): boolean {
  if (!allowlistRaw || allowlistRaw.trim() === '') return false;
  const allowed = allowlistRaw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.toLowerCase());
}

// WebCrypto PBKDF2 password hashing & verification for local development preview only
export async function hashDevPasscode(passcode: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passcode),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations: 100_000, hash: 'SHA-256'},
    keyMaterial,
    256,
  );
  return `pbkdf2:${base64UrlEncode(salt)}:${base64UrlEncode(new Uint8Array(bits))}`;
}

export async function verifyDevPasscode(passcode: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const salt = base64UrlDecode(parts[1]);
  const expected = parts[2];
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passcode),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations: 100_000, hash: 'SHA-256'},
    keyMaterial,
    256,
  );
  const actual = base64UrlEncode(new Uint8Array(bits));
  return timingSafeEqual(actual, expected);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function signDevSessionToken(email: string, env: WorkerEnv): Promise<string> {
  const payload = JSON.stringify({
    email,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
  });
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(payload));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getEphemeralDevSecret(env)),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return `${payloadB64}.${base64UrlEncode(new Uint8Array(sig))}`;
}

export async function verifyDevSessionToken(token: string, env: WorkerEnv): Promise<string | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getEphemeralDevSecret(env)),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['verify'],
  );
  const sigBytes = base64UrlDecode(sigB64);
  const ok = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes.buffer as ArrayBuffer,
    new TextEncoder().encode(payloadB64),
  );
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(payloadB64))) as {
    email?: string;
    exp?: number;
  };
  if (!payload.email || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload.email;
}

export async function resolveAdminIdentity(
  c: Context<{Bindings: WorkerEnv; Variables: AppVariables}>,
): Promise<AdminIdentity | null> {
  const env = c.env;
  const isProd = env.ENVIRONMENT === 'production';
  const hasCfAccessConfig = Boolean(env.CF_ACCESS_TEAM_DOMAIN && env.CF_ACCESS_AUD);

  // 1. Cloudflare Access verification (mandatory in production or whenever configured)
  const cfJwt = c.req.header('Cf-Access-Jwt-Assertion');
  if (hasCfAccessConfig) {
    if (!cfJwt) return null;
    try {
      const verified = await verifyCloudflareAccessJwt(
        cfJwt,
        env.CF_ACCESS_TEAM_DOMAIN!,
        env.CF_ACCESS_AUD!,
      );
      if (!verified) return null;
      if (!isEmailAllowlisted(verified.email, env.ADMIN_ALLOWED_EMAILS)) {
        return null;
      }
      return {email: verified.email, authMethod: 'cloudflare_access'};
    } catch {
      return null;
    }
  }

  // In production without Cloudflare Access configured, fail closed!
  if (isProd) {
    return null;
  }

  // 2. Local development / preview Bearer token (NEVER active when ENVIRONMENT=production)
  const authHeader = c.req.header('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const email = await verifyDevSessionToken(token, env);
    if (email) {
      return {email, authMethod: 'local_dev_session'};
    }
  }

  return null;
}

export const requireAdminMiddleware: MiddlewareHandler<{
  Bindings: WorkerEnv;
  Variables: AppVariables;
}> = async (c, next) => {
  const identity = await resolveAdminIdentity(c);
  if (!identity) {
    return c.json(
      {
        error: 'unauthorized',
        message: 'Administrator authentication via Cloudflare Access is required.',
      },
      401,
    );
  }
  c.set('adminIdentity', identity);
  await next();
};
