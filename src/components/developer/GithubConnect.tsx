"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

interface GithubConnectProps {
  connected?: boolean;
  username?: string | null;
  onConnected?: (username: string) => void;
  onDisconnected?: () => void;
  onSkip?: () => void;
  skipping?: boolean;
}

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000";

export default function GithubConnect({
  connected = false,
  username = null,
  onConnected,
  onDisconnected,
  onSkip,
  skipping = false,
}: GithubConnectProps) {
  const [isConnected, setIsConnected] =
    useState(connected);

  const [githubUser, setGithubUser] =
    useState(username);

  const [loading, setLoading] =
    useState(false);

  const connectGithub = async () => {
  const clientId =
    process.env
      .NEXT_PUBLIC_GITHUB_CLIENT_ID;

  const redirectUri =
    window.location.origin +
    "/onboarding/github/callback";

  const githubUrl =
    `https://github.com/login/oauth/authorize` +
    `?client_id=${clientId}` +
    `&scope=repo` +
    `&redirect_uri=${encodeURIComponent(
      redirectUri
    )}`;

  window.location.href = githubUrl;
};

  const disconnectGithub = async () => {
    try {
      setLoading(true);

      const token =
        localStorage.getItem("access_token");

      const res = await fetch(
        `${API_URL}/developer/github/disconnect`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!res.ok) {
        throw new Error();
      }

      setIsConnected(false);
      setGithubUser(null);

      onDisconnected?.();
    } catch {
      alert("Failed to disconnect GitHub");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Looks for the GitHub card. Colours and font come from the Antyl UI kit,
          with fallbacks. Class names start with "ghc-" so they can never clash
          with styles on other pages. */}
      <style>{`
        .ghc-card, .ghc-card * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        .ghc-card {
          width: 100%;
          padding: 22px;
          border-radius: 22px;
          background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          color: var(--ink, #1A1A1A);
          animation: ghcUp .4s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
        }

        .ghc-header {
          display: flex;
          gap: 14px;
          align-items: center;
        }

        .ghc-icon {
          display: grid;
          place-items: center;
          flex: none;
          width: 52px;
          height: 52px;
          border-radius: 16px;
          background: var(--gray1, #F8F5F0);
          box-shadow: inset 0 0 0 1px #EFEAE4;
          color: var(--ink, #1A1A1A);
        }

        .ghc-title {
          font-size: 17px;
          font-weight: 700;
          line-height: 1.25;
          letter-spacing: -.015em;
          color: var(--ink, #1A1A1A);
        }

        .ghc-subtitle {
          margin-top: 3px;
          font-size: 14.5px;
          line-height: 1.4;
          color: var(--gray4, #6B6560);
        }

        /* Connected: a green row with the GitHub username */
        .ghc-status {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-top: 18px;
          padding: 13px 16px;
          border-radius: 16px;
          background: #E7F8F0;
          box-shadow: inset 0 0 0 1px #C9EEDD;
          animation: ghcPop .38s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
        }
        .ghc-status svg { width: 20px; height: 20px; flex: none; color: #047857; }

        .ghc-status-user {
          min-width: 0;
          overflow-wrap: anywhere;
          color: var(--ink, #1A1A1A);
          font-weight: 700;
          font-size: 16px;
        }

        .ghc-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          height: 54px;
          margin-top: 18px;
          padding: 0 20px;
          border: none;
          border-radius: 999px;
          cursor: pointer;
          font-size: 16px;
          font-weight: 700;
          letter-spacing: -.01em;
          color: #fff;
          background: var(--coral, #FF6B4D);
          box-shadow: 0 10px 22px -10px rgba(229,84,47,.8);
          -webkit-tap-highlight-color: transparent;
          transition: background .2s ease, box-shadow .2s ease, color .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .ghc-btn:active:not(:disabled) { transform: scale(.98); }
        .ghc-btn:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

        /* Disconnect is a quiet outlined button, not a loud red one */
        .ghc-disconnect {
          color: var(--ink, #1A1A1A);
          background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
        }

        .ghc-btn:disabled {
          cursor: not-allowed;
          color: var(--gray4, #6B6560);
          background: var(--gray1, #F8F5F0);
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
        }

        .ghc-spin {
          width: 17px;
          height: 17px;
          flex: none;
          border-radius: 50%;
          border: 2px solid rgba(107,101,96,.3);
          border-top-color: var(--gray4, #6B6560);
          animation: ghcSpin .7s linear infinite;
        }

        .ghc-divider {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-top: 20px;
        }

        .ghc-divider::before,
        .ghc-divider::after {
          content: '';
          flex: 1;
          height: 1px;
          background: var(--gray2, #E8E4DF);
        }

        .ghc-divider span {
          font-size: 12.5px;
          font-weight: 700;
          color: var(--gray4, #6B6560);
          letter-spacing: .1em;
          white-space: nowrap;
        }

        .ghc-skip {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          min-height: 50px;
          margin-top: 12px;
          padding: 12px 18px;
          border: none;
          border-radius: 999px;
          background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          cursor: pointer;
          font-size: 15px;
          font-weight: 600;
          line-height: 1.3;
          text-align: center;
          color: var(--gray4, #6B6560);
          -webkit-tap-highlight-color: transparent;
          transition: background .18s ease, box-shadow .18s ease, color .18s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .ghc-skip:active:not(:disabled) { transform: scale(.98); }
        .ghc-skip:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

        .ghc-skip:disabled {
          cursor: not-allowed;
          background: var(--gray1, #F8F5F0);
          color: var(--gray3, #B0A89E);
        }

        .ghc-skip svg {
          flex-shrink: 0;
        }

        @keyframes ghcUp { from { opacity: 0; transform: translateY(8px); } }
        @keyframes ghcPop { from { opacity: 0; transform: scale(.96); } }
        @keyframes ghcSpin { to { transform: rotate(360deg); } }

        @media (hover: hover) {
          .ghc-btn:not(.ghc-disconnect):not(:disabled):hover { background: var(--coral-d, #E5542F); }
          .ghc-disconnect:not(:disabled):hover { background: var(--gray1, #F8F5F0); }
          .ghc-skip:hover:not(:disabled) {
            background: #FFF6EE;
            box-shadow: inset 0 0 0 1.5px #F2C4B2;
            color: #B8401C;
          }
        }
        @media (max-width: 400px) {
          .ghc-card { padding: 18px; }
          .ghc-icon { width: 46px; height: 46px; border-radius: 14px; }
          .ghc-skip { font-size: 14.5px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ghc-card, .ghc-card * { animation: none !important; transition: none !important; }
          .ghc-spin { animation: ghcSpin 1.4s linear infinite !important; }
        }
      `}</style>

      <div className="ghc-card">
        <div className="ghc-header">
          <div className="ghc-icon">
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 .5C5.65.5.5 5.66.5 12.02c0 5.09 3.29 9.41 7.86 10.94.57.1.78-.25.78-.55v-2.14c-3.2.7-3.88-1.54-3.88-1.54-.52-1.34-1.28-1.69-1.28-1.69-1.04-.72.08-.71.08-.71 1.15.08 1.75 1.18 1.75 1.18 1.02 1.75 2.67 1.24 3.32.95.1-.74.4-1.24.72-1.53-2.56-.29-5.25-1.29-5.25-5.72 0-1.26.45-2.28 1.18-3.08-.12-.29-.51-1.45.11-3.03 0 0 .96-.31 3.14 1.18a10.9 10.9 0 0 1 5.72 0c2.18-1.49 3.14-1.18 3.14-1.18.62 1.58.23 2.74.11 3.03.73.8 1.18 1.82 1.18 3.08 0 4.44-2.7 5.420-5.27 5.71.41.36.77 1.08.77 2.18v3.23c0 .3.21.66.79.55A11.53 11.53 0 0 0 23.5 12C23.5 5.66 18.35.5 12 .5z"/>
            </svg>
          </div>

          <div>
            <div className="ghc-title">
              GitHub Verification
            </div>

            <div className="ghc-subtitle">
              Connect your GitHub account
            </div>
          </div>
        </div>

        {isConnected && (
          <div className="ghc-status">
            <CheckCircle2 strokeWidth={2.3} />
            <div className="ghc-status-user">
              @{githubUser}
            </div>
          </div>
        )}

        {!isConnected ? (
          <>
            <button
              className="ghc-btn"
              onClick={connectGithub}
              disabled={loading}
            >
              {loading
                ? "Connecting..."
                : "Connect GitHub"}
            </button>

            {onSkip && (
              <>
                <div className="ghc-divider">
                  <span>OR</span>
                </div>

                <button
                  type="button"
                  className="ghc-skip"
                  onClick={onSkip}
                  disabled={skipping}
                >
                  {skipping ? (
                    "Skipping..."
                  ) : (
                    <>
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="13 17 18 12 13 7" />
                        <polyline points="6 17 11 12 6 7" />
                      </svg>
                      I don&apos;t have relevant public repos
                    </>
                  )}
                </button>
              </>
            )}
          </>
        ) : (
          <button
            className="ghc-btn ghc-disconnect"
            onClick={disconnectGithub}
            disabled={loading}
          >
            {loading && <span className="ghc-spin" />}
            Disconnect GitHub
          </button>
        )}
      </div>
    </>
  );
}