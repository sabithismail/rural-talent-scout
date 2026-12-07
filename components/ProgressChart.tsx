"use client";
import { useI18n } from "@/lib/i18n";
import type { Submission } from "@/lib/types";

/** Score history per sport: a plain SVG line, oldest to newest. Needs 2+ scored attempts. */
export default function ProgressChart({ rows }: { rows: Submission[] }) {
  const { t, sport } = useI18n();
  const bySport = new Map<string, Submission[]>();
  for (const r of rows) {
    if (r.status !== "scored" || r.score == null || !r.sports) continue;
    const k = r.sports.slug;
    bySport.set(k, [...(bySport.get(k) ?? []), r]);
  }
  const groups = [...bySport.entries()]
    .map(([slug, rs]) => ({ slug, rs: [...rs].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at)) }))
    .filter((g) => g.rs.length >= 2);
  if (groups.length === 0) return null;

  const W = 320, H = 120, PX = 26, PY = 14;
  return (
    <div className="card">
      <h2>{t("progressTitle")}</h2>
      {groups.map(({ slug, rs }) => {
        const pts = rs.map((r, i) => ({
          x: PX + (i * (W - PX * 2)) / (rs.length - 1),
          y: PY + (1 - Math.min(100, Math.max(0, r.score ?? 0)) / 100) * (H - PY * 2),
          s: Math.round(r.score ?? 0),
        }));
        const first = pts[0].s, last = pts[pts.length - 1].s, diff = last - first;
        const name = sport(slug, rs[0].sports?.name ?? slug);
        return (
          <div key={slug} style={{ marginBottom: 16 }}>
            <div className="row">
              <strong>{name}</strong>
              <span className="muted">
                {diff === 0 ? t("progressSame") : (diff > 0 ? "+" : "") + diff + " " + t("progressPoints")}
              </span>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
              aria-label={`${name}: ${pts.map((p) => p.s).join(", ")}`} style={{ maxWidth: 420, display: "block" }}>
              {[0, 50, 100].map((v) => {
                const y = PY + (1 - v / 100) * (H - PY * 2);
                return (
                  <g key={v}>
                    <line x1={PX} x2={W - PX} y1={y} y2={y} stroke="#111" strokeOpacity="0.14" />
                    <text x={PX - 6} y={y + 4} fontSize="10" textAnchor="end" fill="#5E574B">{v}</text>
                  </g>
                );
              })}
              <polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#D9541E" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
              {pts.map((p, i) => (
                <g key={i}>
                  <circle cx={p.x} cy={p.y} r="4.5" fill="#F3EEE3" stroke="#D9541E" strokeWidth="2.5" />
                  <text x={p.x} y={p.y - 9} fontSize="11" fontWeight="700" textAnchor="middle" fill="#111">{p.s}</text>
                </g>
              ))}
            </svg>
          </div>
        );
      })}
    </div>
  );
}
