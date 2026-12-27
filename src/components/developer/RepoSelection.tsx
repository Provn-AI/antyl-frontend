"use client";

import { useState } from "react";
import type { Repository } from "./RepositoryList";
import { BookMarked } from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000";

interface RepoSelectionProps {
  repos: Repository[];
  onSuccess?: () => void;
}

const MAX_SELECTION = 5;

export default function RepoSelection({
  repos,
  onSuccess,
}: RepoSelectionProps) {
  const [selectedRepos, setSelectedRepos] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  const toggleRepo = (repoId: number) => {
    const isSelected =
  selectedRepos.includes(repoId);

    if (isSelected) {
      setSelectedRepos((prev) =>
        prev.filter((id) => id !== repoId)
      );
      return;
    }

    if (
      selectedRepos.length >= MAX_SELECTION
    ) {
      return;
    }

    setSelectedRepos((prev) => [
      ...prev,
      repoId,
    ]);
  };

  const saveSelection = async () => {
    try {
      setLoading(true);

      const token =
        localStorage.getItem("access_token");

      const res = await fetch(
        `${API_URL}/developer/github/select`,
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            repo_ids: selectedRepos,
            })
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.detail ||
            "Failed to save selection"
        );
      }

      alert(
        "Repositories selected successfully."
      );

      onSuccess?.();
    } catch (error) {
      console.error(error);
      alert(
        "Failed to save repository selection."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Looks for the repo picker. Colours and font come from the Antyl UI kit,
          with fallbacks. Class names start with "rps-" so they never clash. */}
      <style>{`
        .rps-wrapper, .rps-wrapper * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        .rps-wrapper {
          margin-top: 24px;
          color: var(--ink, #1A1A1A);
        }

        .rps-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 14px;
        }

        .rps-title {
          min-width: 0;
          font-size: 17px;
          font-weight: 700;
          line-height: 1.3;
          letter-spacing: -.015em;
          color: var(--ink, #1A1A1A);
        }

        .rps-counter {
          flex: none;
          display: inline-flex;
          align-items: center;
          height: 30px;
          padding: 0 12px;
          border-radius: 999px;
          background: var(--gray1, #F8F5F0);
          box-shadow: inset 0 0 0 1px var(--gray2, #E8E4DF);
          font-size: 13.5px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          color: var(--ink, #1A1A1A);
          white-space: nowrap;
          transition: background .2s ease, color .2s ease, box-shadow .2s ease;
        }
        /* At the limit of 5 the counter turns coral */
        .rps-counter.full { background: #FFF1EC; box-shadow: inset 0 0 0 1px #F8D3C4; color: #B8401C; }

        .rps-option {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 10px;
          padding: 12px 16px 12px 12px;
          border-radius: 18px;
          background: #fff;
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
          cursor: pointer;
          user-select: none;
          -webkit-user-select: none;
          -webkit-tap-highlight-color: transparent;
          transition: box-shadow .2s ease, background .2s ease, opacity .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
          animation: rpsUp .4s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
        }
        .rps-option:nth-of-type(2) { animation-delay: .03s; }
        .rps-option:nth-of-type(3) { animation-delay: .06s; }
        .rps-option:nth-of-type(4) { animation-delay: .09s; }
        .rps-option:nth-of-type(n+5) { animation-delay: .12s; }
        .rps-option:active:not(.disabled) { transform: scale(.985); }

        /* Chosen repos are outlined in ink, like every selected state in Antyl */
        .rps-option.selected {
          box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A), 0 10px 24px -16px rgba(17,17,26,.45);
        }

        .rps-option.disabled {
          opacity: .5;
          background: var(--gray1, #F8F5F0);
          cursor: not-allowed;
        }

        .rps-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .rps-ico {
          display: grid;
          place-items: center;
          flex: none;
          width: 40px;
          height: 40px;
          border-radius: 12px;
          background: var(--gray1, #F8F5F0);
          color: var(--gray4, #6B6560);
          transition: background .2s ease, color .2s ease;
        }
        .rps-ico svg { width: 18px; height: 18px; }
        .rps-option.selected .rps-ico { background: #FFF1EC; color: var(--coral, #FF6B4D); }

        .rps-name {
          font-size: 16px;
          font-weight: 700;
          line-height: 1.3;
          letter-spacing: -.01em;
          color: var(--ink, #1A1A1A);
          overflow-wrap: anywhere;
        }

        .rps-meta {
          margin-top: 2px;
          font-size: 14px;
          font-weight: 500;
          color: var(--gray4, #6B6560);
          font-variant-numeric: tabular-nums;
        }

        .rps-checkbox {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 24px;
          height: 24px;
          border-radius: 8px;
          background: #fff;
          box-shadow: inset 0 0 0 2px var(--gray2, #E8E4DF);
          transition: background .2s ease, box-shadow .2s ease;
        }

        .rps-checkbox.selected {
          background: var(--ink, #1A1A1A);
          box-shadow: none;
        }
        .rps-checkbox svg { width: 12px; height: 12px; animation: rpsTick .25s cubic-bezier(.34, 1.56, .64, 1); }

        .rps-save {
          width: 100%;
          height: 54px;
          margin-top: 18px;
          padding: 0 20px;
          border: none;
          border-radius: 999px;
          font-size: 16px;
          font-weight: 700;
          letter-spacing: -.01em;
          cursor: pointer;
          color: #fff;
          background: var(--coral, #FF6B4D);
          box-shadow: 0 10px 22px -10px rgba(229,84,47,.8);
          -webkit-tap-highlight-color: transparent;
          transition: background .2s ease, color .2s ease, box-shadow .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .rps-save:active:not(:disabled) { transform: scale(.98); }
        .rps-save:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

        .rps-save:disabled {
          cursor: not-allowed;
          color: var(--gray4, #6B6560);
          background: var(--gray1, #F8F5F0);
          box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
        }

        @keyframes rpsUp { from { opacity: 0; transform: translateY(6px); } }
        @keyframes rpsTick { from { transform: scale(.4); opacity: 0; } }

        @media (hover: hover) {
          .rps-option:not(.selected):not(.disabled):hover { background: var(--cream, #FFF6EE); box-shadow: inset 0 0 0 1.5px #E2D9CF; }
          .rps-save:not(:disabled):hover { background: var(--coral-d, #E5542F); }
        }
        @media (max-width: 380px) {
          .rps-title { font-size: 16px; }
          .rps-option { padding: 12px 14px 12px 10px; gap: 10px; }
          .rps-left { gap: 10px; }
          .rps-ico { width: 36px; height: 36px; border-radius: 11px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rps-wrapper, .rps-wrapper * { animation: none !important; transition: none !important; }
        }
      `}</style>

      <div className="rps-wrapper">
        <div className="rps-header">
          <div className="rps-title">
            Select repositories for verification
          </div>

          <div className={`rps-counter${selectedRepos.length >= MAX_SELECTION ? " full" : ""}`}>
            {selectedRepos.length}/5 selected
          </div>
        </div>

        {repos.map((repo) => {
          const isSelected =
          selectedRepos.includes(
            repo.github_repo_id
          );

          const limitReached =
            selectedRepos.length >=
            MAX_SELECTION;

          const disabled =
            !isSelected && limitReached;

          return (
            <div
              key={repo.id}
              className={`rps-option ${
                isSelected ? "selected" : ""
              } ${
                disabled ? "disabled" : ""
              }`}
              onClick={() => {
                if (!disabled) {
                  toggleRepo(repo.github_repo_id);
                }
              }}
            >
              <div className="rps-left">
                <span className="rps-ico">
                  <BookMarked strokeWidth={2.1} />
                </span>
                <div>
                  <div className="rps-name">
                    {repo.name}
                  </div>

                  <div className="rps-meta">
                    {repo.language ??
                      "Unknown"} • ⭐{" "}
                    {repo.stars}
                  </div>
                </div>
              </div>

              <div
                className={`rps-checkbox ${
                  isSelected
                    ? "selected"
                    : ""
                }`}
              >
                {isSelected && (
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 10 10"
                    fill="none"
                  >
                    <polyline
                      points="1.5,5 4,7.5 8.5,2.5"
                      stroke="white"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
            </div>
          );
        })}

        <button
          className="rps-save"
          onClick={saveSelection}
          disabled={
            loading ||
            selectedRepos.length === 0
          }
        >
          {loading
            ? "Saving..."
            : "Confirm Selection"}
        </button>
      </div>
    </>
  );
}