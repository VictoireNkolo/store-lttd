"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CartLine } from "@/shared/cart/cart-lines";
import type { VerifiedCartResponse } from "../in/next/order-api";

export const CART_VERIFY_URL = "/api/cart/verify";
const DEBOUNCE_MS = 250;

export type VerifiedCart = VerifiedCartResponse;
export type VerifiedCartLine = VerifiedCart["lines"][number];
export type Fulfillment = { mode: "delivery" | "pickup"; zoneId: string | null };

type State = { status: "idle" | "loading" | "ready" | "error"; cart: VerifiedCart | null };

// Prices and stock always come from the server (docs/front-office/06 §2): the cart only holds identifiers
// and quantities, and is checked again whenever it changes.
export function useCartVerification(lines: readonly CartLine[], options: { enabled: boolean; fulfillment?: Fulfillment | null }) {
  const [state, setState] = useState<State>({ status: "idle", cart: null });
  const [attempt, setAttempt] = useState(0);
  const requestId = useRef(0);
  const payload = JSON.stringify({
    lines: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
    ...(options.fulfillment ? { fulfillment: options.fulfillment } : {}),
  });

  useEffect(() => {
    if (!options.enabled) return;
    if (lines.length === 0) {
      setState({ status: "ready", cart: null });
      return;
    }
    const id = ++requestId.current;
    const controller = new AbortController();
    setState((current) => ({ ...current, status: "loading" }));
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(CART_VERIFY_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, signal: controller.signal });
        if (!response.ok) throw new Error(`verify ${response.status}`);
        const cart = (await response.json()) as VerifiedCart;
        if (id === requestId.current) setState({ status: "ready", cart });
      } catch {
        if (!controller.signal.aborted && id === requestId.current) setState((current) => ({ ...current, status: "error" }));
      }
    }, DEBOUNCE_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
    // `payload` carries the lines and the fulfillment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload, options.enabled, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, retry };
}
