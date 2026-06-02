"use client";

import { useEffect, useState } from "react";

const storageKey = "rpss.guestToken";

const token = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export const useGuestToken = () => {
  const [guestToken, setGuestToken] = useState<string | null>(null);

  useEffect(() => {
    const existing = window.localStorage.getItem(storageKey);
    if (existing) {
      setGuestToken(existing);
      return;
    }

    const next = token();
    window.localStorage.setItem(storageKey, next);
    setGuestToken(next);
  }, []);

  return guestToken;
};
