"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Flame, Target, TrendingUp, Zap, CalendarClock } from "lucide-react";

import DeveloperNavbar from "../components/DeveloperNavbar";
import { getMyStreak, StreakSummary } from "@/services/streak.service";
import { getMyBadges, Badge } from "@/services/badge.service";
import { getAutoApplyStatus, AutoApplyStatus } from "@/services/developer.service";
import { getApplicationDashboard, ApplicationDashboard } from "@/services/dashboard.service";
import { getMyInterviews, DeveloperMatch } from "@/services/match.service";

type ViewMode = "weekly" | "monthly";

// Shared styles for this page (Antyl UI kit + page block)
const PAGE_CSS = `
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700;12..96,800&display=swap');

        /* ================= ANTYL UI KIT v2 (OpenRewards app style) — the same block in every page ================= */
        :root {
          --coral: #FF6B4D;
          --coral-d: #E5542F;
          --amber: #FFB347;
          --lemon: #FFD84D;
          --pink: #FF7A8A;
          --cream: #FFF6EE;
          --beige: #FDE9D2;
          --page: #FFF8ED;
          --ink: #1A1A1A;
          --white: #FFFFFF;
          --gray1: #F8F5F0;
          --gray2: #E8E4DF;
          --gray3: #B0A89E;
          --gray4: #6B6560;
          --grad: linear-gradient(135deg, #FF6B4D, #FFB347, #FFD84D);
          --grad-90: linear-gradient(90deg, #FF6B4D, #FFB347);
          --font: 'Bricolage Grotesque', system-ui, -apple-system, sans-serif;
          --disp: var(--font);
          --sh-0: 0 1px 2px rgba(17, 17, 26, .06), 0 0 0 1px rgba(17, 17, 26, .05);
          --sh-1: 0 1px 3px rgba(17, 17, 26, .06), 0 12px 26px -14px rgba(17, 17, 26, .3);
          --sh-2: 0 2px 6px rgba(17, 17, 26, .08), 0 28px 56px -22px rgba(17, 17, 26, .38);
          --ease: cubic-bezier(.22, 1, .36, 1);
          --r-card: 24px;
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; scroll-padding-top: 84px; }
        body { font-family: var(--font); font-size: 17px; line-height: 1.55; background: var(--page); color: var(--ink); -webkit-font-smoothing: antialiased; overflow-x: hidden; }
        img, svg { max-width: 100%; }
        button { font: inherit; color: inherit; }
        a:focus-visible, button:focus-visible { outline: 2px solid var(--coral); outline-offset: 3px; border-radius: 12px; }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          *, *::before, *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; }
        }

        .an-wrap { width: 100%; max-width: 1180px; margin: 0 auto; padding: 0 28px; }

        /* App body: a white sheet with rounded top corners, sliding over the hero */
        .an-body { position: relative; z-index: 2; background: #fff; border-radius: 36px 36px 0 0; margin-top: -36px; padding-top: 12px; }
        .an-sec { padding: 40px 0; }

        /* Section header (OpenRewards: title + grey subtitle) */
        .an-sh { margin-bottom: 20px; max-width: 720px; }
        .an-sh-tag { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--coral-d); margin-bottom: 6px; }
        .an-sh h2 { font-family: var(--font); font-size: 28px; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; }
        .an-sh h2 em { font-style: normal; color: var(--coral); }
        .an-sh p { font-size: 16.5px; color: var(--gray4); margin-top: 6px; line-height: 1.5; }

        .an-card { background: #fff; border-radius: var(--r-card); box-shadow: var(--sh-1); }

        .an-btn { display: inline-flex; align-items: center; justify-content: center; gap: 9px; height: 52px; padding: 0 26px; border-radius: 999px; border: 0; cursor: pointer;
          font-family: var(--font); font-size: 16px; font-weight: 700; letter-spacing: -.01em; line-height: 1; text-decoration: none; white-space: nowrap;
          transition: transform .18s var(--ease), box-shadow .2s, background .2s; }
        .an-btn:active { transform: scale(.97); }
        .an-btn-primary { background: var(--coral); color: #fff; box-shadow: 0 10px 22px -10px rgba(229,84,47,.8); }
        .an-btn-primary:hover { background: var(--coral-d); }
        .an-btn-outline { background: #fff; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--gray2); }
        .an-btn-outline:hover { box-shadow: inset 0 0 0 1.5px var(--ink); }
        .an-btn-white { background: #fff; color: var(--ink); box-shadow: 0 8px 20px -10px rgba(0,0,0,.35); }
        .an-btn-sm { height: 42px; padding: 0 18px; font-size: 14.5px; }

        .an-chip { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2); font-size: 15px; font-weight: 600; white-space: nowrap; flex-shrink: 0; }
        .an-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
        .an-pill { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 8px; font-size: 13px; font-weight: 700; white-space: nowrap; flex-shrink: 0; }
        .an-tier { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 8px; background: var(--grad-90); color: var(--ink); font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }

        /* Horizontal rail (swipe on phones) */
        .an-rail { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; margin: 0 -28px; padding: 4px 28px 18px; }
        .an-rail::-webkit-scrollbar { display: none; }
        .an-rail > * { scroll-snap-align: start; flex-shrink: 0; }

        .an-reveal { opacity: 0; transform: translateY(18px); transition: opacity .55s var(--ease), transform .55s var(--ease); }
        .an-reveal.is-in { opacity: 1; transform: none; }

        /* App bar */
        .an-bar { position: fixed; top: 0; left: 0; right: 0; z-index: 100; height: 68px; display: flex; align-items: center; transition: background .25s, box-shadow .25s; }
        .an-bar.is-scrolled { background: rgba(255, 255, 255, .9); backdrop-filter: saturate(1.6) blur(18px); -webkit-backdrop-filter: saturate(1.6) blur(18px); box-shadow: 0 1px 0 rgba(17,17,26,.07); }
        .an-bar-in { display: flex; align-items: center; gap: 12px; }
        .an-logo { display: flex; align-items: center; flex-shrink: 0; }
        .an-bar-links { display: flex; align-items: center; gap: 4px; margin-left: 20px; }
        .an-bar-link { height: 38px; display: inline-flex; align-items: center; padding: 0 14px; border-radius: 999px; font-size: 15px; font-weight: 600; color: var(--ink); text-decoration: none; opacity: .78; transition: background .2s, opacity .2s; }
        .an-bar-link:hover { opacity: 1; background: rgba(17,17,26,.06); }
        .an-bar-act { display: flex; align-items: center; gap: 8px; margin-left: auto; }
        .an-bar-login { height: 42px; display: inline-flex; align-items: center; padding: 0 16px; border-radius: 999px; font-size: 15px; font-weight: 700; color: var(--ink); text-decoration: none; }
        .an-bar-login:hover { background: rgba(17,17,26,.06); }
        .an-burger { display: none; width: 42px; height: 42px; border-radius: 50%; border: 0; background: #fff; box-shadow: var(--sh-0); align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
        .an-burger span, .an-burger span::before, .an-burger span::after { display: block; width: 17px; height: 2px; border-radius: 2px; background: var(--ink); transition: transform .25s var(--ease), background .2s; }
        .an-burger span { position: relative; }
        .an-burger span::before, .an-burger span::after { content: ''; position: absolute; left: 0; }
        .an-burger span::before { top: -6px; }
        .an-burger span::after { top: 6px; }
        .an-burger.open span { background: transparent; }
        .an-burger.open span::before { transform: translateY(6px) rotate(45deg); }
        .an-burger.open span::after { transform: translateY(-6px) rotate(-45deg); }
        .an-menu { position: fixed; top: 76px; left: 12px; right: 12px; z-index: 99; background: #fff; border-radius: 24px; box-shadow: var(--sh-2); padding: 8px;
          transform: translateY(-8px) scale(.98); transform-origin: top center; opacity: 0; pointer-events: none; transition: transform .25s var(--ease), opacity .2s; }
        .an-menu.open { transform: none; opacity: 1; pointer-events: auto; }
        .an-menu-link { display: flex; align-items: center; justify-content: space-between; min-height: 54px; padding: 0 14px; border-radius: 14px; font-size: 17px; font-weight: 600; color: var(--ink); text-decoration: none; }
        .an-menu-link + .an-menu-link { box-shadow: 0 -1px 0 var(--gray1); }
        .an-menu-link svg { color: var(--gray3); }
        .an-menu-act { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 8px 2px 2px; }
        .an-menu-act .an-btn { width: 100%; }

        /* Footer */
        .an-foot { padding: 24px 0 40px; }
        .an-foot-grid { display: grid; grid-template-columns: 1.6fr repeat(4, minmax(0, 1fr)); gap: 32px; padding-top: 36px; border-top: 1px solid var(--gray2); }
        .an-foot-desc { font-size: 15.5px; color: var(--gray4); line-height: 1.6; max-width: 320px; margin-top: 14px; }
        .an-foot-title { font-size: 13px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--gray4); margin-bottom: 14px; }
        .an-foot-links { display: flex; flex-direction: column; gap: 10px; }
        .an-foot-link { font-size: 15.5px; font-weight: 500; color: var(--ink); text-decoration: none; width: fit-content; }
        a.an-foot-link:hover { color: var(--coral-d); }
        .an-foot-bottom { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 36px; padding-top: 22px; border-top: 1px solid var(--gray2); font-size: 14px; color: var(--gray4); }
        .an-foot-bottom nav { display: flex; gap: 20px; }
        .an-foot-bottom a { color: var(--gray4); text-decoration: none; }
        .an-foot-bottom a:hover { color: var(--ink); }

        @media (max-width: 900px) {
          .an-bar-links { display: none; }
          .an-burger { display: inline-flex; }
          .an-foot-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .an-foot-grid > :first-child { grid-column: 1 / -1; }
        }
        @media (max-width: 640px) {
          body { font-size: 16px; }
          .an-wrap { padding: 0 18px; }
          .an-rail { margin: 0 -18px; padding: 4px 18px 16px; gap: 12px; }
          .an-body { border-radius: 28px 28px 0 0; margin-top: -28px; padding-top: 6px; }
          .an-sec { padding: 28px 0; }
          .an-sh { margin-bottom: 16px; }
          .an-sh-tag { font-size: 12px; }
          .an-sh h2 { font-size: 22px; }
          .an-sh p { font-size: 15.5px; }
          .an-bar { height: 62px; }
          .an-menu { top: 68px; }
          .an-bar-login { display: none; }
          .an-btn { height: 50px; }
          .an-foot { padding: 16px 0 32px; }
          .an-foot-bottom { flex-direction: column; align-items: flex-start; }
        }
        /* ================= END ANTYL UI KIT ================= */

        /* ================= THIS PAGE: progress dashboard ================= */
        .ds { min-height: 100vh; width: 100%; display: flex; flex-direction: column; background: var(--gray1); }
        @media (min-width: 768px) { .ds { flex-direction: row; } }
        .ds-main { flex: 1; min-width: 0; padding: 40px 18px 72px; }
        .ds-col { width: 100%; max-width: 760px; margin: 0 auto; }
        .ds-center { flex: 1; min-height: 100vh; display: grid; place-items: center; padding: 24px; }
        .ds-spin { width: 32px; height: 32px; border-radius: 50%; border: 3px solid var(--gray2); border-top-color: var(--ink); animation: dsSpin .7s linear infinite; }
        @keyframes dsSpin { to { transform: rotate(360deg); } }
        .ds-err { padding: 28px 24px; text-align: center; font-size: 16px; font-weight: 600; color: var(--gray4); }
        .ds-head h1 { font-size: 30px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; margin-bottom: 22px; }

        .ds-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
        .ds-stat { display: flex; flex-direction: column; gap: 14px; padding: 18px; }
        .ds-stat-ico { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: #FFF0E4; color: var(--coral-d); }
        .ds-stat b { display: block; font-size: 28px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1; font-variant-numeric: tabular-nums; }
        .ds-stat span { display: block; font-size: 14.5px; font-weight: 600; color: var(--ink); margin-top: 4px; }
        .ds-stat small { display: block; font-size: 13px; color: var(--gray4); margin-top: 2px; }

        .ds-card { padding: 22px; margin-bottom: 14px; }
        .ds-card-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
        .ds-card-head h2 { display: flex; align-items: center; gap: 8px; font-size: 19px; font-weight: 700; letter-spacing: -.01em; }
        .ds-card-head h2 svg { color: var(--coral-d); }
        .ds-label { font-size: 13px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--gray4); }

        .ds-iv { display: flex; flex-direction: column; gap: 8px; }
        .ds-iv-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 13px 14px; border-radius: 16px; background: var(--gray1); }
        .ds-iv-row p:first-child { font-size: 16px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ds-iv-row p:last-child { font-size: 14px; color: var(--gray4); margin-top: 1px; }
        .ds-join { height: 38px; padding: 0 18px; font-size: 14px; flex-shrink: 0; }

        .ds-seg { display: flex; gap: 2px; padding: 3px; border-radius: 999px; background: var(--gray1); flex-shrink: 0; }
        .ds-seg button { height: 32px; padding: 0 14px; border: 0; border-radius: 999px; background: none; font-family: var(--font); font-size: 13.5px; font-weight: 700; color: var(--gray4); cursor: pointer; }
        .ds-seg button.on { background: var(--ink); color: #fff; }
        .ds-chart { margin: 0 -6px; }
        .ds-chart .recharts-legend-item-text { color: var(--gray4) !important; font-weight: 600; }

        .ds-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .ds-pair .ds-card { margin-bottom: 0; }
        .ds-big { display: flex; align-items: baseline; gap: 8px; margin-top: 10px; }
        .ds-big b { font-size: 40px; font-weight: 800; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; }
        .ds-big span { font-size: 15px; color: var(--gray4); font-weight: 600; }
        .ds-note { font-size: 14.5px; color: var(--gray4); margin-top: 10px; }
        .ds-link { display: inline-block; margin-top: 10px; font-size: 15px; font-weight: 700; color: var(--coral-d); text-decoration: none; }
        .ds-link:hover { text-decoration: underline; }

        @media (min-width: 768px) { .ds-main { padding: 48px 28px 80px; } }
        @media (max-width: 640px) {
          .ds-main { padding: 24px 16px 64px; }
          .ds-head h1 { font-size: 26px; margin-bottom: 18px; }
          .ds-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
          .ds-stat { padding: 14px; gap: 12px; border-radius: 20px; }
          .ds-stat-ico { width: 40px; height: 40px; border-radius: 12px; }
          .ds-stat b { font-size: 24px; }
          .ds-stat span { font-size: 14px; }
          .ds-card { padding: 18px 16px; border-radius: 20px; }
          .ds-card-head h2 { font-size: 18px; }
          .ds-pair { grid-template-columns: 1fr; gap: 12px; }
          .ds-big b { font-size: 34px; }
        }
        @media (max-width: 380px) {
          .ds-card-head { flex-wrap: wrap; }
        }
`;

function StatCard({
  icon,
  label,
  value,
  sublabel,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sublabel?: string;
}) {
  return (
    <div className="an-card ds-stat">
      <div className="ds-stat-ico">{icon}</div>
      <div>
        <b>{value}</b>
        <span>{label}</span>
        {sublabel && <small>{sublabel}</small>}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<ApplicationDashboard | null>(null);
  const [streak, setStreak] = useState<StreakSummary | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [autoApply, setAutoApply] = useState<AutoApplyStatus | null>(null);
  const [interviews, setInterviews] = useState<DeveloperMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewMode>("weekly");

  useEffect(() => {
    async function load() {
      try {
        const [dashboardData, streakData, badgeData, autoApplyData, interviewsData] =
          await Promise.all([
            getApplicationDashboard(),
            getMyStreak(),
            getMyBadges(),
            getAutoApplyStatus(),
            getMyInterviews(),
          ]);
        setDashboard(dashboardData);
        setStreak(streakData);
        setBadges(badgeData.badges);
        setAutoApply(autoApplyData);
        setInterviews(
          interviewsData.filter(
            (m) =>
              m.interview_scheduled_at &&
              new Date(m.interview_scheduled_at) >= new Date()
          )
        );
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="ds">
        <style>{PAGE_CSS}</style>
        <DeveloperNavbar />
        <div className="ds-center">
          <div className="ds-spin" aria-label="Loading" />
        </div>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="ds">
        <style>{PAGE_CSS}</style>
        <DeveloperNavbar />
        <div className="ds-center">
          <p className="an-card ds-err">Could not load your dashboard.</p>
        </div>
      </div>
    );
  }

  const chartData = view === "weekly" ? dashboard.weekly_trend : dashboard.monthly_trend;

  return (
    // Column on mobile so the navbar's mobile <header> (an in-flow
    // sibling returned alongside the fixed sidebar) stacks ABOVE this
    // content instead of sitting beside it in a row. On desktop it switches
    // to a row: the spacer rendered inside DeveloperNavbar reserves the
    // sidebar's horizontal space, so this container just needs to be a
    // flex row and let it do its job.
    <div className="ds">
      <style>{PAGE_CSS}</style>
      <DeveloperNavbar />

      <main className="ds-main">
        <div className="ds-col">
          <div className="ds-head">
            <h1>Your progress</h1>
          </div>

          {/* ── Stat cards ── */}
          <div className="ds-stats">
            <StatCard
              icon={<Target size={21} strokeWidth={2.2} />}
              label="This week"
              value={dashboard.total_applications_this_week}
              sublabel="applications sent"
            />
            <StatCard
              icon={<TrendingUp size={21} strokeWidth={2.2} />}
              label="This month"
              value={dashboard.total_applications_this_month}
              sublabel="applications sent"
            />
            <StatCard
              icon={<Zap size={21} strokeWidth={2.2} />}
              label="Auto-apply today"
              value={autoApply ? `${autoApply.used}/${autoApply.limit}` : "—"}
              sublabel={autoApply?.is_enabled ? "Active" : "Off"}
            />
            <StatCard
              icon={<Flame size={21} strokeWidth={2.2} />}
              label="Streak"
              value={streak?.current_streak_days ?? 0}
              sublabel={`Best: ${streak?.longest_streak_days ?? 0} days`}
            />
          </div>

          {/* ── Upcoming interviews ── */}
          {interviews.length > 0 && (
            <div className="an-card ds-card">
              <div className="ds-card-head">
                <h2><CalendarClock size={20} strokeWidth={2.2} />Upcoming Interviews</h2>
              </div>
              <div className="ds-iv">
                {interviews.map((m) => (
                  <div key={m.match_id} className="ds-iv-row">
                    <div style={{ minWidth: 0 }}>
                      <p>{m.job_title}</p>
                      <p>
                        {new Date(m.interview_scheduled_at!).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    {m.meeting_link && (
                      <a
                        href={m.meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="an-btn an-btn-primary ds-join"
                      >
                        Join
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Trend chart ── */}
          <div className="an-card ds-card">
            <div className="ds-card-head">
              <p className="ds-label">Applications over time</p>
              <div className="ds-seg">
                <button type="button" onClick={() => setView("weekly")} className={view === "weekly" ? "on" : ""}>
                  Weekly
                </button>
                <button type="button" onClick={() => setView("monthly")} className={view === "monthly" ? "on" : ""}>
                  Monthly
                </button>
              </div>
            </div>

            <div className="ds-chart">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData}>
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 13, fill: "#6B6560", fontFamily: "Bricolage Grotesque, sans-serif" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 13, fill: "#6B6560", fontFamily: "Bricolage Grotesque, sans-serif" }}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(26,26,26,.04)" }}
                    contentStyle={{
                      borderRadius: 14,
                      border: "0",
                      boxShadow: "0 2px 6px rgba(17,17,26,.08), 0 18px 36px -18px rgba(17,17,26,.35)",
                      fontSize: 14,
                      fontFamily: "Bricolage Grotesque, sans-serif",
                    }}
                    labelStyle={{ color: "#1A1A1A", fontWeight: 700 }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 14, fontFamily: "Bricolage Grotesque, sans-serif" }}
                    iconType="circle"
                    formatter={(value) => (value === "auto" ? "Auto-applied" : "Manual")}
                  />
                  <Bar dataKey="manual" stackId="a" fill="#FFB347" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="auto" stackId="a" fill="#FF6B4D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ── Match quality + badges ── */}
          <div className="ds-pair">
            <div className="an-card ds-card">
              <p className="ds-label">Average match score</p>
              <div className="ds-big">
                <b>{dashboard.avg_match_score}</b>
                <span>/ 100</span>
              </div>
              <p className="ds-note">Across all applications in the last 30 days</p>
            </div>

            <div className="an-card ds-card">
              <p className="ds-label">Badges earned</p>
              <div className="ds-big">
                <b>{badges.length}</b>
                <span>total</span>
              </div>
              <a href="/profile" className="ds-link">View on profile →</a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}