import { scoreArtDataUri, SCORE_ART_RATIO, SCORE_ART_RING_CENTER_Y } from "@/lib/scoreArt";

// Looks for the shareable score card. Colours and font come from the Antyl UI
// kit, with fallbacks. No entrance animations on purpose: this card may be
// shared or saved as an image, and it should look complete at every moment.
const SCORE_CARD_CSS = `
  .scv, .scv * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .scv { position: relative; overflow: hidden; padding: 24px 20px 28px; border-radius: 32px; text-align: center; color: var(--ink, #1A1A1A);
    background: linear-gradient(150deg, #FFF3E6 0%, #FFFAF4 52%, #FFF6EC 100%); box-shadow: inset 0 0 0 1px #FBE3D6; isolation: isolate; }
  .scv::before { content: ''; position: absolute; z-index: -1; inset: 0; opacity: .55; pointer-events: none;
    background-image: radial-gradient(rgba(255,107,77,.22) 1.1px, transparent 1.4px); background-size: 16px 16px;
    -webkit-mask-image: radial-gradient(70% 55% at 50% 0%, #000, transparent 80%); mask-image: radial-gradient(70% 55% at 50% 0%, #000, transparent 80%); }
  .scv-tag { display: inline-flex; align-items: center; gap: 12px; min-height: 38px; padding: 0 22px; border-radius: 99px; background: #FCE9DE; box-shadow: inset 0 0 0 1px #F8DCCB; }
  .scv-bar { width: 22px; height: 3px; border-radius: 3px; background: var(--coral, #FF6B4D); }
  .scv-tag-t { font-size: 12.5px; font-weight: 800; letter-spacing: .28em; color: #3D3935; }
  .scv-art { position: relative; width: 100%; margin: 8px auto 0; }
  .scv-art img { position: absolute; inset: 0; width: 100%; height: 100%; }
  .scv-num-wrap { position: absolute; left: 0; display: flex; align-items: center; justify-content: center; width: 100%; }
  .scv-num { font-size: 60px; font-weight: 700; line-height: 1; letter-spacing: -.045em; font-variant-numeric: tabular-nums; color: var(--ink, #1A1A1A); }
  .scv-name { margin-top: 4px; font-size: 30px; font-weight: 700; line-height: 1.15; letter-spacing: -.03em; overflow-wrap: anywhere; }
  .scv-role { display: inline-block; max-width: 100%; margin-top: 12px; padding: 8px 22px; border-radius: 99px; background: #FCE8DC; box-shadow: inset 0 0 0 1px #F8DCCB;
    font-size: 17px; font-weight: 600; line-height: 1.3; color: #5B5550; overflow-wrap: anywhere; }
  @media (min-width: 640px) {
    .scv-num { font-size: 72px; }
  }
`;

export function ScoreCardView({
  score,
  name,
  role,
  artMaxWidth = 360,
}: {
  score: number | string;
  name?: string | null;
  role?: string | null;
  artMaxWidth?: number;
}) {
  return (
    <div className="scv">
      <style>{SCORE_CARD_CSS}</style>
      <div className="scv-tag">
        <span className="scv-bar" />
        <span className="scv-tag-t">ANTYL SCORE</span>
        <span className="scv-bar" />
      </div>

      <div
        className="scv-art"
        style={{ maxWidth: artMaxWidth, aspectRatio: String(SCORE_ART_RATIO) }}
      >
        <img src={scoreArtDataUri()} alt="" />
        <div
          className="scv-num-wrap"
          style={{ top: `${SCORE_ART_RING_CENTER_Y * 100}%`, transform: "translateY(-50%)" }}
        >
          <span className="scv-num">{score}</span>
        </div>
      </div>

      {name && <h1 className="scv-name">{name}</h1>}
      {role && (
        <span className="scv-role">
          {role}
        </span>
      )}
    </div>
  );
}