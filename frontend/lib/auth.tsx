"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, ApiError, SESSION_EXPIRED } from "./api";

export interface User {
  id: number;
  username: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  github_url?: string;
  linkedin_url?: string;
  is_public?: boolean;
  total_solved?: number;
}

interface Auth {
  user: User | null;
  /** False until the saved login has been read, so pages do not flash the wrong state. */
  ready: boolean;
  signIn: (token: string, user: User) => void;
  signOut: () => void;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const updateUser = useCallback((next: User) => {
    localStorage.setItem("cf_user", JSON.stringify(next));
    setUser(next);
  }, []);

  const signIn = useCallback((token: string, next: User) => {
    localStorage.setItem("cf_token", token);
    updateUser(next);
  }, [updateUser]);

  const signOut = useCallback(() => {
    localStorage.removeItem("cf_token");
    localStorage.removeItem("cf_user");
    setUser(null);
  }, []);

  useEffect(() => {
    const restore = () => {
      let saved: User | null = null;
      try {
        if (localStorage.getItem("cf_token")) saved = JSON.parse(localStorage.getItem("cf_user") || "null");
      } catch {}
      setUser(saved);
      return saved;
    };

    if (restore()) {
      // Check the saved login is still valid. Keep it if the server is only unreachable.
      const token = localStorage.getItem("cf_token");
      api<{ user: User }>("/api/auth/me")
        .then(data => { if (localStorage.getItem("cf_token") === token) updateUser(data.user); })
        .catch(err => { if (err instanceof ApiError && err.status === 404) signOut(); });
    }
    setReady(true);

    // Follow sign-in and sign-out from other tabs
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === "cf_token" || e.key === "cf_user") restore();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(SESSION_EXPIRED, signOut);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(SESSION_EXPIRED, signOut);
    };
  }, [signOut, updateUser]);

  const value = useMemo(
    () => ({ user, ready, signIn, signOut, updateUser }),
    [user, ready, signIn, signOut, updateUser]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}

export const loginUrl = (next: string) => `/login?next=${encodeURIComponent(next)}`;

/** For pages that need an account: sends signed-out visitors to login and back again. */
export function useRequireAuth(): User | null {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (ready && !user) router.replace(loginUrl(pathname + window.location.search));
  }, [ready, user, router, pathname]);
  return user;
}

/** For login and register: leaves the page once signed in. Only follows paths on this site. */
export function useRedirectWhenSignedIn(home = "/dashboard") {
  const { user } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!user) return;
    const next = new URLSearchParams(window.location.search).get("next") || "";
    const url = new URL(next || home, window.location.origin);
    const local = next.startsWith("/") && url.origin === window.location.origin;
    router.replace(local ? url.pathname + url.search : home);
  }, [user, router, home]);
}
