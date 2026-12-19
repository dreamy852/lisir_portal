export interface WorkerEnv {
  DB: D1Database;
  R2: R2Bucket;
  ASSETS?: Fetcher;
  ENVIRONMENT?: string;
  APP_URL?: string;
  DEFAULT_TIMEZONE?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  ADMIN_ALLOWED_EMAILS?: string;
  ADMIN_DEV_PASSCODE?: string;
  DEV_SESSION_SECRET?: string;
  TURNSTILE_SECRET_KEY?: string;
  EMAIL_PROVIDER?: string;
  EMAIL_FROM_ADDRESS?: string;
  EMAIL_FROM_NAME?: string;
  EMAIL_API_TOKEN?: string;
  OWNER_NOTIFICATION_EMAIL?: string;
}

export interface AdminIdentity {
  email: string;
  authMethod: 'cloudflare_access' | 'local_dev_session';
}

export type AppVariables = {
  adminIdentity?: AdminIdentity;
  clientIp: string;
};
