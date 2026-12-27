"use client";

import { useState, useRef, useCallback } from "react";

// ─────────────────────────────────────────────
// FE-011 · ProfilePhotoUpload
//
// Usage:
//   <ProfilePhotoUpload
//     currentUrl={user.avatarUrl}
//     onUploadComplete={(url) => updateProfile({ avatarUrl: url })}
//   />
//
// Supabase upload wiring:
//   Replace the TODO block in handleSave with your actual upload call.
//   The component hands you a `croppedBlob` ready to upload.
// ─────────────────────────────────────────────

interface ProfilePhotoUploadProps {
  currentUrl?: string | null;
  onUploadComplete?: (publicUrl: string) => void;
  onError?: (msg: string) => void;
}

const MAX_MB = 2;
const MAX_BYTES = MAX_MB * 1024 * 1024;
const CANVAS_SIZE = 300; // output square px

export default function ProfilePhotoUpload({
  currentUrl,
  onUploadComplete,
  onError,
}: ProfilePhotoUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [preview, setPreview] = useState<string | null>(currentUrl ?? null);
  const [rawSrc, setRawSrc] = useState<string | null>(null);

  // crop state: offset + scale of the image inside the 300×300 frame
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const dragStart = useRef<{ mx: number; my: number; ox: number; oy: number } | null>(null);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // ── File selection ──────────────────────────

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setSaved(false);

    if (!["image/jpeg", "image/png"].includes(file.type)) {
      const msg = "Only JPG and PNG files are allowed.";
      setError(msg);
      onError?.(msg);
      return;
    }
    if (file.size > MAX_BYTES) {
      const msg = `File must be under ${MAX_MB}MB.`;
      setError(msg);
      onError?.(msg);
      return;
    }

    const url = URL.createObjectURL(file);
    setRawSrc(url);
    setOffset({ x: 0, y: 0 });
    setScale(1);
    setPreview(null);
  };

  // ── Drag to reposition ───────────────────────

  const handleMouseDown = (e: React.MouseEvent) => {
    dragStart.current = { mx: e.clientX, my: e.clientY, ox: offset.x, oy: offset.y };
  };

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragStart.current) return;
      setOffset({
        x: dragStart.current.ox + (e.clientX - dragStart.current.mx),
        y: dragStart.current.oy + (e.clientY - dragStart.current.my),
      });
    },
    []
  );

  const stopDrag = () => { dragStart.current = null; };

  // ── Save / upload ────────────────────────────

  const handleSave = async () => {
    if (!rawSrc || !canvasRef.current || !imgRef.current) return;

    setUploading(true);
    setError(null);

    try {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not available");

      const img = imgRef.current;
      const naturalW = img.naturalWidth;
      const naturalH = img.naturalHeight;

      // Compute displayed image size (same logic as CSS)
      const displayedW = naturalW * scale;
      const displayedH = naturalH * scale;

      // Map canvas pixels back to natural image coordinates
      const scaleX = naturalW / displayedW;
      const scaleY = naturalH / displayedH;

      const srcX = (-offset.x) * scaleX;
      const srcY = (-offset.y) * scaleY;
      const srcSize = CANVAS_SIZE * scaleX;

      canvas.width = CANVAS_SIZE;
      canvas.height = CANVAS_SIZE;
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.drawImage(img, srcX, srcY, srcSize, srcSize, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Failed to create blob"))),
          "image/jpeg",
          0.92
        );
      });

      // ── TODO: replace with Supabase Storage upload ──────────────────────
      // import { createClient } from "@/lib/supabase";
      // const supabase = createClient();
      // const fileName = `avatars/${Date.now()}.jpg`;
      // const { error: uploadError } = await supabase.storage
      //   .from("profiles")
      //   .upload(fileName, blob, { contentType: "image/jpeg", upsert: true });
      // if (uploadError) throw uploadError;
      // const { data } = supabase.storage.from("profiles").getPublicUrl(fileName);
      // const publicUrl = data.publicUrl;
      // onUploadComplete?.(publicUrl);
      // ───────────────────────────────────────────────────────────────────

      // Mock: show cropped result locally
      const localUrl = URL.createObjectURL(blob);
      setPreview(localUrl);
      setRawSrc(null);
      setSaved(true);
      onUploadComplete?.(localUrl); // replace with publicUrl from Supabase
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(msg);
      onError?.(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleCancel = () => {
    setRawSrc(null);
    setError(null);
    setSaved(false);
  };

  const inCropMode = !!rawSrc;

  return (
    <>
      {/* Looks for the photo upload. Colours and font come from the Antyl UI kit,
          with fallbacks. Class names start with "ppu-" so they never clash. */}
      <style>{`
        .ppu-wrap, .ppu-wrap * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
        .ppu-wrap { display: flex; flex-direction: column; align-items: center; gap: 14px; color: var(--ink, #1A1A1A); }
        .ppu-wrap p { margin: 0; }

        /* ── Avatar ── */
        .ppu-avatar {
          position: relative; display: grid; place-items: center; flex-shrink: 0;
          width: 104px; height: 104px; border-radius: 50%; overflow: hidden; cursor: pointer;
          background: var(--gray1, #F8F5F0);
          border: 2px dashed #D9D1C7;
          -webkit-tap-highlight-color: transparent;
          transition: border-color .2s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
          animation: ppuPop .45s var(--ease, cubic-bezier(.22, 1, .36, 1)) backwards;
        }
        .ppu-avatar:active { transform: scale(.97); }
        /* With a photo: a clean white ring instead of the dashed one */
        .ppu-avatar:has(> img) {
          border: 3px solid #fff;
          box-shadow: 0 0 0 1px var(--gray2, #E8E4DF), 0 12px 26px -14px rgba(17,17,26,.45);
        }
        .ppu-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .ppu-avatar .ppu-overlay {
          position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
          border-radius: 50%; background: rgba(26,20,16,.45);
          opacity: 0; transition: opacity .2s ease;
        }
        .ppu-overlay svg { width: 20px; height: 20px; }

        .ppu-change {
          display: inline-flex; align-items: center; justify-content: center; height: 40px; padding: 0 18px;
          border: none; border-radius: 999px; background: #FFF1EC; color: #B8401C;
          font-size: 15px; font-weight: 700; cursor: pointer; -webkit-tap-highlight-color: transparent;
          transition: background .18s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .ppu-change:active { transform: scale(.97); }
        .ppu-change:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

        .ppu-saved {
          display: inline-flex; align-items: center; height: 40px; padding: 0 16px; border-radius: 999px;
          background: #E7F8F0; color: #047857; font-size: 15px; font-weight: 700;
          animation: ppuPop .4s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }

        .ppu-hint { font-size: 14px; line-height: 1.5; text-align: center; color: var(--gray4, #6B6560); }

        .ppu-error {
          max-width: 300px; padding: 9px 14px; border-radius: 14px; background: #FCEDEA; color: #C2412D;
          font-size: 14px; font-weight: 600; line-height: 1.4; text-align: center;
          animation: ppuIn .3s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }

        /* ── Crop frame (stays 300 × 300 so the saved crop matches what you see) ── */
        .ppu-crop {
          position: relative; width: 300px; height: 300px; flex-shrink: 0; border-radius: 22px; overflow: hidden;
          background: #1A1A1A; cursor: grab; user-select: none; -webkit-user-select: none;
          box-shadow: 0 0 0 1px rgba(17,17,26,.06), 0 18px 40px -18px rgba(17,17,26,.55);
          animation: ppuIn .35s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .ppu-crop:active { cursor: grabbing; }
        .ppu-crop img { position: absolute; transform-origin: top left; }
        .ppu-grid {
          position: absolute; inset: 0; pointer-events: none;
          background-image:
            linear-gradient(rgba(255,255,255,.15) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,.15) 1px, transparent 1px);
          background-size: 100px 100px;
        }
        .ppu-guide {
          position: absolute; inset: 0; pointer-events: none; border-radius: 50%;
          box-shadow: 0 0 0 300px rgba(0,0,0,.5), inset 0 0 0 2px rgba(255,255,255,.75);
        }

        /* ── Zoom slider ── */
        .ppu-zoom { display: flex; align-items: center; gap: 12px; width: 300px; max-width: 100%; }
        .ppu-zoom-ico { display: grid; place-items: center; flex-shrink: 0; color: var(--gray4, #6B6560); }
        /* Shown the right way round: smaller "zoom out" on the left, bigger "zoom in" on the right */
        .ppu-zoom-ico:first-child { order: 3; }
        .ppu-zoom-ico:first-child svg { width: 17px; height: 17px; }
        .ppu-zoom-ico:last-child { order: -1; }
        .ppu-zoom-ico:last-child svg { width: 14px; height: 14px; }
        .ppu-slider {
          --t: 22px; flex: 1; min-width: 0; height: 28px; margin: 0; padding: 0; background: transparent;
          -webkit-appearance: none; appearance: none; outline: none; cursor: pointer; touch-action: pan-y;
        }
        .ppu-slider::-webkit-slider-runnable-track {
          height: 6px; border-radius: 999px;
          background: linear-gradient(90deg,
            var(--coral, #FF6B4D) calc(var(--t) / 2 + (100% - var(--t)) * (var(--val) - 1) / 2),
            #EDE7E0 calc(var(--t) / 2 + (100% - var(--t)) * (var(--val) - 1) / 2));
        }
        .ppu-slider::-moz-range-track {
          height: 6px; border-radius: 999px;
          background: linear-gradient(90deg,
            var(--coral, #FF6B4D) calc(var(--t) / 2 + (100% - var(--t)) * (var(--val) - 1) / 2),
            #EDE7E0 calc(var(--t) / 2 + (100% - var(--t)) * (var(--val) - 1) / 2));
        }
        .ppu-slider::-webkit-slider-thumb {
          -webkit-appearance: none; appearance: none; width: var(--t); height: var(--t); margin-top: calc((6px - var(--t)) / 2);
          border: 0; border-radius: 50%; background: radial-gradient(circle, var(--coral, #FF6B4D) 0 3.5px, #fff 4px);
          box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 3px 10px -2px rgba(17,17,26,.3); cursor: pointer;
          transition: transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1));
        }
        .ppu-slider::-moz-range-thumb {
          width: var(--t); height: var(--t); border: 0; border-radius: 50%; background: radial-gradient(circle, var(--coral, #FF6B4D) 0 3.5px, #fff 4px);
          box-shadow: 0 0 0 1px rgba(17,17,26,.08), 0 3px 10px -2px rgba(17,17,26,.3); cursor: pointer;
        }
        .ppu-slider:active::-webkit-slider-thumb { transform: scale(1.12); }
        .ppu-slider:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--coral, #FF6B4D); }

        /* ── Action buttons ── */
        .ppu-actions { display: flex; gap: 10px; width: 300px; max-width: 100%; }

        .ppu-cancel, .ppu-save {
          height: 50px; border: none; border-radius: 999px; cursor: pointer;
          font-size: 15.5px; font-weight: 700; letter-spacing: -.01em; -webkit-tap-highlight-color: transparent;
          transition: background .18s ease, transform .18s var(--ease, cubic-bezier(.22, 1, .36, 1)), opacity .18s ease;
        }
        .ppu-cancel:active, .ppu-save:active:not(:disabled) { transform: scale(.97); }
        .ppu-cancel:focus-visible, .ppu-save:focus-visible { outline: 2px solid var(--coral, #FF6B4D); outline-offset: 3px; }

        .ppu-cancel {
          flex: 1; background: var(--gray1, #F8F5F0); color: var(--ink, #1A1A1A);
          box-shadow: inset 0 0 0 1px var(--gray2, #E8E4DF);
        }

        .ppu-save {
          flex: 2; display: flex; align-items: center; justify-content: center; gap: 8px;
          background: var(--coral, #FF6B4D); color: #fff; box-shadow: 0 10px 22px -10px rgba(229,84,47,.8);
        }
        .ppu-save:disabled { opacity: .85; cursor: default; }

        .ppu-spin {
          width: 18px; height: 18px; border-radius: 50%;
          border: 2px solid rgba(255,255,255,.4); border-top-color: #fff;
          animation: ppuSpin .7s linear infinite;
        }

        @keyframes ppuSpin { to { transform: rotate(360deg); } }
        @keyframes ppuIn { from { opacity: 0; transform: translateY(8px); } }
        @keyframes ppuPop { 0% { opacity: 0; transform: scale(.9); } 100% { opacity: 1; transform: scale(1); } }

        @media (hover: hover) {
          .ppu-avatar:hover { border-color: var(--coral, #FF6B4D); }
          .ppu-avatar:hover .ppu-overlay { opacity: 1; }
          .ppu-change:hover { background: #FFE6DC; }
          .ppu-cancel:hover { background: #F1ECE6; }
          .ppu-save:not(:disabled):hover { background: var(--coral-d, #E5542F); }
        }
        /* Touch screens have no hover: show a small camera band at the bottom of the circle */
        @media (hover: none) {
          .ppu-avatar .ppu-overlay { inset: auto 0 0 0; height: 32%; border-radius: 0; opacity: 1; background: rgba(26,20,16,.42); }
          .ppu-overlay svg { width: 15px; height: 15px; }
        }
        /* Small phones: show the crop frame a little smaller (the saved photo is the same) */
        @media (max-width: 380px) {
          .ppu-crop { zoom: .86; }
          .ppu-zoom, .ppu-actions { width: 258px; }
        }
        @media (max-width: 340px) {
          .ppu-crop { zoom: .8; }
          .ppu-zoom, .ppu-actions { width: 240px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ppu-wrap, .ppu-wrap * { animation: none !important; transition: none !important; }
          .ppu-spin { animation: ppuSpin 1.4s linear infinite !important; }
        }
      `}</style>

      {/* Hidden canvas for crop rendering */}
      <canvas ref={canvasRef} style={{ display: "none" }} />

      <div className="ppu-wrap">
        {inCropMode ? (
          <>
            {/* Crop frame */}
            <div
              className="ppu-crop"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={stopDrag}
              onMouseLeave={stopDrag}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={rawSrc!}
                alt="crop preview"
                style={{
                  transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
                  transformOrigin: "top left",
                  maxWidth: "none",
                  width: CANVAS_SIZE,
                }}
                draggable={false}
              />
              <div className="ppu-grid" />
              <div className="ppu-guide" />
            </div>

            {/* Zoom */}
            <div className="ppu-zoom">
              <span className="ppu-zoom-ico">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                  <line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>
                </svg>
              </span>
              <input
                type="range" min="1" max="3" step="0.05"
                value={scale}
                className="ppu-slider"
                style={{ "--val": scale } as React.CSSProperties}
                onChange={(e) => setScale(parseFloat(e.target.value))}
              />
              <span className="ppu-zoom-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                  <line x1="8" y1="11" x2="14" y2="11"/>
                </svg>
              </span>
            </div>

            {/* Actions */}
            <div className="ppu-actions">
              <button className="ppu-cancel" onClick={handleCancel} type="button">
                Cancel
              </button>
              <button
                className="ppu-save"
                onClick={handleSave}
                disabled={uploading}
                type="button"
              >
                {uploading ? <span className="ppu-spin" /> : "Save photo"}
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Avatar preview */}
            <div className="ppu-avatar" onClick={() => fileInputRef.current?.click()}>
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Profile photo" />
              ) : (
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#B0A89E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
              )}
              <div className="ppu-overlay">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                  <circle cx="12" cy="13" r="4"/>
                </svg>
              </div>
            </div>

            {saved ? (
              <span className="ppu-saved">✓ Photo saved</span>
            ) : (
              <button
                type="button"
                className="ppu-change"
                onClick={() => fileInputRef.current?.click()}
              >
                {preview ? "Change photo" : "Upload photo"}
              </button>
            )}

            <p className="ppu-hint">JPG or PNG · max {MAX_MB}MB</p>
          </>
        )}

        {error && <p className="ppu-error">{error}</p>}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png"
          style={{ display: "none" }}
          onChange={handleFileChange}
        />
      </div>
    </>
  );
}