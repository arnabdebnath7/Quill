"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ThemeToggle } from "@/components/theme-toggle";
import { QuillLogoMark } from "@/components/quill-logo";
import { isFirebaseError, signInWithGoogle, SignInCancelled } from "@/lib/firebase";
import { QuillIllustration } from "./illustration";

const EASE = [0.22, 1, 0.36, 1] as const;

type Status = "idle" | "google" | "exchanging";

class ExchangeError extends Error {}

function describeGoogleError(error: unknown): string {
  if (error instanceof ExchangeError) return error.message;

  if (isFirebaseError(error)) {
    switch (error.code) {
      case "auth/unauthorized-domain":
        return "This website (" + window.location.hostname + ") is not authorised in Firebase Authentication. Add this exact hostname under Authentication → Settings → Authorised domains.";
      case "auth/operation-not-allowed":
        return "Google sign-in is not enabled for the Quill Firebase project. Enable Google under Authentication → Sign-in method.";
      case "auth/popup-blocked":
        return "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.";
      case "auth/popup-closed-by-user":
      case "auth/cancelled-popup-request":
        return "The Google sign-in window was closed before sign-in finished.";
      case "auth/network-request-failed":
        return "Could not reach Google or Firebase. Check your connection and try again.";
      case "auth/invalid-api-key":
        return "Quill's Firebase web API key is invalid. Check the Firebase web app configuration.";
      case "auth/account-exists-with-different-credential":
        return "This email is already linked to a different sign-in method.";
      case "auth/user-disabled":
        return "This Google account has been disabled for this app.";
      case "auth/internal-error":
      case "auth/invalid-credential":
        return "Google could not complete the OAuth check. Verify that the Google provider is enabled and its Firebase OAuth redirect URI is configured.";
      default:
        return "Google sign-in failed (" + error.code.replace("auth/", "") + "). Please try again.";
    }
  }

  if (error instanceof TypeError) return "Could not reach Quill. Check your connection and try again.";
  return "Something went wrong while signing in. Please try again.";
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.29a12 12 0 0 0 0 10.76l3.98-3.1Z" />
      <path fill="#EA4335" d="M12 4.76c1.76 0 3.35.6 4.59 1.8l3.44-3.44A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.62l3.98 3.1C6.22 6.87 8.87 4.76 12 4.76Z" />
    </svg>
  );
}

function Spinner() {
  return (
    <motion.span
      className="h-[18px] w-[18px] shrink-0 rounded-full border-2 border-brand/20 border-t-brand"
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 0.7, ease: "linear" }}
    />
  );
}

const pillButton =
  "flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-line bg-card px-6 text-[15px] font-medium text-ink shadow-[0_2px_8px_rgba(0,0,0,.06)] transition-all hover:border-line-strong hover:bg-paper-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100";

export function LoginClient() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const exchange = useCallback(
    async (idToken: string) => {
      const res = await fetch("/api/auth/firebase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new ExchangeError(body?.error || "Quill could not finish signing you in. Please try again.");
      }

      router.replace("/today");
      router.refresh();
    },
    [router],
  );

  const continueWithGoogle = useCallback(async () => {
    if (status !== "idle") return;
    setError(null);
    setStatus("google");

    try {
      const idToken = await signInWithGoogle();
      if (!mountedRef.current) return;
      setStatus("exchanging");
      await exchange(idToken);
    } catch (err) {
      if (!mountedRef.current) return;
      if (!(err instanceof SignInCancelled)) {
        console.error("[login] Google sign-in failed", err);
        setError(describeGoogleError(err));
      }
      setStatus("idle");
    }
  }, [exchange, status]);

  const busy = status !== "idle";
  const buttonLabel =
    status === "google" ? "Waiting for Google…" :
    status === "exchanging" ? "Opening your workspace…" :
    "Continue with Google";

  return (
    <div className="themed relative flex min-h-dvh flex-col bg-paper text-ink">
      <div className="flex items-center justify-between px-6 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <QuillLogoMark size={32} className="shrink-0 overflow-hidden rounded-full" />
          <span className="font-display text-[22px] font-semibold tracking-[-0.02em] text-brand">quill</span>
        </div>
        <ThemeToggle />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-6 py-8 sm:px-8">
        <div className="w-full max-w-[360px]">
          <QuillIllustration />

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.5, ease: EASE }}
            className="mt-2 text-center"
          >
            <h1 className="font-display text-[32px] font-[550] leading-[1.15] tracking-[-0.03em] text-brand sm:text-[36px]">
              The journal for
              <br />
              traders who think
            </h1>
            <p className="mx-auto mt-3 max-w-[300px] text-[14px] leading-relaxed text-sub">
              A calm, private workspace for trades, notes and behavioural intelligence.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.55, ease: EASE }}
            className="mt-8 flex flex-col"
          >
            <button type="button" onClick={continueWithGoogle} disabled={busy} className={pillButton}>
              {busy ? <Spinner /> : <GoogleMark />}
              {buttonLabel}
            </button>
            <p className="mt-4 px-4 text-center text-[11px] leading-[1.6] text-faint">
              Sign in with your Google account to open your Quill workspace.
            </p>
          </motion.div>

          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 px-2 text-center text-[13px] leading-relaxed text-down"
            >
              {error}
            </motion.p>
          )}
        </div>
      </div>
    </div>
  );
}
