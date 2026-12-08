import { Capacitor } from '@capacitor/core';
import {
  NativePurchases,
  PURCHASE_TYPE,
  type Product,
  type Transaction,
} from '@capgo/native-purchases';

export const FULL_UNLOCK_PRODUCT_ID = 'cubieants_full_unlock';
export const FREE_LEVEL_COUNT = 3;

const ENTITLEMENT_STORAGE_KEY = 'cubieants_full_unlock_v1';

export function isLevelFree(levelNumber: number): boolean {
  return levelNumber <= FREE_LEVEL_COUNT;
}

export function loadCachedUnlock(): boolean {
  try {
    return localStorage.getItem(ENTITLEMENT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveCachedUnlock(unlocked: boolean): void {
  try {
    if (unlocked) {
      localStorage.setItem(ENTITLEMENT_STORAGE_KEY, '1');
    } else {
      localStorage.removeItem(ENTITLEMENT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function isPurchasedTransaction(tx: Transaction): boolean {
  if (tx.productIdentifier !== FULL_UNLOCK_PRODUCT_ID) return false;
  if (Capacitor.getPlatform() === 'android') {
    return tx.purchaseState === '1';
  }
  return !tx.revocationDate;
}

export async function syncNativeEntitlement(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return loadCachedUnlock();
  }

  try {
    const { isBillingSupported } = await NativePurchases.isBillingSupported();
    if (!isBillingSupported) return loadCachedUnlock();

    const { purchases } = await NativePurchases.getPurchases({
      productType: PURCHASE_TYPE.INAPP,
    });
    const owned = purchases.some(isPurchasedTransaction);
    saveCachedUnlock(owned);
    return owned;
  } catch {
    return loadCachedUnlock();
  }
}

export function subscribeNativeEntitlement(
  onUnlocked: () => void
): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  const handlePromise = NativePurchases.addListener(
    'transactionUpdated',
    (tx) => {
      if (isPurchasedTransaction(tx)) {
        saveCachedUnlock(true);
        onUnlocked();
      }
    }
  );

  return () => {
    void handlePromise.then((handle) => handle.remove()).catch(() => {});
  };
}

export async function fetchUnlockProduct(): Promise<Product | null> {
  if (!Capacitor.isNativePlatform()) return null;

  try {
    const { isBillingSupported } = await NativePurchases.isBillingSupported();
    if (!isBillingSupported) return null;

    const { product } = await NativePurchases.getProduct({
      productIdentifier: FULL_UNLOCK_PRODUCT_ID,
      productType: PURCHASE_TYPE.INAPP,
    });
    return product;
  } catch {
    return null;
  }
}

export type PurchaseResult =
  | { status: 'unlocked' }
  | { status: 'pending' }
  | { status: 'canceled' }
  | { status: 'unavailable'; message: string };

export async function purchaseFullUnlock(
  offerToken?: string
): Promise<PurchaseResult> {
  if (!Capacitor.isNativePlatform()) {
    return {
      status: 'unavailable',
      message:
        'In-app purchases are processed by Google Play or Apple App Store inside the installed mobile app.',
    };
  }

  try {
    const { isBillingSupported } = await NativePurchases.isBillingSupported();
    if (!isBillingSupported) {
      return {
        status: 'unavailable',
        message: 'Store billing is not available on this device right now.',
      };
    }

    const tx = await NativePurchases.purchaseProduct({
      productIdentifier: FULL_UNLOCK_PRODUCT_ID,
      productType: PURCHASE_TYPE.INAPP,
      ...(offerToken ? { offerToken } : {}),
    });

    if (Capacitor.getPlatform() === 'android' && tx.purchaseState === '0') {
      return { status: 'pending' };
    }

    if (isPurchasedTransaction(tx)) {
      saveCachedUnlock(true);
      return { status: 'unlocked' };
    }

    return {
      status: 'unavailable',
      message: 'Purchase could not be verified yet. Try Restore Purchase in a moment.',
    };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const msg =
      err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: unknown }).message ?? '')
          : '';

    if (
      code === 'USER_CANCELED' ||
      /cancel/i.test(msg)
    ) {
      return { status: 'canceled' };
    }

    if (code === 'ITEM_ALREADY_OWNED') {
      saveCachedUnlock(true);
      return { status: 'unlocked' };
    }

    if (code === 'PURCHASE_PENDING') {
      return { status: 'pending' };
    }

    return {
      status: 'unavailable',
      message:
        'Google Play checkout is unavailable. Make sure the app was installed from Google Play with product "cubieants_full_unlock" active.',
    };
  }
}

export async function restoreFullUnlock(): Promise<{
  unlocked: boolean;
  message: string;
}> {
  if (!Capacitor.isNativePlatform()) {
    return {
      unlocked: loadCachedUnlock(),
      message:
        'Restore Purchase works inside the Google Play or App Store mobile app.',
    };
  }

  try {
    await NativePurchases.restorePurchases();
    const owned = await syncNativeEntitlement();
    return owned
      ? { unlocked: true, message: 'Previous purchase restored!' }
      : {
          unlocked: false,
          message: 'No previous Full Colony Unlock purchase was found for this store account.',
        };
  } catch {
    return {
      unlocked: loadCachedUnlock(),
      message: 'Could not reach the store right now. Check your connection and try again.',
    };
  }
}
