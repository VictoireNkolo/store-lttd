"use client";

import { useEffect } from "react";
import { rememberUtm } from "@/shared/utm/utm-storage";

const VISITS_URL = "/api/visites";

// Remembers the utm_* of the landing address for the session (FO-08 §3) so that the order carries them, and counts
// the visit once per landing. Draws nothing.
export function UtmTracker() {
  useEffect(() => {
    const utm = rememberUtm(window.sessionStorage, window.location.search);
    if (!utm?.utm_source) return;
    const marker = `ltdd-utm-counted:${JSON.stringify(utm)}`;
    if (window.sessionStorage.getItem(marker)) return;
    window.sessionStorage.setItem(marker, "1");
    void fetch(VISITS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: utm.utm_source, medium: utm.utm_medium ?? "", campaign: utm.utm_campaign ?? "" }),
      keepalive: true,
    }).catch(() => undefined);
  }, []);
  return null;
}
