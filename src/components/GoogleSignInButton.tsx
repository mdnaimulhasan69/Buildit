import React, { useEffect, useRef, useState } from 'react';
import { fetchGoogleAuthConfig, signInWithGoogleApi } from '../lib/api-client.ts';
import { Loader2 } from 'lucide-react';

interface GoogleSignInButtonProps {
  onSuccess: (user: any) => void;
  onError: (error: string) => void;
  text?: 'signin_with' | 'signup_with' | 'continue_with';
  /**
   * Called with true when the real Google button is shown, and with false when Google sign-in is not
   * set up (or cannot load). The page uses it to hide its "or" line, so no empty gap is left.
   */
  onAvailability?: (available: boolean) => void;
}

declare global {
  interface Window {
    google?: any;
  }
}

const GIS_SCRIPT_ID = 'google-gis-sdk';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let gisPromise: Promise<void> | null = null;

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

/**
 * The "Continue with Google" button.
 * - If GOOGLE_CLIENT_ID is set on the server, Google's own button is shown.
 * - If it is not set (or Google cannot be reached), nothing is shown at all.
 */
export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  onSuccess,
  onError,
  text = 'continue_with',
  onAvailability
}) => {
  const [status, setStatus] = useState<'checking' | 'ready' | 'off'>('checking');
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLDivElement>(null);
  const aliveRef = useRef(true);

  // The newest callbacks are kept in refs, so Google's one-time setup never calls an old copy.
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const onAvailabilityRef = useRef(onAvailability);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
    onAvailabilityRef.current = onAvailability;
  });

  useEffect(() => {
    aliveRef.current = true;
    (async () => {
      try {
        const cfg = await fetchGoogleAuthConfig();
        if (!aliveRef.current) return;
        if (!cfg?.configured || !cfg.clientId) {
          setStatus('off');
          onAvailabilityRef.current?.(false);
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
        onAvailabilityRef.current?.(true);
      } catch (err) {
        console.warn('Google sign-in is not available:', err);
        if (!aliveRef.current) return;
        setStatus('off');
        onAvailabilityRef.current?.(false);
      }
    })();
    return () => {
      aliveRef.current = false;
    };
  }, []);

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

  if (status === 'off') return null;

  return (
    <div ref={boxRef} className="w-full">
      <div className="relative">
        <div
          ref={buttonRef}
          className="w-full flex justify-center"
          style={{ minHeight: status === 'ready' ? 44 : 0 }}
        />
        {busy && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center rounded-lg">
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
};
