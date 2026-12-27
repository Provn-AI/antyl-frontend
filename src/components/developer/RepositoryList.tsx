"use client";

import { useMemo, useState } from "react";
import { Star, Clock, Gauge, Check, BookMarked } from "lucide-react";

export interface Repository {
  id: string;
  github_repo_id: number;
  name: string;
  language: string | null;
  stars: number;
  last_synced_at: string;
  complexity_score?: number | null;
}

interface RepositoryListProps {
  repos?: Repository[];
  selectedIds?: string[];
  onToggleSelect?: (id: string) => void;
  pageSize?: number;
}

// Looks for the repository list. Colours and font come from the Antyl UI kit,
// with fallbacks. Chosen repos are outlined in ink, like every selected state in
// Antyl. Class names start with "rpl-" so they never clash with other pages.
const REPO_LIST_CSS = `
  .rpl, .rpl * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .rpl { color: var(--ink, #1A1A1A); }
  .rpl p { margin: 0; }

  .rpl-list { display: flex; flex-direction: column; gap: 10px; }

  .rpl-item {
    display: block; width: 100%; padding: 14px 16px 14px 14px; border: 0; border-radius: 18px; text-align: left; cursor: pointer;
    background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); color: inherit;
    -webkit-tap-highlight-color: transparent;
    transition: box-shadow .2s ease, background .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
    animation: rplUp .4s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
  }
  .rpl-item:nth-child(2) { animation-delay: .03s; }
  .rpl-item:nth-child(3) { animation-delay: .06s; }
  .rpl-item:nth-child(4) { animation-delay: .09s; }
  .rpl-item:nth-child(n+5) { animation-delay: .12s; }
  .rpl-item:active { transform: scale(.985); }
  .rpl-item:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }
  .rpl-item.selected { box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A), 0 10px 24px -16px rgba(17,17,26,.45); }

  .rpl-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .rpl-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .rpl-ico {
    display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 12px;
    background: var(--gray1, #F8F5F0); color: var(--gray4, #6B6560); transition: background .2s ease, color .2s ease;
  }
  .rpl-ico svg { width: 18px; height: 18px; }
  .rpl-item.selected .rpl-ico { background: #FFF1EC; color: var(--coral, #FF6B4D); }

  .rpl-text { min-width: 0; }
  .rpl-name { font-size: 16px; font-weight: 700; line-height: 1.3; letter-spacing: -.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rpl-lang { margin-top: 2px; font-size: 14px; font-weight: 500; color: var(--gray4, #6B6560); }

  .rpl-check {
    display: grid; place-items: center; flex-shrink: 0; width: 24px; height: 24px; border-radius: 50%;
    background: #fff; box-shadow: inset 0 0 0 2px var(--gray2, #E8E4DF); color: #fff;
    transition: background .2s ease, box-shadow .2s ease;
  }
  .rpl-check.on { background: var(--ink, #1A1A1A); box-shadow: none; }
  .rpl-check svg { width: 13px; height: 13px; animation: rplTick .25s cubic-bezier(.34, 1.56, .64, 1); }

  .rpl-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .rpl-chip {
    display: inline-flex; align-items: center; gap: 5px; min-height: 28px; padding: 4px 11px; border-radius: 999px;
    background: var(--gray1, #F8F5F0); font-size: 13px; font-weight: 600; line-height: 1.3; color: var(--gray4, #6B6560);
    font-variant-numeric: tabular-nums;
  }
  .rpl-chip svg { width: 13px; height: 13px; flex: none; }
  .rpl-chip.cx { background: #FFF1EC; color: #B8401C; }

  /* ── Pages ── */
  .rpl-pager { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 18px; }
  .rpl-nav {
    flex: none; height: 38px; padding: 0 14px; border: 0; border-radius: 999px; cursor: pointer;
    background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF);
    font-size: 14px; font-weight: 700; color: var(--ink, #1A1A1A); -webkit-tap-highlight-color: transparent;
    transition: background .18s ease, color .18s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
  }
  .rpl-nav:active:not(:disabled) { transform: scale(.96); }
  .rpl-nav:disabled { cursor: not-allowed; background: var(--gray1, #F8F5F0); color: var(--gray3, #B0A89E); box-shadow: none; }
  /* The page numbers scroll sideways if there are many, instead of pushing the page wider */
  .rpl-nums { flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
  .rpl-nums::-webkit-scrollbar { display: none; }
  .rpl-nums-in { display: flex; align-items: center; gap: 6px; width: max-content; margin: 0 auto; padding: 2px; }
  .rpl-num {
    flex: none; width: 34px; height: 34px; border: 0; border-radius: 50%; cursor: pointer; background: transparent;
    font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--gray4, #6B6560);
    -webkit-tap-highlight-color: transparent; transition: background .18s ease, color .18s ease;
  }
  .rpl-num.on { background: var(--ink, #1A1A1A); color: #fff; }
  .rpl-nav:focus-visible, .rpl-num:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 2px; }

  /* ── Empty ── */
  .rpl-empty {
    display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 36px 16px; border-radius: 18px;
    border: 1.5px dashed var(--gray2, #E8E4DF); text-align: center; font-size: 15px; font-weight: 600; color: var(--gray4, #6B6560);
  }
  .rpl-empty-ico { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 14px; background: var(--gray1, #F8F5F0); color: var(--gray3, #B0A89E); }
  .rpl-empty-ico svg { width: 20px; height: 20px; }

  @keyframes rplUp { from { opacity: 0; transform: translateY(6px); } }
  @keyframes rplTick { from { transform: scale(.4); opacity: 0; } }

  @media (hover: hover) {
    .rpl-item:not(.selected):hover { background: var(--cream, #FFF6EE); box-shadow: inset 0 0 0 1.5px #E2D9CF; }
    .rpl-nav:not(:disabled):hover { background: var(--gray1, #F8F5F0); }
    .rpl-num:not(.on):hover { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); }
  }
  @media (max-width: 380px) {
    .rpl-item { padding: 12px 14px 12px 12px; }
    .rpl-left, .rpl-top { gap: 10px; }
    .rpl-ico { width: 36px; height: 36px; border-radius: 11px; }
    .rpl-nav { padding: 0 12px; }
    .rpl-num { width: 32px; height: 32px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .rpl, .rpl * { animation: none !important; transition: none !important; }
  }
`;

export default function RepositoryList({
  repos = [],
  selectedIds = [],
  onToggleSelect,
  pageSize = 5,
}: RepositoryListProps) {
  const [page, setPage] = useState(1);

  const sortedRepos = useMemo(() => {
    return [...repos].sort(
      (a, b) =>
        new Date(b.last_synced_at).getTime() -
        new Date(a.last_synced_at).getTime()
    );
  }, [repos]);

  const totalPages = Math.max(1, Math.ceil(sortedRepos.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  const visibleRepos = sortedRepos.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  if (repos.length === 0) {
    return (
      <div className="rpl">
        <style>{REPO_LIST_CSS}</style>
        <div className="rpl-empty">
          <span className="rpl-empty-ico">
            <BookMarked strokeWidth={2.1} />
          </span>
          No repositories found
        </div>
      </div>
    );
  }

  return (
    <div className="rpl">
      <style>{REPO_LIST_CSS}</style>
      <div className="rpl-list">
        {visibleRepos.map((repo) => {
          const isSelected = selectedIds.includes(repo.id);

          return (
            <button
              key={repo.id}
              type="button"
              onClick={() => onToggleSelect?.(repo.id)}
              className={`rpl-item${isSelected ? " selected" : ""}`}
            >
              <div className="rpl-top">
                <div className="rpl-left">
                  <span className="rpl-ico">
                    <BookMarked strokeWidth={2.1} />
                  </span>
                  <div className="rpl-text">
                    <p className="rpl-name">
                      {repo.name}
                    </p>
                    <p className="rpl-lang">
                      {repo.language || "Unknown language"}
                    </p>
                  </div>
                </div>

                <div className={`rpl-check${isSelected ? " on" : ""}`}>
                  {isSelected && <Check strokeWidth={3} />}
                </div>
              </div>

              <div className="rpl-chips">
                <span className="rpl-chip">
                  <Star strokeWidth={2.2} />
                  {repo.stars}
                </span>

                <span className="rpl-chip">
                  <Clock strokeWidth={2.2} />
                  Updated{" "}
                  {new Date(repo.last_synced_at).toLocaleDateString()}
                </span>

                {repo.complexity_score !== null &&
                  repo.complexity_score !== undefined && (
                    <span className="rpl-chip cx">
                      <Gauge strokeWidth={2.2} />
                      Complexity {repo.complexity_score}
                    </span>
                  )}
              </div>
            </button>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="rpl-pager">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="rpl-nav"
          >
            Previous
          </button>

          <div className="rpl-nums">
            <div className="rpl-nums-in">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`rpl-num${p === currentPage ? " on" : ""}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="rpl-nav"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}