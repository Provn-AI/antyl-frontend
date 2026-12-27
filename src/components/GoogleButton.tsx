"use client";

import { useEffect, useRef, useState } from "react";
import { googleAuth, type AuthUser } from "@/services/auth.services";

type Role = "developer" | "recruiter";

interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

// Load Google's script once, no matter how many times the component mounts
let scriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Not in a browser"));
  }
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load Google sign-in. Check your connection."));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

// Looks for the wrapper around Google's official button: the loading
// placeholder and the greyed-out / signing-in cover. Google draws the button
// itself inside its own frame, so its font and shape come from the options
// passed to renderButton below. Colours and font come from the Antyl UI kit.
const GOOGLE_BUTTON_CSS = `
  .gb, .gb * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .gb { position: relative; display: flex; align-items: center; justify-content: center; width: 100%; min-height: 44px; border-radius: 999px; }
  .gb-slot { display: flex; justify-content: center; width: 100%; opacity: 0; transform: translateY(2px); transition: opacity .25s ease, transform .3s cubic-bezier(.22, 1, .36, 1); }
  .gb-slot.is-ready { opacity: 1; transform: none; }
  .gb-ph { position: absolute; inset: 0; overflow: hidden; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); }
  .gb-ph::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 20%, rgba(248,245,240,.95) 50%, transparent 80%);
    transform: translateX(-100%); animation: gbShimmer 1.3s ease-in-out infinite; }
  .gb-cover { position: absolute; inset: 0; z-index: 2; display: flex; align-items: center; justify-content: center; gap: 9px; border-radius: 999px; cursor: not-allowed;
    background: rgba(248,245,240,.72); -webkit-backdrop-filter: grayscale(1); backdrop-filter: grayscale(1); color: var(--ink, #1A1A1A); font-size: 14.5px; font-weight: 600;
    animation: gbFade .2s ease; }
  .gb-cover.is-busy { background: rgba(255,255,255,.88); -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px); cursor: progress; }
  .gb-spin { width: 16px; height: 16px; border-radius: 50%; border: 2.5px solid var(--coral, #FF6B4D); border-right-color: transparent; animation: gbSpin .7s linear infinite; }
  @keyframes gbShimmer { to { transform: translateX(100%); } }
  @keyframes gbFade { from { opacity: 0; } }
  @keyframes gbSpin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .gb, .gb * { animation: none !important; transition: none !important; } }
`;

interface GoogleButtonProps {
  mode: "login" | "signup";
  role?: Role | null;          // required when mode is "signup"
  disabled?: boolean;          // e.g. signup with no role chosen yet
  onDisabledClick?: () => void;
  onSuccess: (result: {
    user: AuthUser;
    access_token: string;
    is_new: boolean;
  }) => void | Promise<void>;
  onError?: (message: string) => void;
}

export default function GoogleButton({
  mode,
  role,
  disabled = false,
  onDisabledClick,
  onSuccess,
  onError,
}: GoogleButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  // Google's callback is registered once, so keep the latest props in a ref
  // to make sure it always sees the current role and handlers.
  const latest = useRef({ mode, role, onSuccess, onError });
  useEffect(() => {
    latest.current = { mode, role, onSuccess, onError };
  }, [mode, role, onSuccess, onError]);

  useEffect(() => {
    let cancelled = false;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    if (!clientId) {
      latest.current.onError?.("Google sign-in is not configured.");
      return;
    }

    loadGoogleScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google) return;

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            const { mode, role, onSuccess, onError } = latest.current;

            if (mode === "signup" && !role) {
              onError?.("Please choose Developer or Recruiter first.");
              return;
            }

            setBusy(true);
            try {
              const result = await googleAuth(
                response.credential,
                mode,
                role ?? undefined
              );
              await onSuccess(result);
            } catch (err: unknown) {
              onError?.(
                err instanceof Error
                  ? err.message
                  : "Google sign-in failed. Please try again."
              );
            } finally {
              setBusy(false);
            }
          },
        });

        // Google needs a pixel width, 400 is its maximum
        const width = Math.min(Math.floor(containerRef.current.offsetWidth), 400);

        window.google.accounts.id.renderButton(containerRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          logo_alignment: "center",
          width,
        });

        setReady(true);
      })
      .catch((err: unknown) => {
        latest.current.onError?.(
          err instanceof Error ? err.message : "Could not load Google sign-in."
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const blocked = disabled || busy;

  return (
    <div className="gb" aria-busy={busy || undefined}>
      <style>{GOOGLE_BUTTON_CSS}</style>

      {/* Google renders its official button inside this div */}
      <div
        ref={containerRef}
        className={`gb-slot${ready ? " is-ready" : ""}`}
      />

      {/* Placeholder so the layout doesn't jump while the script loads */}
      {!ready && <div className="gb-ph" aria-hidden="true" />}

      {/* Overlay: blocks clicks when disabled or while signing in */}
      {blocked && (
        <div
          onClick={() => {
            if (disabled && !busy) onDisabledClick?.();
          }}
          className={`gb-cover${busy ? " is-busy" : ""}`}
          role={busy ? "status" : undefined}
        >
          {busy ? (
            <>
              <span className="gb-spin" aria-hidden="true" />
              Signing in...
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}