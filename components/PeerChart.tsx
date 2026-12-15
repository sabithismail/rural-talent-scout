"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";
import type { Submission } from "@/lib/types";

type Peer = { ok: boolean; total: number; mine: number | null; below_pct: number; buckets: number[] | null };

/** Bar chart of the player's group (same sport, gender, age band) with their own best score marked. Counts only, no names. */
export default function PeerChart({ rows }: { rows: Submission[] }) {
  const { t, sport } = useI18n();
  const best = new Map<number, { slug: string; name: string }>();
  for (const r of rows) if (r.status === "scored" && r.score != null && r.sports) best.set(r.sport_id, { slug: r.sports.slug, name: r.sports.name });
  const ids = [...best.keys()];
  const [pick, setPick] = useState<number | null>(null);
  const [data, setData] = useState<Peer | null>(null);
  const [busy, setBusy] = useState(false);
  const active = pick ?? ids[0] ?? null;

  useEffect(() => {
    if (active == null) return;
    let live = true;
    setBusy(true);
    supabase.rpc("peer_compare", { p_sport: active }).then(({ data: d, error }) => {
      if (!live) return;
      setData(!error && Array.isArray(d) && d[0] ? (d[0] as Peer) : null);
      setBusy(false);
    });
    return () => { live = false; };
  }, [active]);

  if (ids.length === 0 || active == null) return null;
  const W = 320, H = 130, PX = 12, PY = 22, bw = (W - PX * 2) / 10;
  const bk = data?.buckets ?? [];
  const max = Math.max(1, ...bk);
  const mineBin = data?.mine != null ? Math.min(9, Math.floor(data.mine / 10)) : -1;

  return (
    <div className="card">
      <h2>{t("peerTitle")}</h2>
      {ids.length > 1 && (
        <select value={active} onChange={(e) => setPick(+e.target.value)} aria-label={t("peerTitle")}>
          {ids.map((id) => <option key={id} value={id}>{sport(best.get(id)!.slug, best.get(id)!.name)}</option>)}
        </select>
      )}
      {busy && <p className="muted">…</p>}
      {!busy && data && !data.ok && <p className="muted">{t("peerNotEnough")}</p>}
      {!busy && data?.ok && (
        <>
          <p><strong>{t("peerAhead").replace("{n}", String(data.below_pct))}</strong> <span className="muted">{t("peerOf").replace("{n}", String(data.total))}</span></p>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" style={{ maxWidth: 420, display: "block" }}
            aria-label={`${t("peerTitle")}: ${bk.join(", ")}`}>
            {bk.map((c, i) => {
              const h = (c / max) * (H - PY - 22);
              const x = PX + i * bw;
              return (
                <g key={i}>
                  <rect x={x + 2} y={H - 22 - h} width={bw - 4} height={Math.max(h, 1)} rx="2" fill={i === mineBin ? "#D9541E" : "#1F3A5F"} fillOpacity={i === mineBin ? 1 : 0.35} />
                  <text x={x + bw / 2} y={H - 8} fontSize="9" textAnchor="middle" fill="#5E574B">{i * 10}</text>
                  {i === mineBin && <text x={x + bw / 2} y={H - 22 - h - 5} fontSize="10" fontWeight="700" textAnchor="middle" fill="#D9541E">{t("peerYou")} {Math.round(data.mine ?? 0)}</text>}
                </g>
              );
            })}
          </svg>
          <p className="muted" style={{ fontSize: 13 }}>{t("peerNote")}</p>
        </>
      )}
    </div>
  );
}
