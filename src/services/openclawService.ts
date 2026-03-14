/**
 * OpenClaw Integration Service
 * Calls the local OpenClaw bot (localhost:18789) to scrape marketplace listings,
 * then saves the results to Firestore via an authenticated Firebase Cloud Function.
 */

import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from '../lib/firebase/client';

const OPENCLAW_URL = 'http://localhost:18789';

export type OpenClawPlatform = 'depop' | 'poshmark';

export interface OpenClawSyncResult {
  count: number;
  platform: OpenClawPlatform;
  username: string;
}

/** Check if OpenClaw is running on localhost */
export async function isOpenClawRunning(): Promise<boolean> {
  try {
    const res = await fetch(`${OPENCLAW_URL}/api/v1/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Use an OpenClaw bot to extract listings from Depop or Poshmark,
 * then save the results to Firestore via an authenticated Cloud Function.
 */
export async function syncMarketplace(
  platform: OpenClawPlatform,
  username: string
): Promise<OpenClawSyncResult> {
  const skillName = platform === 'depop' ? 'depop-sync' : 'poshmark-sync';

  // 1. Call OpenClaw locally — it opens the real browser and scrapes the page
  let response: Response;
  try {
    response = await fetch(`${OPENCLAW_URL}/api/v1/skills/${skillName}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ params: { username } }),
    });
  } catch {
    throw new Error(
      'OpenClaw is not reachable. Make sure it is running on localhost:18789.\n' +
      'See OPENCLAW_SETUP.md for installation instructions.'
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`OpenClaw returned an error: ${response.status} ${text}`);
  }

  const data = await response.json();
  // OpenClaw returns { result: [...] } or the array directly
  const listings: unknown[] = Array.isArray(data) ? data : (data.result ?? []);

  // 2. Save listings to Firestore via authenticated Cloud Function
  const functions = getFunctions(app);
  const saveSync = httpsCallable<
    { platform: string; username: string; listings: unknown[] },
    { success: boolean; count: number }
  >(functions, 'saveMarketplaceSync');

  const result = await saveSync({ platform, username, listings });

  return {
    count: result.data.count,
    platform,
    username,
  };
}
