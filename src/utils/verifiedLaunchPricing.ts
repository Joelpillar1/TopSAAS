import { useEffect, useState } from 'react';

/**
 * Verified Launch pricing.
 *
 * The Christmas Promo sells Verified Launch for $5.99 until the end of
 * December 28, 2026 (23:59:59 UTC). After that, the price goes back to $9.
 * Every price shown in the UI reads from this file so the switch is automatic.
 */
export const CHRISTMAS_SALE_END_TIMESTAMP = Date.UTC(2026, 11, 28, 23, 59, 59);

export const VERIFIED_LAUNCH_PROMO_PRICE_USD = 5.99;
export const VERIFIED_LAUNCH_STANDARD_PRICE_USD = 9;

export function isChristmasPromoActive(now: number = Date.now()): boolean {
  return now < CHRISTMAS_SALE_END_TIMESTAMP;
}

export function getVerifiedLaunchPriceUsd(now: number = Date.now()): number {
  return isChristmasPromoActive(now)
    ? VERIFIED_LAUNCH_PROMO_PRICE_USD
    : VERIFIED_LAUNCH_STANDARD_PRICE_USD;
}

export function formatUsdPrice(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

/** Price label for the one-time Verified Launch at the given time. */
export function getVerifiedLaunchPriceLabel(now: number = Date.now()): string {
  return formatUsdPrice(getVerifiedLaunchPriceUsd(now));
}

/**
 * Returns true while the Christmas Promo is active and flips to false at the
 * deadline, so an open page updates without a reload.
 */
export function useChristmasPromoActive(): boolean {
  const [active, setActive] = useState<boolean>(() => isChristmasPromoActive());

  useEffect(() => {
    if (!active) return;
    const delay = CHRISTMAS_SALE_END_TIMESTAMP - Date.now();
    if (delay <= 0) {
      setActive(false);
      return;
    }
    const timer = setTimeout(() => setActive(isChristmasPromoActive()), delay + 500);
    return () => clearTimeout(timer);
  }, [active]);

  return active;
}

/** Live price label for the one-time Verified Launch ($5.99 during the promo, then $9). */
export function useVerifiedLaunchPriceLabel(): string {
  const promoActive = useChristmasPromoActive();
  return formatUsdPrice(
    promoActive ? VERIFIED_LAUNCH_PROMO_PRICE_USD : VERIFIED_LAUNCH_STANDARD_PRICE_USD
  );
}
