import type { CommunityPriceItem, MerchantCommunityPost } from '../types/marketplace';

export const COMMUNITY_STORAGE_PREFIX = 'shapes_merchant_community_v1_';
export const COMMUNITY_UPDATED_EVENT = 'shapes-community-updated';

export function getMerchantProfileUrl(merchantId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/?store=${encodeURIComponent(merchantId)}`;
}

export function getMerchantPriceListUrl(merchantId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/?store=${encodeURIComponent(merchantId)}&tab=price_lists`;
}

export function loadMerchantCommunityPosts(merchantId: string): MerchantCommunityPost[] {
  try {
    const raw = window.localStorage.getItem(`${COMMUNITY_STORAGE_PREFIX}${merchantId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MerchantCommunityPost[]) : [];
  } catch {
    return [];
  }
}

export function saveMerchantCommunityPosts(merchantId: string, items: MerchantCommunityPost[]) {
  try {
    window.localStorage.setItem(
      `${COMMUNITY_STORAGE_PREFIX}${merchantId}`,
      JSON.stringify(items),
    );
    window.dispatchEvent(
      new CustomEvent(COMMUNITY_UPDATED_EVENT, { detail: { merchantId } }),
    );
  } catch {
    // Non-fatal storage quota error
  }
}

export function appendMerchantPriceList(
  merchantId: string,
  title: string,
  body: string,
  priceItems: CommunityPriceItem[],
): MerchantCommunityPost {
  const existing = loadMerchantCommunityPosts(merchantId);
  const newPost: MerchantCommunityPost = {
    id: `comm_${Date.now()}`,
    merchantId,
    type: 'price_list',
    title: title.trim() || 'Updated Price List',
    body: body.trim(),
    postedAt: 'Just now',
    priceItems,
  };
  saveMerchantCommunityPosts(merchantId, [newPost, ...existing]);
  return newPost;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}
