"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CART_STORAGE_KEY,
  hydrateCustomerCart,
  mergeCartItems,
  normalizeCartItems,
  replaceCartItem,
  removeSubmittedCartItems,
  type CartItem,
} from "../domain/cart";

import { createCartSyncQueue } from "../domain/cart-sync";

type CartContextValue = {
  items: CartItem[];
  count: number;
  hydrated: boolean;
  syncsToAccount: boolean;
  syncState: "idle" | "saving" | "saved" | "error";
  addItem: (variantId: string, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  replaceItem: (currentVariantId: string, nextVariantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
  completeCheckout: (submitted: readonly CartItem[]) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

type CartProviderProps = {
  children: ReactNode;
  customerId: string | null;
  initialItems: readonly CartItem[];
};

export function CartProvider({ children, customerId, initialItems }: CartProviderProps) {
  const [items, setItems] = useState<CartItem[]>([...initialItems]);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<CartContextValue["syncState"]>("idle");
  const storageKey = customerId ? `${CART_STORAGE_KEY}:${customerId}` : `${CART_STORAGE_KEY}:guest`;
  const pendingSyncStorageKey = customerId ? `${storageKey}:pending` : null;
  const initialItemsKey = JSON.stringify(initialItems);
  const hydrationKey = `${storageKey}:${initialItemsKey}`;
  const hydrated = hydratedKey === hydrationKey;
  const syncQueue = useRef<ReturnType<typeof createCartSyncQueue> | null>(null);

  useEffect(() => {
    let accountItems: CartItem[] = [];
    let guestItems: CartItem[] = [];
    let accountItemsExist = false;
    let hasUnsyncedAccountChanges = false;
    try {
      const accountItemsJson = localStorage.getItem(storageKey);
      accountItemsExist = accountItemsJson !== null;
      accountItems = normalizeCartItems(JSON.parse(accountItemsJson ?? "[]"));
      if (customerId) {
        hasUnsyncedAccountChanges =
          accountItemsExist &&
          pendingSyncStorageKey !== null &&
          localStorage.getItem(pendingSyncStorageKey) === "1";
        guestItems = normalizeCartItems(
          JSON.parse(localStorage.getItem(`${CART_STORAGE_KEY}:guest`) ?? "[]"),
        );
      }
    } catch {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(`${CART_STORAGE_KEY}:guest`);
      if (pendingSyncStorageKey) localStorage.removeItem(pendingSyncStorageKey);
    }

    const serverItems = normalizeCartItems(JSON.parse(initialItemsKey));
    const frame = window.requestAnimationFrame(() => {
      setItems(
        customerId
          ? hydrateCustomerCart(serverItems, accountItems, guestItems, hasUnsyncedAccountChanges)
          : guestItems.length > 0
            ? guestItems
            : accountItems,
      );
      if (customerId && guestItems.length > 0 && pendingSyncStorageKey) {
        localStorage.setItem(pendingSyncStorageKey, "1");
      }
      setHydratedKey(hydrationKey);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [customerId, initialItemsKey, pendingSyncStorageKey, storageKey, hydrationKey]);

  useEffect(() => {
    if (!customerId) return;
    const queue = createCartSyncQueue({
      initialItems: normalizeCartItems(JSON.parse(initialItemsKey)),
      save: async (snapshot, signal) => {
        const response = await fetch("/api/cart/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: snapshot }),
          signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
        });
        if (!response.ok) throw new Error("Cart sync failed");
      },
      onState: setSyncState,
      onSaved: () => {
        try {
          localStorage.removeItem(CART_STORAGE_KEY + ":guest");
          if (pendingSyncStorageKey) localStorage.removeItem(pendingSyncStorageKey);
        } catch {
          /* Keep the in-memory cart when browser storage is unavailable. */
        }
      },
    });
    syncQueue.current = queue;
    return () => {
      queue.dispose();
      syncQueue.current = null;
    };
  }, [customerId, initialItemsKey, pendingSyncStorageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      /* Optional local persistence. */
    }
    syncQueue.current?.schedule(items);
  }, [hydrated, items, storageKey, customerId, initialItemsKey]);

  const markAccountCartPending = useCallback(() => {
    try {
      if (pendingSyncStorageKey) localStorage.setItem(pendingSyncStorageKey, "1");
    } catch {
      /* Storage can be unavailable; retain the in-memory cart. */
    }
  }, [pendingSyncStorageKey]);

  const invalidateCheckoutKey = useCallback(() => {
    try {
      sessionStorage.removeItem("lakh-checkout-idempotency-v1");
    } catch {
      /* Optional legacy cache. */
    }
  }, []);

  const addItem = useCallback(
    (variantId: string, quantity = 1) => {
      invalidateCheckoutKey();
      markAccountCartPending();
      if (customerId) setSyncState("saving");
      setItems((current) => mergeCartItems(current, [{ variantId, quantity }]));
    },
    [customerId, invalidateCheckoutKey, markAccountCartPending],
  );

  const setQuantity = useCallback(
    (variantId: string, quantity: number) => {
      invalidateCheckoutKey();
      markAccountCartPending();
      setItems((current) =>
        quantity < 1
          ? current.filter((item) => item.variantId !== variantId)
          : normalizeCartItems(
              current.map((item) => (item.variantId === variantId ? { ...item, quantity } : item)),
            ),
      );
    },
    [invalidateCheckoutKey, markAccountCartPending],
  );

  const removeItem = useCallback(
    (variantId: string) => {
      invalidateCheckoutKey();
      markAccountCartPending();
      setItems((current) => current.filter((item) => item.variantId !== variantId));
    },
    [invalidateCheckoutKey, markAccountCartPending],
  );

  const replaceItem = useCallback(
    (currentVariantId: string, nextVariantId: string, quantity: number) => {
      invalidateCheckoutKey();
      markAccountCartPending();
      setItems((current) => replaceCartItem(current, currentVariantId, nextVariantId, quantity));
    },
    [invalidateCheckoutKey, markAccountCartPending],
  );

  const clearCart = useCallback(() => {
    invalidateCheckoutKey();
    markAccountCartPending();
    setItems([]);
  }, [invalidateCheckoutKey, markAccountCartPending]);

  const completeCheckout = useCallback(
    (submitted: readonly CartItem[]) => {
      markAccountCartPending();
      setItems((current) => removeSubmittedCartItems(current, submitted));
    },
    [markAccountCartPending],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.reduce((total, item) => total + item.quantity, 0),
      hydrated,
      syncsToAccount: customerId !== null,
      syncState,
      addItem,
      setQuantity,
      replaceItem,
      removeItem,
      clearCart,
      completeCheckout,
    }),
    [
      customerId,
      items,
      hydrated,
      syncState,
      addItem,
      setQuantity,
      replaceItem,
      removeItem,
      clearCart,
      completeCheckout,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider.");
  return context;
}
