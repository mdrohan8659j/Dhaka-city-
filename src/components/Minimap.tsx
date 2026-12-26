import { useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { LANDMARKS, ROADS, WATER_BODIES } from '../game/worldData';
import { HudSnapshot, LanguageCode } from '../game/types';

interface MinimapProps {
  hud: HudSnapshot;
  lang: LanguageCode;
  onFastTravel: (x: number, z: number) => void;
}

export function Minimap({ hud, lang, onFastTravel }: MinimapProps) {
  const [expanded, setExpanded] = useState(false);

  // Convert world coordinates (X: -360..360, Z: -480..480) to minimap viewBox space
  const viewHalf = 145;
  const cx = hud.playerX;
  const cz = hud.playerZ;

  return (
    <>
      <div className="pointer-events-auto flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label="Open full Dhaka City map"
          className="relative w-32 h-32 md:w-36 md:h-36 overflow-hidden rounded-sm border border-amber-500/40 bg-[#0d151e]/88 shadow-lg cursor-pointer group"
        >
          <svg
            viewBox={`${cx - viewHalf} ${cz - viewHalf} ${viewHalf * 2} ${viewHalf * 2}`}
            className="w-full h-full"
          >
            <rect x={-900} y={-900} width={1800} height={1800} fill="#142029" />
            {/* Water bodies */}
            {WATER_BODIES.map((w) => (
              <rect
                key={w.id}
                x={w.x - w.width / 2}
                y={w.z - w.depth / 2}
                width={w.width}
                height={w.depth}
                fill="#1d5f78"
              />
            ))}
            {/* Real Dhaka road network */}
            {ROADS.map((r) => (
              <line
                key={r.id}
                x1={r.x1}
                y1={r.z1}
                x2={r.x2}
                y2={r.z2}
                stroke={r.elevated ? '#f59e0b' : '#4a5568'}
                strokeWidth={Math.max(8, r.width * 0.8)}
                strokeLinecap="round"
              />
            ))}
            {/* Nearby traffic dots */}
            {hud.nearbyVehicleDots.map((d, i) => (
              <circle key={i} cx={d.x} cy={d.z} r={4.5} fill="#94a3b8" />
            ))}
            {/* Mission beacon */}
            {hud.activeMission && (
              <g>
                <circle
                  cx={hud.activeMission.targetX}
                  cy={hud.activeMission.targetZ}
                  r={14}
                  fill="rgba(245,158,11,0.35)"
                  stroke="#f59e0b"
                  strokeWidth={3}
                />
                <circle cx={hud.activeMission.targetX} cy={hud.activeMission.targetZ} r={5} fill="#fbbf24" />
              </g>
            )}
            {/* Player heading arrow */}
            <g transform={`translate(${hud.playerX}, ${hud.playerZ}) rotate(${-hud.minimapHeadingDeg})`}>
              <polygon points="0,12 -8,-9 0,-4 8,-9" fill="#f8fafc" stroke="#0b1016" strokeWidth={2} />
            </g>
          </svg>
          <span className="absolute bottom-1 right-1.5 text-[10px] font-mono-num text-amber-300/90 tracking-wider">
            MAP
          </span>
        </button>

        {/* Unboxed district name */}
        <div className="px-0.5 leading-tight hud-text-shadow">
          <div className="text-xs font-semibold text-stone-100 tracking-wide whitespace-nowrap">
            {lang === 'bn' ? hud.districtBn : hud.districtEn}
          </div>
          {hud.activeMission && (
            <div className="text-[11px] font-mono-num text-amber-400">
              {hud.missionDistanceM} m · {lang === 'bn' ? 'মিশন' : 'WAYPOINT'}
            </div>
          )}
        </div>
      </div>

      {/* Expandable Full Dhaka City Map Modal with Fast Travel */}
      {expanded && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-4xl bg-[#0e1620] border border-white/15 rounded-sm overflow-hidden flex flex-col md:flex-row max-h-[88vh]">
            <div className="relative flex-1 bg-[#111a24] aspect-[4/3] md:aspect-auto">
              <svg viewBox="-350 -480 700 960" className="w-full h-full">
                <rect x={-420} y={-520} width={840} height={1060} fill="#142029" />
                {WATER_BODIES.map((w) => (
                  <rect
                    key={w.id}
                    x={w.x - w.width / 2}
                    y={w.z - w.depth / 2}
                    width={w.width}
                    height={w.depth}
                    fill="#1b5e78"
                  />
                ))}
                {ROADS.map((r) => (
                  <line
                    key={r.id}
                    x1={r.x1}
                    y1={r.z1}
                    x2={r.x2}
                    y2={r.z2}
                    stroke={r.elevated ? '#f59e0b' : '#526071'}
                    strokeWidth={r.width * 0.7}
                    strokeLinecap="round"
                  />
                ))}
                {LANDMARKS.map((lm) => (
                  <g
                    key={lm.id}
                    className="cursor-pointer"
                    onClick={() => {
                      onFastTravel(lm.x, lm.z);
                      setExpanded(false);
                    }}
                  >
                    <circle cx={lm.x} cy={lm.z} r={9} fill={lm.color} stroke="#0b1016" strokeWidth={2.5} />
                    <text
                      x={lm.x + 12}
                      y={lm.z + 4}
                      fontSize={16}
                      fill="#f1f5f9"
                      fontWeight={600}
                    >
                      {lang === 'bn' ? lm.districtBn : lm.districtEn}
                    </text>
                  </g>
                ))}
                {hud.activeMission && (
                  <circle
                    cx={hud.activeMission.targetX}
                    cy={hud.activeMission.targetZ}
                    r={18}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth={5}
                  />
                )}
                <circle cx={hud.playerX} cy={hud.playerZ} r={11} fill="#ffffff" stroke="#ef4444" strokeWidth={4} />
              </svg>
            </div>
            <div className="w-full md:w-64 border-t md:border-t-0 md:border-l border-white/10 p-4 flex flex-col max-h-[42vh] md:max-h-[88vh]">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-xl tracking-wide text-amber-400">
                  {lang === 'bn' ? 'ঢাকা শহর মানচিত্র' : 'DHAKA CITY MAP'}
                </h2>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label="Close map"
                  className="p-1.5 text-stone-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-xs text-stone-400 mb-3">
                {lang === 'bn' ? 'যেকোনো এলাকায় দ্রুত যেতে ক্লিক করুন:' : 'Select a district to travel there:'}
              </p>
              <div className="overflow-y-auto space-y-1 pr-1 flex-1">
                {LANDMARKS.map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      onFastTravel(lm.x, lm.z);
                      setExpanded(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 text-left text-xs text-stone-200 hover:bg-white/10 rounded-sm cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    <span className="truncate">{lang === 'bn' ? lm.nameBn : lm.nameEn}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
