"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { AnimatePresence, motion } from "framer-motion";
import {
  CreditCard,
  Zap,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  X,
  Check,
  Lock,
  Receipt,
  CalendarDays,
  AlertTriangle,
} from "lucide-react";
import {
  getBalance,
  createOrder,
  verifyPayment,
  getTransactions,
  Transaction,
} from "@/services/billing.service";

interface RazorpayPaymentResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error: {
    code: string;
    description: string;
    source: string;
    step: string;
    reason: string;
  };
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  theme: { color: string };
  handler: (response: RazorpayPaymentResponse) => void;
  modal: { ondismiss: () => void };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", handler: (response: RazorpayFailureResponse) => void) => void;
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

// Mirrors CREDIT_PACKS in billing_service.py. Pricing is enforced
// server-side — this is display-only, the backend never trusts amounts
// coming from the client.
const PACKS: {
  id: string;
  credits: number;
  price: number;
  label: string;
  badge?: string;
}[] = [
  { id: "pack_10", credits: 10, price: 999, label: "Starter" },
  { id: "pack_30", credits: 30, price: 2499, label: "Growth", badge: "Best value" },
  { id: "pack_75", credits: 75, price: 4999, label: "Scale" },
];

// Display-only helpers: per-credit price and the saving versus the first pack.
const basePerCredit = PACKS[0].price / PACKS[0].credits;
const perCredit = (p: { price: number; credits: number }) => p.price / p.credits;
const savingPct = (p: { price: number; credits: number }) =>
  Math.round((1 - perCredit(p) / basePerCredit) * 100);

const STATUS_MAP: Record<
  Transaction["status"],
  { label: string; color: string; bg: string; tile: string; Icon: React.ElementType }
> = {
  paid:    { label: "Paid",    color: "bp-c-paid", bg: "bp-b-paid", tile: "bp-t-paid", Icon: CheckCircle2 },
  created: { label: "Pending", color: "bp-c-pend", bg: "bp-b-pend", tile: "bp-t-pend", Icon: Clock },
  failed:  { label: "Failed",  color: "bp-c-fail", bg: "bp-b-fail", tile: "bp-t-fail", Icon: XCircle },
};

function StatusPill({ status }: { status: Transaction["status"] }) {
  const { label, color, bg, Icon } = STATUS_MAP[status] ?? STATUS_MAP.created;
  return (
    <span className={`bp-pill ${bg} ${color}`}>
      <Icon size={13} strokeWidth={2.6} />
      {label}
    </span>
  );
}

interface SuccessModalData {
  credits: number;
  amountPaise: number;
  newBalance: number;
}

function PaymentSuccessModal({
  data,
  onClose,
}: {
  data: SuccessModalData;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      className="bp-ov"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="bp-modal"
        initial={{ opacity: 0, scale: 0.85, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.85, y: 20 }}
        transition={{ type: "spring", stiffness: 300, damping: 22 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden
          className="bp-modal-glow"
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="bp-x"
        >
          <X size={20} strokeWidth={2.4} />
        </button>

        <div className="bp-modal-in">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
            className="bp-ok-ico"
          >
            <CheckCircle2 size={36} strokeWidth={2.2} />
          </motion.div>

          <h3 className="bp-modal-title">
            Payment successful
          </h3>
          <p className="bp-modal-sub">
            ₹{(data.amountPaise / 100).toLocaleString("en-IN")} paid
          </p>

          <div className="bp-added">
            <p className="bp-added-num">
              +{data.credits}{" "}
              <span>credits added</span>
            </p>
            <p className="bp-added-bal">
              New balance:{" "}
              <span>{data.newBalance} credits</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="an-btn an-btn-primary bp-done"
          >
            Done
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function BillingPage() {
  const [balance, setBalance] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [scriptReady, setScriptReady] = useState(false);
  const [successModal, setSuccessModal] = useState<SuccessModalData | null>(null);

  const refresh = async () => {
    const [bal, tx] = await Promise.all([getBalance(), getTransactions()]);
    setBalance(bal);
    setTransactions(tx);
    return bal;
  };

  useEffect(() => {
    async function load() {
      try {
        await refresh();
      } catch (err) {
        console.error(err);
        setError("Couldn't load your billing details. Please refresh.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleBuy = async (packId: string) => {
    if (!scriptReady) {
      setError("Payment is still loading — try again in a moment.");
      return;
    }
    setError("");
    setPurchasingId(packId);

    try {
      const order = await createOrder(packId);
      const pack = PACKS.find((p) => p.id === packId);

      const rzp = new window.Razorpay({
        key: order.razorpay_key_id,
        amount: order.amount,
        currency: order.currency,
        order_id: order.razorpay_order_id,
        name: "Antyl",
        description: `${order.credits} job posting credits`,
        theme: { color: "#FF6B4D" },
        handler: async (response: RazorpayPaymentResponse) => {
          try {
            await verifyPayment(response);
            const newBalance = await refresh();
            setSuccessModal({
              credits: order.credits ?? pack?.credits ?? 0,
              amountPaise: order.amount,
              newBalance: newBalance ?? 0,
            });
          } catch (err) {
            console.error(err);
            setError(
              `Payment went through but we couldn't confirm your credits automatically. ` +
              `Contact support with payment ID ${response.razorpay_payment_id} and we'll sort it out.`
            );
          } finally {
            setPurchasingId(null);
          }
        },
        modal: {
          ondismiss: () => setPurchasingId(null),
        },
      });

      rzp.on("payment.failed", () => {
        setError("Payment failed. No credits were deducted — you can try again.");
        setPurchasingId(null);
      });

      rzp.open();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Couldn't start checkout.");
      setPurchasingId(null);
    }
  };

  return (
    <>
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

        /* ================= THIS PAGE: billing ================= */
        /* One font for every bit of this page, even if a global stylesheet sets another */
        .bp, .bp *, .bp-ov, .bp-ov * { font-family: var(--font); }

        .bp { min-height: 100vh; min-height: 100dvh; width: 100%; padding: 48px 18px 72px; background: var(--gray1); }
        .bp-col { width: 100%; max-width: 896px; margin: 0 auto; }

        .bp-head { margin-bottom: 22px; }
        .bp-title { font-size: 32px; font-weight: 700; letter-spacing: -.035em; line-height: 1.15; }
        .bp-sub { margin-top: 6px; font-size: 17px; color: var(--gray4); line-height: 1.5; }

        /* Balance card */
        .bp-hero { position: relative; overflow: hidden; margin-bottom: 18px; padding: 28px; border-radius: 28px; color: #fff;
          background: linear-gradient(130deg, #1A1A1A 0%, #2B2320 100%); box-shadow: 0 22px 44px -24px rgba(17,17,26,.6); }
        .bp-hero-c1 { position: absolute; width: 300px; height: 300px; right: -80px; top: -140px; border-radius: 50%; background: radial-gradient(circle, rgba(255,107,77,.5), transparent 65%); }
        .bp-hero-c2 { position: absolute; width: 240px; height: 240px; right: 160px; bottom: -170px; border-radius: 50%; background: radial-gradient(circle, rgba(255,179,71,.3), transparent 65%); }
        .bp-hero-top { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
        .bp-hero-label { font-size: 15px; font-weight: 600; color: rgba(255,255,255,.75); }
        .bp-hero-bal { display: flex; align-items: baseline; gap: 10px; margin-top: 6px; }
        .bp-hero-num { font-size: 60px; font-weight: 800; letter-spacing: -.045em; line-height: 1; font-variant-numeric: tabular-nums; animation: bpPop .6s cubic-bezier(.34, 1.56, .64, 1) .15s backwards; }
        .bp-hero-unit { font-size: 17px; font-weight: 700; color: rgba(255,255,255,.75); }
        .bp-hero-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; flex-shrink: 0; background: rgba(255,255,255,.12); color: var(--amber); }
        .bp-hero-chips { position: relative; display: flex; flex-wrap: wrap; gap: 8px; margin-top: 24px; }
        .bp-hero-chip { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; padding: 7px 13px; border-radius: 999px; background: rgba(255,255,255,.1);
          font-size: 14px; font-weight: 600; color: rgba(255,255,255,.9); line-height: 1.3; }
        .bp-hero-chip svg { flex-shrink: 0; color: var(--amber); }

        /* Error banner */
        .bp-err { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 18px; padding: 13px 14px 13px 16px; border-radius: 18px; background: #FCEDEA;
          font-size: 15px; font-weight: 600; color: #C2412D; line-height: 1.45; animation: bpIn .35s var(--ease) backwards; }
        .bp-err > svg { flex-shrink: 0; margin-top: 2px; }
        .bp-err-txt { flex: 1; min-width: 0; overflow-wrap: anywhere; }
        .bp-err-x { width: 30px; height: 30px; margin: -4px -4px -4px 0; border: 0; border-radius: 50%; background: none; display: grid; place-items: center; flex-shrink: 0;
          color: #C2412D; opacity: .7; cursor: pointer; transition: background .2s, opacity .2s; }
        .bp-err-x:hover { opacity: 1; background: rgba(194,65,45,.1); }

        /* Packs */
        .bp-sh { margin: 8px 0 14px; }
        .bp-sh h3 { font-size: 20px; font-weight: 700; letter-spacing: -.02em; }
        .bp-sh p { margin-top: 2px; font-size: 15.5px; color: var(--gray4); }
        .bp-packs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; align-items: stretch; padding-top: 6px; }
        .bp-pack { position: relative; display: flex; flex-direction: column; padding: 24px 22px 22px; transition: transform .25s var(--ease), box-shadow .25s; animation: bpIn .5s var(--ease) backwards; }
        .bp-pack:nth-child(1) { animation-delay: .12s; }
        .bp-pack:nth-child(2) { animation-delay: .18s; }
        .bp-pack:nth-child(3) { animation-delay: .24s; }
        .bp-pack:hover { box-shadow: var(--sh-2); }
        .bp-pack.is-pop { box-shadow: inset 0 0 0 2px var(--ink), var(--sh-1); }
        .bp-pack.is-pop:hover { box-shadow: inset 0 0 0 2px var(--ink), var(--sh-2); }
        .bp-badge { position: absolute; top: -13px; left: 50%; transform: translateX(-50%); display: inline-flex; align-items: center; height: 26px; padding: 0 12px; border-radius: 999px;
          background: var(--ink); color: #fff; font-size: 12.5px; font-weight: 700; white-space: nowrap; box-shadow: 0 6px 14px -6px rgba(17,17,26,.5); }
        .bp-pack-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 26px; margin-bottom: 12px; }
        .bp-pack-label { font-size: 15.5px; font-weight: 700; color: var(--gray4); }
        .bp-save { display: inline-flex; align-items: center; height: 24px; padding: 0 9px; border-radius: 999px; background: #E7F8F0; color: #047857; font-size: 13px; font-weight: 700; white-space: nowrap; }
        .bp-pack-cr { font-size: 44px; font-weight: 800; letter-spacing: -.04em; line-height: 1; }
        .bp-pack-cr span { font-size: 16px; font-weight: 700; letter-spacing: 0; color: var(--gray4); }
        .bp-pack-price { margin-top: 14px; font-size: 24px; font-weight: 700; letter-spacing: -.02em; }
        .bp-pack-per { margin-top: 2px; font-size: 14px; color: var(--gray4); }
        .bp-feats { list-style: none; display: grid; gap: 9px; margin: 18px 0 22px; padding-top: 16px; border-top: 1px solid var(--gray1); }
        .bp-feats li { display: flex; align-items: center; gap: 9px; font-size: 15px; font-weight: 500; line-height: 1.35; }
        .bp-feats svg { flex-shrink: 0; color: #047857; }
        .bp-buy { width: 100%; margin-top: auto; }
        .bp-buy:disabled { background: var(--gray2); color: var(--gray4); box-shadow: none; cursor: not-allowed; }
        .bp-spin { animation: bpSpin .8s linear infinite; }
        @keyframes bpSpin { to { transform: rotate(360deg); } }
        .bp-secure { display: flex; align-items: center; justify-content: center; gap: 7px; margin: 16px 0 34px; font-size: 14px; color: var(--gray4); }
        .bp-secure svg { flex-shrink: 0; }

        /* Purchase history */
        .bp-hist { padding: 24px; }
        .bp-hist-head { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
        .bp-hist-ico { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; background: var(--gray1); color: var(--ink); }
        .bp-hist-title { font-size: 18px; font-weight: 700; letter-spacing: -.02em; }
        .bp-hist-sub { font-size: 14px; color: var(--gray4); margin-top: 1px; }
        .bp-rows { display: grid; gap: 8px; }
        .bp-row { display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 18px; background: var(--gray1); transition: background .2s; animation: bpIn .4s var(--ease) backwards; }
        .bp-row:nth-child(2) { animation-delay: .05s; }
        .bp-row:nth-child(3) { animation-delay: .1s; }
        .bp-row:nth-child(n+4) { animation-delay: .15s; }
        .bp-row:hover { background: #F3EEE7; }
        .bp-tile { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0; }
        .bp-row-txt { flex: 1; min-width: 0; }
        .bp-row-cr { font-size: 16px; font-weight: 700; }
        .bp-row-date { margin-top: 1px; font-size: 14px; color: var(--gray4); }
        .bp-row-end { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
        .bp-row-amt { font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
        .bp-pill { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px; border-radius: 999px; font-size: 13px; font-weight: 700; white-space: nowrap; }
        .bp-pill svg { flex-shrink: 0; }
        .bp-c-paid { color: #047857; } .bp-b-paid { background: #E7F8F0; } .bp-t-paid { background: #E7F8F0; color: #047857; }
        .bp-c-pend { color: #B45309; } .bp-b-pend { background: #FFF1DC; } .bp-t-pend { background: #FFF1DC; color: #B45309; }
        .bp-c-fail { color: #C2412D; } .bp-b-fail { background: #FCEDEA; } .bp-t-fail { background: #FCEDEA; color: #C2412D; }

        .bp-row-sk { animation: none; }
        .bp-sk { background: linear-gradient(90deg, #EFE9E2 25%, #F8F4EF 50%, #EFE9E2 75%); background-size: 200% 100%; animation: bpShim 1.2s linear infinite; }
        @keyframes bpShim { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        .bp-sk-tile { width: 42px; height: 42px; border-radius: 14px; flex-shrink: 0; }
        .bp-sk-lines { flex: 1; display: grid; gap: 8px; }
        .bp-sk-a { width: 110px; max-width: 70%; height: 12px; border-radius: 999px; }
        .bp-sk-b { width: 72px; max-width: 50%; height: 10px; border-radius: 999px; }
        .bp-sk-pill { width: 84px; height: 26px; border-radius: 999px; flex-shrink: 0; }

        .bp-empty { padding: 30px 16px 26px; border-radius: 20px; background: var(--gray1); text-align: center; }
        .bp-empty-ico { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; margin: 0 auto 12px; background: #fff; color: var(--ink); box-shadow: var(--sh-0); }
        .bp-empty-title { font-size: 17px; font-weight: 700; }
        .bp-empty-sub { margin-top: 3px; font-size: 15px; color: var(--gray4); }

        /* Success pop-up: centred on laptop, rises from the bottom on phones */
        .bp-ov { position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; justify-content: center; padding: 24px;
          background: rgba(17,17,26,.42); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
        .bp-modal { position: relative; width: 100%; max-width: 400px; max-height: 90vh; overflow-x: hidden; overflow-y: auto; padding: 32px 26px 26px; border-radius: 28px; background: #fff; box-shadow: var(--sh-2); text-align: center; }
        .bp-modal-glow { position: absolute; left: 0; right: 0; top: 0; height: 140px; background: linear-gradient(180deg, #E7F8F0, rgba(231,248,240,0)); pointer-events: none; }
        .bp-x { position: absolute; top: 14px; right: 14px; z-index: 1; width: 36px; height: 36px; border: 0; border-radius: 50%; background: rgba(255,255,255,.7); display: grid; place-items: center;
          color: var(--gray4); cursor: pointer; transition: background .2s, color .2s; }
        .bp-x:hover { background: var(--gray1); color: var(--ink); }
        .bp-modal-in { position: relative; }
        .bp-ok-ico { width: 68px; height: 68px; border-radius: 50%; display: grid; place-items: center; margin: 0 auto 18px; background: #fff; color: #047857; box-shadow: 0 0 0 6px rgba(4,120,87,.08), var(--sh-1); }
        .bp-modal-title { font-size: 23px; font-weight: 700; letter-spacing: -.025em; }
        .bp-modal-sub { margin: 4px 0 20px; font-size: 16px; color: var(--gray4); }
        .bp-added { margin-bottom: 20px; padding: 16px 18px; border-radius: 20px; background: var(--gray1); }
        .bp-added-num { font-size: 34px; font-weight: 800; letter-spacing: -.035em; line-height: 1.1; }
        .bp-added-num span { font-size: 16px; font-weight: 700; letter-spacing: 0; color: var(--gray4); }
        .bp-added-bal { margin-top: 4px; font-size: 14.5px; color: var(--gray4); }
        .bp-added-bal span { font-weight: 700; color: var(--ink); }
        .bp-done { width: 100%; }

        @keyframes bpIn { from { opacity: 0; transform: translateY(14px); } }
        @keyframes bpPop { from { opacity: 0; transform: scale(.7); } }
        .bp-col > * { animation: bpIn .5s var(--ease) backwards; }
        .bp-col > :nth-child(2) { animation-delay: .05s; }
        .bp-col > :nth-child(3) { animation-delay: .1s; }
        .bp-col > :nth-child(4) { animation-delay: .14s; }
        .bp-col > :nth-child(n+5) { animation-delay: .18s; }
        .bp-col > .bp-packs { animation: none; }

        @media (min-width: 760px) {
          .bp-pack.is-pop { transform: translateY(-6px); }
          .bp-pack:hover { transform: translateY(-3px); }
          .bp-pack.is-pop:hover { transform: translateY(-9px); }
        }
        @media (max-width: 759px) {
          .bp-packs { grid-template-columns: 1fr; gap: 20px; }
        }
        @media (max-width: 640px) {
          .bp { padding: calc(28px + env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom)); }
          .bp-title { font-size: 28px; }
          .bp-sub { font-size: 16px; }
          .bp-hero { padding: 22px 20px; border-radius: 24px; }
          .bp-hero-num { font-size: 52px; }
          .bp-hero-ico { width: 48px; height: 48px; border-radius: 15px; }
          .bp-hero-chips { margin-top: 20px; }
          .bp-hero-chip { font-size: 13.5px; }
          .bp-sh h3 { font-size: 19px; }
          .bp-pack { padding: 22px 20px 20px; border-radius: 22px; }
          .bp-pack-cr { font-size: 40px; }
          .bp-hist { padding: 20px 16px; border-radius: 22px; }
          .bp-row { gap: 12px; padding: 12px; }
          .bp-row-end { flex-direction: column; align-items: flex-end; gap: 6px; }
          .bp-ov { align-items: flex-end; padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
          .bp-modal { max-width: 440px; padding: 30px 20px 20px; border-radius: 26px; }
        }
        @media (max-width: 380px) {
          .bp-title { font-size: 26px; }
          .bp-hero-num { font-size: 46px; }
          .bp-tile, .bp-sk-tile { width: 38px; height: 38px; border-radius: 12px; }
        }
      `}</style>

      {/* Loaded lazily — checkout.js is only needed once the recruiter
          actually tries to buy, but loading it up front avoids a delay
          on the first click. */}
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setScriptReady(true)}
      />

      <AnimatePresence>
        {successModal && (
          <PaymentSuccessModal data={successModal} onClose={() => setSuccessModal(null)} />
        )}
      </AnimatePresence>

      <div className="bp">
        <div className="bp-col">
          {/* Header */}
          <div className="bp-head">
            <h2 className="bp-title">
              Billing
            </h2>
            <p className="bp-sub">
              Buy credits to post jobs, and see every purchase in one place.
            </p>
          </div>

          {/* Balance hero */}
          <section className="bp-hero">
            <div aria-hidden className="bp-hero-c1" />
            <div aria-hidden className="bp-hero-c2" />

            <div className="bp-hero-top">
              <div>
                <p className="bp-hero-label">Available balance</p>
                <p className="bp-hero-bal">
                  <span className="bp-hero-num">
                    {loading ? "…" : balance}
                  </span>
                  <span className="bp-hero-unit">credits</span>
                </p>
              </div>
              <div className="bp-hero-ico">
                <Zap size={28} strokeWidth={2.2} />
              </div>
            </div>

            <div className="bp-hero-chips">
              <span className="bp-hero-chip">
                <Zap size={15} strokeWidth={2.4} />
                1 credit = 1 active job posting for 30 days
              </span>
              <span className="bp-hero-chip">
                <CalendarDays size={15} strokeWidth={2.4} />
                Credits are valid for 12 months
              </span>
            </div>
          </section>

          {error && (
            <div
              role="alert"
              className="bp-err"
            >
              <AlertTriangle size={17} strokeWidth={2.2} />
              <p className="bp-err-txt">{error}</p>
              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss"
                className="bp-err-x"
              >
                <X size={16} strokeWidth={2.4} />
              </button>
            </div>
          )}

          {/* Credit packs */}
          <div className="bp-sh">
            <h3>Choose a credit pack</h3>
            <p>The more you buy, the less each credit costs.</p>
          </div>

          <div className="bp-packs">
            {PACKS.map((pack) => {
              const isPurchasing = purchasingId === pack.id;
              const popular = Boolean(pack.badge);
              const saving = savingPct(pack);

              return (
                <div
                  key={pack.id}
                  className={`an-card bp-pack${popular ? " is-pop" : ""}`}
                >
                  {pack.badge && (
                    <span className="bp-badge">
                      {pack.badge}
                    </span>
                  )}

                  <div className="bp-pack-top">
                    <p className="bp-pack-label">{pack.label}</p>
                    {saving > 0 && (
                      <span className="bp-save">
                        Save {saving}%
                      </span>
                    )}
                  </div>

                  <p className="bp-pack-cr">
                    {pack.credits}{" "}
                    <span>credits</span>
                  </p>
                  <p className="bp-pack-price">
                    ₹{pack.price.toLocaleString("en-IN")}
                  </p>
                  <p className="bp-pack-per">
                    About ₹{Math.round(perCredit(pack)).toLocaleString("en-IN")} per credit
                  </p>

                  <ul className="bp-feats">
                    <li>
                      <Check size={16} strokeWidth={3} />
                      {pack.credits} job postings
                    </li>
                    <li>
                      <Check size={16} strokeWidth={3} />
                      Each live for 30 days
                    </li>
                    <li>
                      <Check size={16} strokeWidth={3} />
                      Valid for 12 months
                    </li>
                  </ul>

                  <button
                    type="button"
                    onClick={() => handleBuy(pack.id)}
                    disabled={isPurchasing || purchasingId !== null}
                    className={`an-btn ${
                      popular
                        ? "an-btn-primary"
                        : "an-btn-outline"
                    } bp-buy`}
                  >
                    {isPurchasing ? (
                      <>
                        <Loader2 size={17} strokeWidth={2.4} className="bp-spin" />
                        Processing…
                      </>
                    ) : (
                      <>
                        <CreditCard size={17} strokeWidth={2.2} />
                        Buy credits
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <p className="bp-secure">
            <Lock size={14} strokeWidth={2.2} />
            Secure payment powered by Razorpay
          </p>

          {/* Transaction history */}
          <section className="an-card bp-hist">
            <div className="bp-hist-head">
              <div className="bp-hist-ico">
                <Receipt size={19} strokeWidth={2.2} />
              </div>
              <div>
                <h3 className="bp-hist-title">Purchase history</h3>
                <p className="bp-hist-sub">Every credit purchase on your account</p>
              </div>
            </div>

            {loading ? (
              <div className="bp-rows">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="bp-row bp-row-sk">
                    <div className="bp-sk bp-sk-tile" />
                    <div className="bp-sk-lines">
                      <div className="bp-sk bp-sk-a" />
                      <div className="bp-sk bp-sk-b" />
                    </div>
                    <div className="bp-sk bp-sk-pill" />
                  </div>
                ))}
              </div>
            ) : transactions.length === 0 ? (
              <div className="bp-empty">
                <div className="bp-empty-ico">
                  <Receipt size={24} strokeWidth={2} />
                </div>
                <p className="bp-empty-title">No purchases yet</p>
                <p className="bp-empty-sub">
                  Your free 5 credits are ready to use.
                </p>
              </div>
            ) : (
              <div className="bp-rows">
                {transactions.map((tx) => {
                  const { tile, Icon } = STATUS_MAP[tx.status] ?? STATUS_MAP.created;
                  return (
                    <div
                      key={tx.id}
                      className="bp-row"
                    >
                      <div
                        className={`bp-tile ${tile}`}
                      >
                        <Icon size={20} strokeWidth={2.2} />
                      </div>
                      <div className="bp-row-txt">
                        <p className="bp-row-cr">{tx.credits} credits</p>
                        <p className="bp-row-date">
                          {new Date(tx.created_at).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                      <div className="bp-row-end">
                        <span className="bp-row-amt">
                          ₹{(tx.amount_paise / 100).toLocaleString("en-IN")}
                        </span>
                        <StatusPill status={tx.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}