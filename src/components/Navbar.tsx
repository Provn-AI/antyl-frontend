"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { getNotifications, markAllNotificationsRead } from "@/services/notification.service";

interface Notification {
  id: string;
  is_read: boolean;
  message: string;
  type: string;
}

// Looks for the top bar. Colours and font come from the Antyl UI kit, with fallbacks.
// On phones the links move to their own row that scrolls sideways, so nothing spills off screen.
const NAVBAR_CSS = `
  .nb, .nb * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .nb button { font-family: inherit; }

  .nb { position: sticky; top: 0; z-index: 40; display: flex; align-items: center; justify-content: space-between; gap: 20px; min-height: 68px; padding: 0 24px;
    background: rgba(255,255,255,.92); -webkit-backdrop-filter: saturate(1.4) blur(10px); backdrop-filter: saturate(1.4) blur(10px);
    box-shadow: 0 1px 0 rgba(17,17,26,.06), 0 2px 6px rgba(17,17,17,.03); color: var(--ink, #1A1A1A); animation: nbIn .4s cubic-bezier(.22, 1, .36, 1); }
  .nb-logo { display: flex; align-items: center; flex-shrink: 0; }
  .nb-logo img { object-fit: contain; }
  .nb-right { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .nb-links { display: flex; align-items: center; gap: 4px; }
  .nb-link { display: inline-flex; align-items: center; min-height: 40px; padding: 0 16px; border-radius: 99px; color: var(--gray4, #6B6560); font-size: 15.5px; font-weight: 600;
    text-decoration: none; white-space: nowrap; transition: background .2s, color .2s; }
  .nb-link:hover { background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A); }
  .nb-link.on { background: var(--ink, #1A1A1A); color: #fff; }
  .nb-link:focus-visible, .nb-bell:focus-visible { outline: none; box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--ink, #1A1A1A); }

  .nb-bell-wrap { position: relative; margin-left: 6px; }
  .nb-bell { position: relative; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 14px; background: var(--gray1, #F8F5F0);
    color: var(--gray4, #6B6560); cursor: pointer; transition: background .2s, color .2s, transform .15s; }
  .nb-bell:hover { background: var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); }
  .nb-bell:active { transform: scale(.94); }
  .nb-bell.is-open { background: #FFF1EA; color: var(--coral, #FF6B4D); }
  .nb-bell svg { width: 20px; height: 20px; }
  .nb-bell.has-unread svg { transform-origin: 50% 10%; animation: nbRing 1.1s ease .5s 1; }
  .nb-count { position: absolute; top: -5px; right: -5px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 99px; display: grid; place-items: center;
    background: var(--coral, #FF6B4D); color: #fff; font-size: 11px; font-weight: 800; line-height: 1; box-shadow: 0 0 0 2px #fff; pointer-events: none;
    animation: nbPop .4s cubic-bezier(.34, 1.56, .64, 1); }

  .nb-panel { position: absolute; right: 0; top: calc(100% + 10px); z-index: 50; display: flex; flex-direction: column; width: min(340px, calc(100vw - 24px)); max-height: 400px;
    overflow: hidden; border-radius: 22px; background: #fff; box-shadow: 0 0 0 1px rgba(17,17,26,.05), 0 2px 6px rgba(17,17,26,.08), 0 28px 56px -22px rgba(17,17,26,.38);
    transform-origin: top right; animation: nbPanel .24s cubic-bezier(.22, 1, .36, 1); }
  .nb-panel-hd { display: flex; flex-shrink: 0; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px 14px; box-shadow: inset 0 -1px 0 var(--gray1, #F1ECE6); }
  .nb-panel-hd > span { font-size: 16px; font-weight: 700; letter-spacing: -.01em; }
  .nb-mark { padding: 6px 11px; border: 0; border-radius: 99px; background: #FFF1EA; color: var(--coral, #FF6B4D); font-size: 13px; font-weight: 700; cursor: pointer;
    transition: background .2s, color .2s; }
  .nb-mark:hover { background: var(--coral, #FF6B4D); color: #fff; }
  .nb-list { flex: 1; overflow-y: auto; overscroll-behavior: contain; }
  .nb-empty { display: grid; justify-items: center; gap: 8px; padding: 40px 20px; color: var(--gray4, #6B6560); font-size: 15px; font-weight: 500; text-align: center; }
  .nb-empty svg { width: 28px; height: 28px; color: var(--gray3, #B0A89E); }
  .nb-row { position: relative; padding: 14px 18px 14px 32px; animation: nbUp .3s cubic-bezier(.22, 1, .36, 1) backwards; }
  .nb-row + .nb-row { box-shadow: inset 0 1px 0 var(--gray1, #F1ECE6); }
  .nb-row:nth-child(2) { animation-delay: .03s; } .nb-row:nth-child(3) { animation-delay: .06s; } .nb-row:nth-child(n+4) { animation-delay: .09s; }
  .nb-row::before { content: ''; position: absolute; left: 16px; top: 21px; width: 7px; height: 7px; border-radius: 50%; background: var(--gray2, #E8E4DF); }
  .nb-row.is-unread { background: #FFF8ED; }
  .nb-row.is-unread::before { background: var(--coral, #FF6B4D); box-shadow: 0 0 0 3px #FFE2D6; }
  .nb-msg { font-size: 14.5px; line-height: 1.4; color: var(--gray4, #6B6560); overflow-wrap: anywhere; }
  .nb-row.is-unread .nb-msg { color: var(--ink, #1A1A1A); font-weight: 600; }
  .nb-type { margin-top: 5px; font-size: 12.5px; font-weight: 600; color: var(--gray3, #B0A89E); }

  @keyframes nbIn { from { opacity: 0; transform: translateY(-6px); } }
  @keyframes nbUp { from { opacity: 0; transform: translateY(6px); } }
  @keyframes nbPop { from { opacity: 0; transform: scale(.5); } }
  @keyframes nbPanel { from { opacity: 0; transform: translateY(-6px) scale(.97); } }
  @keyframes nbRing { 0%, 100% { transform: rotate(0); } 15% { transform: rotate(16deg); } 30% { transform: rotate(-14deg); } 45% { transform: rotate(10deg); } 60% { transform: rotate(-6deg); } 75% { transform: rotate(3deg); } }
  @media (prefers-reduced-motion: reduce) { .nb, .nb * { animation: none !important; } }

  @media (max-width: 760px) {
    .nb { flex-wrap: wrap; gap: 0; padding: 10px 16px 0; }
    .nb-right { display: contents; }
    .nb-logo { order: 1; height: 48px; }
    .nb-bell-wrap { order: 2; margin-left: auto; }
    .nb-links { order: 3; flex-basis: 100%; margin: 8px -16px 0; padding: 0 16px 10px; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
    .nb-links::-webkit-scrollbar { display: none; }
    /* Soft fade at the right edge hints that the row scrolls sideways */
    .nb-links { -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); }
    .nb-link { min-height: 38px; padding: 0 14px; font-size: 15px; }
  }
`;

export default function Navbar() {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const data: Notification[] = await getNotifications();
        setNotifications(data);
        const unread = data.filter((n: Notification) => !n.is_read).length;
        setUnreadCount(unread);
      } catch (error) {
        console.error(error);
      }
    }
    load();
  }, []);

  // Highlights the link for the page you're on.
  const linkCls = (href: string) => `nb-link${pathname === href ? " on" : ""}`;

  return (
    <nav className="nb">
      <style>{NAVBAR_CSS}</style>
      <Link href="/" className="nb-logo" aria-label="Home">
        <Image src="/Antyl.png" alt="Antyl logo" width={110} height={30} />
      </Link>

      <div className="nb-right">
        <div className="nb-links">
          <Link href="/dashboard" className={linkCls("/dashboard")}>Dashboard</Link>

          <Link href="/jobs" className={linkCls("/jobs")}>Jobs</Link>

          <Link href="/pipeline" className={linkCls("/pipeline")}>Pipeline</Link>
          <Link href="/settings" className={linkCls("/settings")}>
  Settings
</Link>
        </div>
        <div className="nb-bell-wrap">
          <button
            className={`nb-bell${open ? " is-open" : ""}${unreadCount > 0 ? " has-unread" : ""}`}
            onClick={() => setOpen(!open)}
            aria-label="Notifications"
            aria-expanded={open}
          >
            <Bell />
          </button>

          {unreadCount > 0 && (
            <span className="nb-count">
              {unreadCount}
            </span>
          )}

          {open && (
            <div className="nb-panel">
              <div className="nb-panel-hd">
                <span>Notifications</span>

                <button
                  className="nb-mark"
                  onClick={async () => {
                    try {
                      await markAllNotificationsRead();
                      setNotifications((prev) =>
                        prev.map((notification) => ({
                          ...notification,
                          is_read: true,
                        }))
                      );
                      setUnreadCount(0);
                    } catch (error) {
                      console.error(error);
                    }
                  }}
                >
                  Mark All Read
                </button>
              </div>

              <div className="nb-list">
                {notifications.length === 0 ? (
                  <div className="nb-empty">
                    <Bell aria-hidden="true" />
                    No notifications
                  </div>
                ) : (
                  notifications.map((notification: Notification) => (
                    <div key={notification.id} className={`nb-row${notification.is_read ? "" : " is-unread"}`}>
                      <div className="nb-msg">{notification.message}</div>
                      <div className="nb-type">
                        {notification.type}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}