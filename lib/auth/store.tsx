"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useToast } from "@/components/ui/Toast";
import {
  DEMO_ADDRESSES,
  DEMO_OTP,
  DEMO_USER,
  type DemoUser,
  type SavedAddress,
} from "./demo";

/**
 * Demo account session.
 *
 * There is no backend yet, so "sign in" materializes a fixture user and the
 * session persists in localStorage — same pattern as the cart. Every method
 * here is shaped like the async call it will become (Google OAuth, SMS OTP),
 * so the UI never has to know it is talking to fixtures.
 */

const STORAGE_KEY = "dmadrugada-demo-session";

type AuthContextValue = {
  user: DemoUser | null;
  addresses: SavedAddress[];
  /** False until localStorage has been read — guards against SSR mismatch. */
  hydrated: boolean;
  /** Demo: resolves instantly with the fixture Google account. */
  signInWithGoogle: () => void;
  /** Demo: "sends" the OTP — always succeeds, the code is DEMO_OTP. */
  requestCode: (phone: string) => void;
  /** Demo: only DEMO_OTP is accepted, so validation behaves like the real one. */
  verifyCode: (phone: string, code: string) => boolean;
  signOut: () => void;
  addAddress: (input: Omit<SavedAddress, "id">) => void;
  removeAddress: (id: string) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

type StoredSession = {
  user: DemoUser;
  addresses: SavedAddress[];
};

/** localStorage is untrusted input — validate the shape before believing it. */
function loadSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof (parsed as StoredSession).user?.name !== "string" ||
      typeof (parsed as StoredSession).user?.phone !== "string" ||
      !Array.isArray((parsed as StoredSession).addresses)
    ) {
      return null;
    }
    return parsed as StoredSession;
  } catch {
    return null;
  }
}

function saveSession(session: StoredSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (session) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Private mode or quota — the in-memory session still works.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<DemoUser | null>(null);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const { showToast } = useToast();

  // Deferred one tick so hydrating from storage never triggers a synchronous
  // cascading render, and so the server and first client render agree.
  useEffect(() => {
    const id = setTimeout(() => {
      const session = loadSession();
      if (session) {
        setUser(session.user);
        setAddresses(session.addresses);
      }
      setHydrated(true);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveSession(user ? { user, addresses } : null);
  }, [user, addresses, hydrated]);

  const greet = useCallback(
    (u: DemoUser) => showToast(`Hola, ${u.name.split(" ")[0]} 👋`),
    [showToast],
  );

  const signInWithGoogle = useCallback(() => {
    setUser(DEMO_USER);
    setAddresses((prev) => (prev.length > 0 ? prev : DEMO_ADDRESSES));
    greet(DEMO_USER);
  }, [greet]);

  const requestCode = useCallback(() => {
    // Real version sends an SMS here; the demo just moves the sheet to the
    // OTP step. The declared type keeps the phone parameter so the call
    // shape matches the future API.
  }, []);

  const verifyCode = useCallback(
    (phone: string, code: string) => {
      if (code !== DEMO_OTP) return false;
      const u: DemoUser = { name: "Cliente", phone, provider: "phone" };
      setUser(u);
      setAddresses((prev) => (prev.length > 0 ? prev : DEMO_ADDRESSES));
      greet(u);
      return true;
    },
    [greet],
  );

  const signOut = useCallback(() => {
    setUser(null);
    setAddresses([]);
    showToast("Sesión cerrada", "info");
  }, [showToast]);

  const addAddress = useCallback(
    (input: Omit<SavedAddress, "id">) => {
      setAddresses((prev) => [
        ...prev,
        { ...input, id: `addr-${Date.now().toString(36)}` },
      ]);
      showToast("Dirección guardada");
    },
    [showToast],
  );

  const removeAddress = useCallback(
    (id: string) => {
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      showToast("Dirección eliminada", "danger");
    },
    [showToast],
  );

  const value = useMemo(
    () => ({
      user,
      addresses,
      hydrated,
      signInWithGoogle,
      requestCode,
      verifyCode,
      signOut,
      addAddress,
      removeAddress,
    }),
    [
      user,
      addresses,
      hydrated,
      signInWithGoogle,
      requestCode,
      verifyCode,
      signOut,
      addAddress,
      removeAddress,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
