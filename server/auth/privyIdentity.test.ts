import { describe, expect, it } from 'vitest';

import { canonicalPrivyOwnerId, isPrivyAdminEmail, privyOwnerId } from './privyIdentity.js';

describe('universal Privy Identity', () => {
  const env = { PRIVY_ADMIN_EMAILS: 'owner@example.com,admin@zar-ai.online' };

  it('grants administrator access only to a configured verified email', () => {
    expect(isPrivyAdminEmail(' OWNER@example.com ', env)).toBe(true);
    expect(isPrivyAdminEmail('user@example.com', env)).toBe(false);
  });

  it('maps the admin email to the stable admin owner without changing normal owner IDs', () => {
    expect(privyOwnerId('app', 'did:privy:owner', 'owner@example.com', env)).toBe('user_admin');
    expect(privyOwnerId('app', 'did:privy:user', 'user@example.com', env)).toBe(
      canonicalPrivyOwnerId('app', 'did:privy:user'),
    );
  });
});
