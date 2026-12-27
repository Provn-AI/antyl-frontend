"use client";

import { useEffect, useRef, useState } from "react";
import { Send, MessageCircle, X, ChevronLeft } from "lucide-react";
import {
  getConversations,
  getMessages,
  sendMessage,
  Conversation,
  AntylMessage,
  RECRUITER_QUICK_REPLIES,
} from "@/services/message.service";
import { linkify } from "@/lib/linkify";

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// Picks the conversation with the most recently timestamped message so we
// know which thread to open automatically on first load. Falls back to the
// first conversation in the list if nothing has a timestamp we can compare.
function getMostRecentConversation(convs: Conversation[]): Conversation | null {
  if (convs.length === 0) return null;
  return [...convs].sort((a, b) => {
    const at = a.last_message?.created_at
      ? new Date(a.last_message.created_at).getTime()
      : 0;
    const bt = b.last_message?.created_at
      ? new Date(b.last_message.created_at).getTime()
      : 0;
    return bt - at;
  })[0];
}

type NewMessageToast = {
  key: string; // message id, used to dedupe / key the toast
  match_id: string;
  name: string;
  text: string;
};

export default function RecruiterMessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<AntylMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [toast, setToast] = useState<NewMessageToast | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // match_id -> last seen message id. Used to diff each poll and detect
  // genuinely *new* incoming messages instead of just re-rendering the
  // list. Populated (not compared against) on the very first load so we
  // don't fire a toast for every existing conversation on mount.
  const lastSeenRef = useRef<Record<string, string | null>>({});
  const selectedMatchIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    selectedMatchIdRef.current = selected?.match_id ?? null;
  }, [selected]);

  async function openConversation(conv: Conversation) {
    setSelected(conv);
    try {
      const data = await getMessages(conv.match_id);
      setMessages(data);
    } catch (err) {
      console.error(err);
    }
  }

  function showToast(next: NewMessageToast) {
    setToast(next);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 6000);
  }

  useEffect(() => {
    let active = true;

    async function load(isFirstLoad: boolean) {
      try {
        const data = await getConversations();
        if (!active) return;

        // Diff against what we saw last poll to find new incoming messages.
        const seenBefore = lastSeenRef.current;
        const nextSeen: Record<string, string | null> = {};

        for (const conv of data) {
          const newLastId = conv.last_message?.id ?? null;
          nextSeen[conv.match_id] = newLastId;

          if (isFirstLoad) continue; // don't toast on initial mount

          const prevLastId = seenBefore[conv.match_id];
          const isNew = newLastId !== undefined && newLastId !== null && newLastId !== prevLastId;
          const isIncoming = conv.last_message?.sender_role !== "recruiter";

          if (isNew && isIncoming) {
            showToast({
              key: newLastId as string,
              match_id: conv.match_id,
              name: conv.other_party.name || "Candidate",
              text: conv.last_message?.content ?? "",
            });

            // If that conversation is the one currently open, refresh its
            // thread live instead of making the recruiter re-click it.
            if (selectedMatchIdRef.current === conv.match_id) {
              getMessages(conv.match_id)
                .then((msgs) => active && setMessages(msgs))
                .catch((err) => console.error(err));
            }
          }
        }

        lastSeenRef.current = nextSeen;

        setConversations(data);
        setSelected((prev) =>
          prev ? data.find((c) => c.match_id === prev.match_id) ?? prev : prev
        );

        // On the very first load, open the most recently active conversation
        // automatically instead of leaving the recruiter on an empty pane.
        if (isFirstLoad && !selectedMatchIdRef.current && data.length > 0) {
          const latest = getMostRecentConversation(data);
          if (latest) {
            openConversation(latest);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoadingList(false);
      }
    }

    load(true);
    const poll = setInterval(() => load(false), 20000);

    return () => {
      active = false;
      clearInterval(poll);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  async function handleSend(text: string) {
    if (!selected || !text.trim() || sending) return;
    setSending(true);
    try {
      const msg = await sendMessage(selected.match_id, text.trim());
      setMessages((prev) => [...prev, msg]);
      setDraft("");
      // Reflect our own outgoing message immediately, and keep our
      // "last seen" pointer in sync so it isn't mistaken for a new
      // incoming message on the next poll.
      lastSeenRef.current[selected.match_id] = msg.id;
      const data = await getConversations();
      setConversations(data);
      setSelected((prev) =>
        prev ? data.find((c) => c.match_id === prev.match_id) ?? prev : prev
      );
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  }

  function handleToastClick() {
    if (!toast) return;
    const conv = conversations.find((c) => c.match_id === toast.match_id);
    if (conv) openConversation(conv);
    setToast(null);
  }

  return (
    // Height accounts for the 68px sticky mobile top bar rendered by the
    // recruiter layout above this page — plain h-screen here would make
    // the page taller than the visible viewport on mobile and push the
    // message composer off-screen. Desktop has no such bar, so h-screen
    // is correct from md up. dvh (not vh) so mobile browser chrome
    // resizing doesn't clip the composer either.
    <div className="rm">
      <style>{`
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

        /* ================= THIS PAGE: recruiter messages ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .rm, .rm * { font-family: var(--font); }

        .rm { position: relative; width: 100%; height: calc(100vh - 68px); height: calc(100dvh - 68px); display: flex; flex-direction: column; background: var(--gray1); overflow: hidden; }
        @media (min-width: 768px) { .rm { height: 100vh; height: 100dvh; } }
        .rm-split { flex: 1; min-height: 0; display: flex; overflow: hidden; }

        /* New-message pop-up */
        .rm-toast { position: fixed; z-index: 50; top: 72px; left: 16px; right: 16px; animation: rmToast .38s var(--ease) backwards; }
        @media (min-width: 768px) { .rm-toast { top: 20px; left: auto; right: 20px; width: 340px; } }
        .rm-toast-card { display: flex; align-items: center; gap: 12px; padding: 12px 10px 12px 12px; border-radius: 22px; background: #fff; box-shadow: var(--sh-2), 0 0 0 1px rgba(17,17,26,.04); }
        .rm-toast-ico { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: var(--ink); color: #fff; }
        .rm-toast-body { flex: 1; min-width: 0; border: 0; background: none; text-align: left; color: var(--ink); cursor: pointer; padding: 0; }
        .rm-toast-t { font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .rm-toast-p { margin-top: 1px; font-size: 14px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .rm-toast-x { width: 32px; height: 32px; border: 0; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; background: none; color: var(--gray4); cursor: pointer; transition: background .2s, color .2s; }
        .rm-toast-x:hover { background: var(--gray1); color: var(--ink); }
        @keyframes rmToast { from { opacity: 0; transform: translateY(-12px) scale(.98); } }

        /* Conversation list */
        .rm-list { position: relative; z-index: 1; width: 100%; flex-shrink: 0; display: flex; flex-direction: column; min-height: 0; background: #fff; box-shadow: 1px 0 0 var(--gray2); }
        .rm-list-top { flex-shrink: 0; padding: 24px 20px 10px; }
        .rm-list-top h1 { font-size: 28px; font-weight: 700; letter-spacing: -.03em; line-height: 1.15; }
        .rm-rows { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 8px 16px; }
        .rm-loading { padding: 40px 16px; text-align: center; font-size: 15px; color: var(--gray4); }
        .rm-empty { padding: 56px 28px; text-align: center; }
        .rm-empty-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; margin: 0 auto 14px; background: var(--gray1); color: var(--ink); }
        .rm-empty p { font-size: 15px; color: var(--gray4); line-height: 1.5; }
        .rm-row { width: 100%; display: block; padding: 12px 14px; border: 0; border-radius: 18px; background: none; text-align: left; color: var(--ink); cursor: pointer;
          transition: background .15s; animation: rmIn .36s var(--ease) backwards; }
        .rm-row + .rm-row { margin-top: 2px; }
        .rm-row:hover { background: var(--gray1); }
        .rm-row.on { background: #F2EDE6; }
        .rm-row:nth-child(1) { animation-delay: .02s; }
        .rm-row:nth-child(2) { animation-delay: .06s; }
        .rm-row:nth-child(3) { animation-delay: .1s; }
        .rm-row:nth-child(4) { animation-delay: .14s; }
        .rm-row:nth-child(5) { animation-delay: .18s; }
        .rm-row:nth-child(n+6) { animation-delay: .22s; }
        .rm-row-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .rm-row-name { min-width: 0; font-size: 16px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .rm-badge { flex-shrink: 0; min-width: 22px; height: 22px; padding: 0 7px; border-radius: 999px; display: grid; place-items: center; background: var(--coral-d); color: #fff;
          font-size: 12px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .rm-row-job { margin-top: 1px; font-size: 13.5px; font-weight: 500; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .rm-row-last { margin-top: 5px; font-size: 14.5px; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

        /* Chat pane */
        .rm-chat { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--gray1); }
        .rm-pick { flex: 1; display: flex; align-items: center; justify-content: center; padding: 24px; text-align: center; }
        .rm-pick p { font-size: 15.5px; font-weight: 500; color: var(--gray4); }

        .rm-head { position: relative; z-index: 1; flex-shrink: 0; display: flex; align-items: center; gap: 6px; padding: 12px 22px; background: #fff; box-shadow: 0 1px 0 var(--gray2); }
        .rm-back { display: none; width: 40px; height: 40px; margin-left: -10px; border: 0; border-radius: 50%; background: none; color: var(--ink); place-items: center; cursor: pointer; flex-shrink: 0; transition: background .15s; }
        .rm-back:hover { background: var(--gray1); }
        .rm-head-info { min-width: 0; }
        .rm-head-name { font-size: 17px; font-weight: 700; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .rm-head-job { font-size: 14px; font-weight: 500; color: var(--gray4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

        .rm-scroll { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding: 24px; }
        .rm-start { align-self: center; max-width: 380px; margin-top: 32px; padding: 14px 18px; border-radius: 18px; background: #fff; box-shadow: var(--sh-0);
          text-align: center; font-size: 15px; color: var(--gray4); line-height: 1.5; }
        .rm-bubble { max-width: 65%; padding: 10px 14px; border-radius: 22px; font-size: 16px; line-height: 1.45; animation: rmUp .32s var(--ease) backwards; }
        .rm-bubble.mine { align-self: flex-end; background: var(--ink); color: #fff; border-bottom-right-radius: 6px; transform-origin: bottom right; }
        .rm-bubble.theirs { align-self: flex-start; background: #fff; color: var(--ink); box-shadow: var(--sh-0); border-bottom-left-radius: 6px; transform-origin: bottom left; }
        .rm-text { white-space: pre-wrap; overflow-wrap: anywhere; }
        .rm-bubble a { text-decoration: underline; text-underline-offset: 2px; font-weight: 600; }
        .rm-bubble.mine a { color: #fff; }
        .rm-bubble.theirs a { color: var(--coral-d); }
        .rm-time { margin-top: 4px; font-size: 12px; color: var(--gray4); font-variant-numeric: tabular-nums; }
        .rm-bubble.mine .rm-time { color: rgba(255,255,255,.72); text-align: right; }

        /* Quick replies + composer */
        .rm-quick { flex-shrink: 0; display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 22px 0; background: #fff; box-shadow: 0 -1px 0 var(--gray2); }
        .rm-chip { display: inline-flex; align-items: center; height: 36px; padding: 0 14px; border: 0; border-radius: 999px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2);
          font-size: 14px; font-weight: 600; color: var(--ink); white-space: nowrap; flex-shrink: 0; cursor: pointer; transition: box-shadow .2s, background .2s, transform .15s var(--ease); }
        .rm-chip:hover:not(:disabled) { box-shadow: inset 0 0 0 1.5px var(--ink); }
        .rm-chip:active:not(:disabled) { transform: scale(.96); }
        .rm-chip:disabled { background: var(--gray1); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .rm-form { flex-shrink: 0; display: flex; align-items: center; gap: 10px; padding: 12px 22px; padding-bottom: calc(12px + env(safe-area-inset-bottom)); background: #fff; }
        .rm-input { flex: 1; min-width: 0; height: 46px; padding: 0 18px; border: 0; border-radius: 999px; background: var(--gray1); font-size: 16px; color: var(--ink); outline: none;
          text-overflow: ellipsis; transition: box-shadow .2s, background .2s; }
        .rm-input::placeholder { color: var(--gray4); opacity: .85; }
        .rm-input:focus { background: #fff; box-shadow: inset 0 0 0 2px var(--ink), 0 0 0 4px rgba(26,26,26,.07); }
        .rm-send { width: 46px; height: 46px; flex-shrink: 0; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--coral); color: #fff; cursor: pointer;
          box-shadow: 0 8px 18px -8px rgba(229,84,47,.8); transition: transform .18s var(--ease), background .2s, box-shadow .2s; }
        .rm-send:hover:not(:disabled) { background: var(--coral-d); }
        .rm-send:active:not(:disabled) { transform: scale(.92); }
        .rm-send:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .rm-send svg { margin: 1px 1px 0 -1px; }

        @keyframes rmIn { from { opacity: 0; transform: translateY(8px); } }
        @keyframes rmUp { from { opacity: 0; transform: translateY(10px) scale(.97); } }
        @keyframes rmPush { from { opacity: 0; transform: translateX(40px); } }
        @keyframes rmBack { from { opacity: 0; transform: translateX(-24px); } }

        @media (min-width: 768px) {
          .rm-list { width: 300px; }
        }
        @media (min-width: 768px) and (max-width: 1099px) {
          .rm-list-top { padding: 22px 18px 10px; }
          .rm-scroll { padding: 20px 16px; }
          .rm-bubble { max-width: 85%; }
          .rm-head, .rm-form { padding-left: 16px; padding-right: 16px; }
          .rm-quick { padding: 12px 16px 0; }
        }
        @media (min-width: 1100px) {
          .rm-list { width: 360px; }
          .rm-list-top { padding: 28px 24px 12px; }
          .rm-rows { padding: 4px 10px 18px; }
        }
        @media (max-width: 767px) {
          .rm-list.is-hidden, .rm-chat.is-hidden { display: none; }
          .rm-list { animation: rmBack .3s var(--ease); }
          .rm-chat { animation: rmPush .34s var(--ease); }
          .rm-back { display: grid; }
          .rm-quick { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
          .rm-quick::-webkit-scrollbar { display: none; }
        }
        @media (max-width: 640px) {
          .rm-list-top { padding: 18px 18px 8px; }
          .rm-list-top h1 { font-size: 26px; }
          .rm-rows { padding: 2px 6px 14px; }
          .rm-row { padding: 11px 12px; }
          .rm-head { padding: 10px 14px; }
          .rm-head-name { font-size: 16px; }
          .rm-head-job { font-size: 13.5px; }
          .rm-scroll { padding: 16px 14px; }
          .rm-bubble { max-width: 85%; }
          .rm-quick { padding: 10px 14px 0; }
          .rm-form { gap: 8px; padding: 10px 12px; padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
        }
        @media (max-width: 380px) {
          .rm-list-top h1 { font-size: 24px; }
          .rm-row-last { font-size: 14px; }
          .rm-chip { height: 34px; padding: 0 12px; font-size: 13.5px; }
        }
      `}</style>
      {/* New-message popup — sits below the mobile top bar on phones,
          top-right on desktop where there's no bar to clear. */}
      {toast && (
        <div className="rm-toast">
          <div className="rm-toast-card">
            <div className="rm-toast-ico">
              <MessageCircle size={19} strokeWidth={2.2} />
            </div>
            <button
              type="button"
              onClick={handleToastClick}
              className="rm-toast-body"
            >
              <p className="rm-toast-t">
                New message from {toast.name}
              </p>
              <p className="rm-toast-p">
                {toast.text}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rm-toast-x"
              aria-label="Dismiss"
            >
              <X size={17} strokeWidth={2.4} />
            </button>
          </div>
        </div>
      )}

      <div className="rm-split">
        {/* Conversation list */}
        <div
          className={`rm-list${
            selected ? " is-hidden" : ""
          }`}
        >
          <div className="rm-list-top">
            <h1>Messages</h1>
          </div>

          <div className="rm-rows">
            {loadingList ? (
              <p className="rm-loading">Loading…</p>
            ) : conversations.length === 0 ? (
              <div className="rm-empty">
                <div className="rm-empty-ico">
                  <MessageCircle size={26} strokeWidth={2} />
                </div>
                <p>
                  No conversations yet. Match with a candidate to start one.
                </p>
              </div>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.match_id}
                  type="button"
                  onClick={() => openConversation(conv)}
                  className={`rm-row${
                    selected?.match_id === conv.match_id
                      ? " on"
                      : ""
                  }`}
                >
                  <div className="rm-row-top">
                    <p className="rm-row-name">
                      {conv.other_party.name || "Candidate"}
                    </p>
                    {conv.unread_count > 0 && (
                      <span className="rm-badge">
                        {conv.unread_count}
                      </span>
                    )}
                  </div>
                  <p className="rm-row-job">
                    {conv.job_title || "Job"}
                  </p>
                  <p className="rm-row-last">
                    {conv.last_message
                      ? conv.last_message.content
                      : "No messages yet — say hi"}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat pane */}
        <div className={`rm-chat${selected ? "" : " is-hidden"}`}>
          {!selected ? (
            <div className="rm-pick">
              <p>
                Select a conversation to start messaging
              </p>
            </div>
          ) : (
            <>
              <div className="rm-head">
                <button
                  type="button"
                  className="rm-back"
                  onClick={() => setSelected(null)}
                  aria-label="Back to conversations"
                >
                  <ChevronLeft size={24} strokeWidth={2.4} />
                </button>
                <div className="rm-head-info">
                  <p className="rm-head-name">
                    {selected.other_party.name || "Candidate"}
                  </p>
                  <p className="rm-head-job">
                    {selected.job_title || "Job"}
                  </p>
                </div>
              </div>

              <div ref={scrollRef} className="rm-scroll">
                {messages.length === 0 ? (
                  <p className="rm-start">
                    Start the conversation - the candidate cannot reply until
                    you send the first message.
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rm-bubble ${
                        m.sender_role === "recruiter"
                          ? "mine"
                          : "theirs"
                      }`}
                    >
                      <p className="rm-text">{linkify(m.content)}</p>
                      <p className="rm-time">
                        {timeAgo(m.created_at)}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {/* Quick-reply chips - recruiter only, taps send instantly */}
              <div className="rm-quick">
                {RECRUITER_QUICK_REPLIES.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend(q.text)}
                    className="rm-chip"
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend(draft);
                }}
                className="rm-form"
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message…"
                  className="rm-input"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="rm-send"
                >
                  <Send size={18} strokeWidth={2.2} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}