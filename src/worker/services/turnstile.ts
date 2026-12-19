import type {WorkerEnv} from '../types';

export async function verifyTurnstileToken(
  token: string,
  remoteIp: string,
  env: WorkerEnv,
): Promise<{success: boolean; error?: string}> {
  if (!token || token.trim().length === 0) {
    return {success: false, error: 'Missing Turnstile verification token.'};
  }

  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  const isProd = env.ENVIRONMENT === 'production';

  if (!secret) {
    if (!isProd && token === 'dev-local-pass') {
      return {success: true};
    }
    if (isProd) {
      return {success: false, error: 'Turnstile verification is not configured on the server.'};
    }
    // Allow local dev fallback token if secret is not configured
    return token === 'dev-local-pass'
      ? {success: true}
      : {success: false, error: 'Invalid verification token.'};
  }

  const formData = new FormData();
  formData.append('secret', secret);
  formData.append('response', token);
  if (remoteIp) {
    formData.append('remoteip', remoteIp);
  }

  try {
    const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
    });
    if (!resp.ok) {
      return {success: false, error: 'Turnstile verification service unavailable.'};
    }
    const result = (await resp.json()) as {success: boolean; 'error-codes'?: string[]};
    if (!result.success) {
      return {
        success: false,
        error: `Turnstile check failed (${(result['error-codes'] ?? []).join(', ') || 'invalid'})`,
      };
    }
    return {success: true};
  } catch {
    return {success: false, error: 'Turnstile verification request failed.'};
  }
}
