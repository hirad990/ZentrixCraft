'use client';

import { account, OAuthProvider } from '@/lib/appwrite/client';
import { SITE_URL } from '@/lib/constants';

export async function signInWithDiscord(): Promise<void> {
  account.createOAuth2Session({
    provider: OAuthProvider.Discord,
    success: `${SITE_URL}/login/?oauth=success`,
    failure: `${SITE_URL}/login/?oauth=failed`,
    scopes: ['identify', 'email'],
  });
}

export async function signOut(): Promise<void> {
  await account.deleteSession({ sessionId: 'current' });
}

export async function getSessionJwt(): Promise<string | null> {
  try {
    const jwt = await account.createJWT();
    return jwt.jwt;
  } catch {
    return null;
  }
}
