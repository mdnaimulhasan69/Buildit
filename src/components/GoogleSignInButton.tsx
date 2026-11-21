import React, { useCallback, useEffect, useRef, useState } from 'react';
import { fetchGoogleAuthConfig, signInWithGoogleApi } from '../lib/api-client.ts';
import { Loader2, LogIn } from 'lucide-react';

interface GoogleSignInButtonProps {
  onSuccess: (user: any) => void;
  onError: (error: string) => void;
  text?: 'signin_with' | 'signup_with' | 'continue_with';
}

declare global {
  interface Window {
    google?: any;
  }
}

const GIS_SCRIPT_ID = 'google-gis-sdk';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let gisPromise: Promise<void> | null = null;

const LABELS = {
  signin_with: 'Sign in with Google',
  signup_with: 'Sign up with Google',
  continue_with: 'Continue with Google'
} as const;

export const NOT_SET_UP_MESSAGE = 'Google sign-in is not set up yet';
export const UNREACHABLE_MESSAGE = 'Google sign-in could not be loaded. Please check your connection and try again.';

/** Loads Google's sign-in script one time, however many times it is asked for. */
function loadGis(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisPromise) return gisPromise;
  gisPromise = new Promise<void>((resolve, reject) => {
    let script = document.getElementById(GIS_SCRIPT_ID) as HTMLScriptElement | null;
    const timer = window.setTimeout(() => fail(), 12000);
    function finish() {
      window.clearTimeout(timer);
      if (window.google?.accounts?.id) resolve();
      else fail();
    }
    function fail() {
      window.clearTimeout(timer);
      script?.remove(); // so that a later visit can try again
      reject(new Error('The Google sign-in script could not be loaded'));
    }
    if (!script) {
      script = document.createElement('script');
      script.id = GIS_SCRIPT_ID;
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.addEventListener('load', finish, { once: true });
      script.addEventListener('error', fail, { once: true });
      document.head.appendChild(script);
    } else {
      script.addEventListener('load', finish, { once: true });
      script.addEventListener('error', fail, { once: true });
    }
  }).catch((err) => {
    gisPromise = null;
    throw err;
  });
  return gisPromise;
}

type Status = 'checking' | 'ready' | 'not-set-up' | 'unreachable';

/**
 * The "Continue with Google" button. It is always on the page:
 * - If GOOGLE_CLIENT_ID is set on the server, Google's own button is shown and logs the person in.
 * - If it is not set, a plain button is shown that says "Google sign-in is not set up yet".
 * - If Google cannot be reached, the plain button tries again when it is clicked.
 */
export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({ onSuccess, onError, text = 'continue_with' }) => {
  const [status, setStatus] = useState<Status>('checking');
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLDivElement>(null);
  const aliveRef = useRef(true);

  // The newest callbacks are kept in refs, so Google's one-time setup never calls an old copy.
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  });

  // Finds out whether Google sign-in is set up and, if so, gets Google's own button ready.
  const start = useCallback(async (askedByPerson = false) => {
    setStatus('checking');
    const unreachable = () => {
      if (!aliveRef.current) return;
      setStatus('unreachable');
      if (askedByPerson) onErrorRef.current(UNREACHABLE_MESSAGE);
    };
    try {
      const cfg = await fetchGoogleAuthConfig();
      if (!aliveRef.current) return;
      if (cfg.failed) return unreachable();
      if (!cfg.configured || !cfg.clientId) {
        setStatus('not-set-up');
        return;
      }
      await loadGis();
      if (!aliveRef.current) return;
      window.google.accounts.id.initialize({
        client_id: cfg.clientId,
        callback: async (response: any) => {
          if (!response?.credential) return;
          setBusy(true);
          let outcome: { ok: boolean; user?: any; error?: string };
          try {
            outcome = await signInWithGoogleApi(response.credential);
          } catch {
            outcome = { ok: false, error: 'Google sign-in failed. Please try again.' };
          }
          if (aliveRef.current) setBusy(false);
          if (outcome.ok && outcome.user) onSuccessRef.current(outcome.user);
          else onErrorRef.current(outcome.error || 'Google sign-in failed. Please try again.');
        }
      });
      setStatus('ready');
    } catch (err) {
      console.warn('Google sign-in is not available:', err);
      unreachable();
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    void start();
    return () => {
      aliveRef.current = false;
    };
  }, [start]);

  // Draw Google's own button once it is ready (and again if the wording changes).
  useEffect(() => {
    if (status !== 'ready' || !buttonRef.current || !window.google?.accounts?.id) return;
    // Google wants a width in pixels (200 to 400), not a percentage.
    const width = Math.round(Math.min(400, Math.max(200, boxRef.current?.clientWidth || 320)));
    buttonRef.current.innerHTML = '';
    try {
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        width,
        text
      });
    } catch (err) {
      console.warn('Could not draw the Google button:', err);
    }
  }, [status, text]);

  if (status !== 'ready') {
    const checking = status === 'checking';
    return (
      <div className="w-full" data-google-state={status}>
        <button
          type="button"
          data-google-fallback
          disabled={checking}
          aria-busy={checking}
          onClick={() => {
            if (status === 'unreachable') void start(true);
            else onErrorRef.current(NOT_SET_UP_MESSAGE);
          }}
          className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-md border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-70 disabled:cursor-wait"
        >
          {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
          <span>{LABELS[text]}</span>
        </button>
      </div>
    );
  }

  return (
    <div ref={boxRef} className="w-full" data-google-state="ready">
      <div className="relative">
        <div ref={buttonRef} className="w-full flex justify-center" style={{ minHeight: 44 }} />
        {busy && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center rounded-lg">
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
};
