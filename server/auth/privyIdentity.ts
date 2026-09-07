import { createHash } from 'crypto';

const DEFAULT_PRIVY_ADMIN_EMAILS = ['gabriel.dn@icloud.com', 'admin@zar-ai.online'];

export function canonicalPrivyOwnerId(appId: string, subject: string): string {
  const digest = createHash('sha256').update(`privy\0${appId}\0${subject}`).digest('hex');
  return `user_privy_${digest.slice(0, 32)}`;
}

export function isPrivyAdminEmail(
  email: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const configured = String(
    env.PRIVY_ADMIN_EMAILS ||
    env.ZCOS_ADMIN_EMAILS ||
    DEFAULT_PRIVY_ADMIN_EMAILS.join(',')
  )
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return new Set(configured).has(email.trim().toLowerCase());
}

export function privyOwnerId(
  appId: string,
  subject: string,
  verifiedEmail: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  return isPrivyAdminEmail(verifiedEmail, env)
    ? 'user_admin'
    : canonicalPrivyOwnerId(appId, subject);
}
