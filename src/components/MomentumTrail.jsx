/**
 * MomentumTrail — Visual landscape of accumulated focus sessions
 * ───────────────────────────────────────────────────────────────
 * An ever-growing trail that NEVER shrinks. Each completed session
 * adds a terrain tile. Every 5 tiles = a Camp milestone.
 *
 * Psychology:
 *   • Cumulative score > fragile streak (no shame on missed days)
 *   • Endowment effect: "this landscape is MINE"
 *   • Goal-gradient: "only 2 tiles to the next Camp!"
 *   • Variable reward: tile rarity depends on session quality
 */

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { CAMP_INTERVAL, getCampName, getTrailStats } from '../services/trailService';

// ── SVG Tile Shapes ─────────────────────────────────────────────────────────
// Each tile type gets a unique SVG mini-illustration (no <text> nodes!)

function TileSVG({ type, size = 36 }) {
  const s = size;
  const half = s / 2;

  const shapes = {
    meadow: (
      <g>
        <circle cx={half} cy={half + 4} r={12} fill="#6BCB77" opacity={0.3} />
        <path d={`M${half - 6} ${half + 8} Q${half} ${half - 8} ${half + 6} ${half + 8}`} fill="#6BCB77" />
        <path d={`M${half - 3} ${half + 6} Q${half} ${half - 2} ${half + 3} ${half + 6}`} fill="#2D8B4E" />
      </g>
    ),
    forest: (
      <g>
        <polygon points={`${half},${half - 10} ${half - 8},${half + 6} ${half + 8},${half + 6}`} fill="#2D8B4E" />
        <polygon points={`${half},${half - 5} ${half - 6},${half + 3} ${half + 6},${half + 3}`} fill="#6BCB77" />
        <rect x={half - 1.5} y={half + 6} width={3} height={5} fill="#8B6914" rx={1} />
      </g>
    ),
    river: (
      <g>
        <path d={`M${half - 12} ${half} Q${half - 4} ${half - 6} ${half} ${half} Q${half + 4} ${half + 6} ${half + 12} ${half}`} fill="none" stroke="#5BB5E0" strokeWidth={3.5} strokeLinecap="round" />
        <path d={`M${half - 10} ${half + 5} Q${half - 2} ${half - 1} ${half + 4} ${half + 5} Q${half + 8} ${half + 9} ${half + 12} ${half + 5}`} fill="none" stroke="#5BB5E0" strokeWidth={2} strokeLinecap="round" opacity={0.5} />
      </g>
    ),
    bridge: (
      <g>
        <rect x={half - 10} y={half + 2} width={20} height={4} fill="#B8860B" rx={1} />
        <rect x={half - 8} y={half - 4} width={2} height={6} fill="#8B6914" rx={0.5} />
        <rect x={half + 6} y={half - 4} width={2} height={6} fill="#8B6914" rx={0.5} />
        <path d={`M${half - 8} ${half - 4} Q${half} ${half - 12} ${half + 8} ${half - 4}`} fill="none" stroke="#B8860B" strokeWidth={1.5} />
      </g>
    ),
    campfire: (
      <g>
        <ellipse cx={half} cy={half + 8} rx={8} ry={3} fill="#8B6914" opacity={0.4} />
        <path d={`M${half} ${half - 6} Q${half - 5} ${half} ${half - 3} ${half + 6} L${half + 3} ${half + 6} Q${half + 5} ${half} ${half} ${half - 6}`} fill="#FF6B6B" />
        <path d={`M${half} ${half - 2} Q${half - 2} ${half + 1} ${half - 1} ${half + 4} L${half + 1} ${half + 4} Q${half + 2} ${half + 1} ${half} ${half - 2}`} fill="#FFD93D" />
      </g>
    ),
    summit: (
      <g>
        <polygon points={`${half},${half - 10} ${half - 12},${half + 8} ${half + 12},${half + 8}`} fill="#7C6AA0" />
        <polygon points={`${half},${half - 10} ${half - 4},${half - 2} ${half + 4},${half - 2}`} fill="#E8E0F0" />
        <circle cx={half - 5} cy={half + 2} r={1.5} fill="#E8E0F0" opacity={0.6} />
      </g>
    ),
    starfall: (
      <g>
        <circle cx={half} cy={half} r={4} fill="#FFD93D" />
        {[0, 72, 144, 216, 288].map((angle) => {
          const rad = (angle * Math.PI) / 180;
          const x1 = half + Math.cos(rad) * 6;
          const y1 = half + Math.sin(rad) * 6;
          const x2 = half + Math.cos(rad) * 11;
          const y2 = half + Math.sin(rad) * 11;
          return <line key={angle} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFD93D" strokeWidth={1.5} strokeLinecap="round" />;
        })}
      </g>
    ),
    aurora: (
      <g>
        <path d={`M${half - 10} ${half + 4} Q${half - 5} ${half - 10} ${half} ${half - 4} Q${half + 5} ${half + 2} ${half + 10} ${half - 8}`} fill="none" stroke="#9B59B6" strokeWidth={3} strokeLinecap="round" />
        <path d={`M${half - 8} ${half + 6} Q${half - 3} ${half - 6} ${half + 2} ${half} Q${half + 7} ${half + 6} ${half + 10} ${half - 2}`} fill="none" stroke="#5BB5E0" strokeWidth={2} strokeLinecap="round" opacity={0.6} />
        <circle cx={half - 3} cy={half - 6} r={1.5} fill="#FFD93D" opacity={0.8} />
        <circle cx={half + 5} cy={half - 3} r={1} fill="#FFD93D" opacity={0.6} />
      </g>
    ),
  };

  return (
    <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden="true">
      {shapes[type] || shapes.meadow}
    </svg>
  );
}

// ── Camp Flag marker ────────────────────────────────────────────────────────
function CampMarker({ campName, campIndex }) {
  return (
    <motion.div
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="flex flex-col items-center gap-0.5 mx-1"
    >
      <div className="w-8 h-8 rounded-lg bg-coral-500 border-2 border-navy flex items-center justify-center shadow-[0_2px_0_#2D3436]">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 2 L4 14 M4 2 L12 5 L4 8" fill="#FFD93D" stroke="#2D3436" strokeWidth="1" />
        </svg>
      </div>
      <span className="text-[9px] font-bold text-navy-light whitespace-nowrap">
        {campName}
      </span>
    </motion.div>
  );
}

// ── Progress bar toward next camp ───────────────────────────────────────────
function CampProgress({ total, untilNextCamp, nextCampName }) {
  const inCurrentCamp = CAMP_INTERVAL - untilNextCamp;
  const percent = (inCurrentCamp / CAMP_INTERVAL) * 100;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-bold text-navy">
        <span>Next camp: {nextCampName}</span>
        <span className="text-navy-light">{untilNextCamp} tile{untilNextCamp !== 1 ? 's' : ''} away</span>
      </div>
      <div className="h-3 bg-cream border border-navy/20 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="h-full bg-gradient-to-r from-mint to-gold rounded-full"
        />
      </div>
    </div>
  );
}

// ── Main Trail Component ────────────────────────────────────────────────────

export function MomentumTrailCard({ className = '' }) {
  const stats = useMemo(() => getTrailStats(), []);
  const { total, camps, untilNextCamp, nextCampName, tiles, rarestTile } = stats;

  if (total === 0) {
    return (
      <div className={`bg-white border-2 border-navy/15 rounded-2xl p-5 text-center space-y-2 ${className}`}>
        <div className="text-2xl">🏕️</div>
        <div className="text-sm font-bold text-navy">Your Momentum Trail</div>
        <p className="text-xs text-navy-light">
          Complete your first focus session to place your first tile and start building your unique landscape.
        </p>
      </div>
    );
  }

  // Show last 20 tiles + camp markers
  const visibleTiles = tiles.slice(-20);
  const startIndex = Math.max(0, tiles.length - 20);

  return (
    <div className={`bg-white border-2 border-navy rounded-2xl p-4 sm:p-5 space-y-4 shadow-[0_4px_0_#2D3436] ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">🌄</span>
          <span className="text-sm font-black text-navy">Momentum Trail</span>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="bg-mint-light border border-mint text-navy px-2 py-0.5 rounded-full">
            {total} tile{total !== 1 ? 's' : ''}
          </span>
          {camps > 0 && (
            <span className="bg-gold-light border border-gold text-navy px-2 py-0.5 rounded-full">
              {camps} camp{camps !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Trail visualization — horizontal scrolling landscape */}
      <div className="overflow-x-auto no-scrollbar -mx-1 px-1">
        <div className="flex items-end gap-1 min-w-max py-2">
          {/* Trail start marker */}
          <div className="flex flex-col items-center gap-0.5 mr-1">
            <div className="w-6 h-6 rounded-full bg-cream border-2 border-navy/30 flex items-center justify-center text-xs">
              🚩
            </div>
          </div>

          {visibleTiles.map((tile, i) => {
            const globalIndex = startIndex + i + 1;
            const isCampTile = globalIndex % CAMP_INTERVAL === 0;
            const campIdx = globalIndex / CAMP_INTERVAL - 1;
            const isNewest = i === visibleTiles.length - 1;

            return (
              <div key={tile.sessionIndex ?? i} className="flex items-end gap-1">
                <motion.div
                  initial={isNewest ? { scale: 0, rotate: -20 } : false}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={isNewest ? { type: 'spring', stiffness: 300, damping: 15 } : undefined}
                  className="group relative flex flex-col items-center"
                >
                  <div
                    className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center transition-transform group-hover:scale-110 ${
                      isNewest
                        ? 'border-gold bg-gold-light shadow-[0_0_8px_rgba(255,217,61,0.5)]'
                        : 'border-navy/20 bg-cream/80'
                    }`}
                  >
                    <TileSVG type={tile.type} size={32} />
                  </div>
                  {/* Tooltip on hover */}
                  <div className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    <div className="bg-navy text-white text-[10px] font-bold px-2 py-1 rounded-lg whitespace-nowrap shadow-lg">
                      {tile.label}
                    </div>
                  </div>
                </motion.div>

                {/* Camp milestone flag */}
                {isCampTile && (
                  <CampMarker
                    campName={getCampName(campIdx)}
                    campIndex={campIdx}
                  />
                )}
              </div>
            );
          })}

          {/* "Next tile" ghost slot */}
          <div className="flex flex-col items-center gap-0.5 ml-1">
            <div className="w-10 h-10 rounded-xl border-2 border-dashed border-navy/20 flex items-center justify-center">
              <span className="text-navy-light text-xs font-bold">?</span>
            </div>
          </div>
        </div>
      </div>

      {/* Progress toward next camp */}
      <CampProgress total={total} untilNextCamp={untilNextCamp} nextCampName={nextCampName} />

      {/* Rarest tile badge */}
      {rarestTile && total >= 3 && (
        <div className="flex items-center gap-2 text-xs text-navy-light pt-1 border-t border-navy/10">
          <span>Rarest find:</span>
          <span className="inline-flex items-center gap-1 font-bold text-navy bg-cream border border-navy/15 px-2 py-0.5 rounded-full">
            <TileSVG type={rarestTile.type} size={16} />
            {rarestTile.label}
          </span>
        </div>
      )}
    </div>
  );
}

// ── Compact inline trail forge (for FocusSession page) ────────────────────
export function TrailPreview({
  forgePercent = 0,
  singleTabClean = true,
  isPausedByDrift = false,
  isActive = false,
  isInFlow = false,
}) {
  const stats = useMemo(() => getTrailStats(), []);
  const { total, untilNextCamp, nextCampName } = stats;

  const rarityHint = isInFlow
    ? 'Summit / Aurora odds boosted ✨'
    : singleTabClean
    ? 'Single-tab bonus active ✦'
    : 'Steady forge (zero guilt)';

  return (
    <div className="bg-cream/85 border border-navy/15 rounded-2xl px-4 py-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-sm">🌄</span>
          <span className="font-bold text-navy">
            Trail: {total} tile{total !== 1 ? 's' : ''}
          </span>
          <span className="text-navy-muted">·</span>
          <span className="text-navy-light">
            {untilNextCamp} to <span className="font-bold text-navy">{nextCampName}</span>
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full border ${
            isPausedByDrift
              ? 'bg-sky-light border-sky-400/50 text-navy'
              : isInFlow
              ? 'bg-mint-light border-mint text-navy'
              : singleTabClean
              ? 'bg-gold-light border-gold text-navy'
              : 'bg-white border-navy/15 text-navy-light'
          }`}
        >
          {isPausedByDrift ? '⏸ Forge paused away' : rarityHint}
        </span>
      </div>

      {/* Live Tile Forge bar */}
      <div className="space-y-1">
        <div className="h-2 bg-white border border-navy/15 rounded-full overflow-hidden">
          <motion.div
            animate={{ width: `${Math.min(100, Math.max(0, forgePercent))}%` }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className={`h-full rounded-full ${
              isInFlow
                ? 'bg-gradient-to-r from-mint via-gold to-coral-400'
                : 'bg-gradient-to-r from-mint to-gold'
            }`}
          />
        </div>
        {isActive && (
          <div className="flex items-center justify-between text-[11px] font-semibold text-navy-light">
            <span>
              {isInFlow
                ? 'Next tile charged + Flow rarity multiplier active'
                : forgePercent >= 20
                ? 'Past 60s friction! Tile forging in progress'
                : 'Cross 60s to start forging your next tile'}
            </span>
            <span className="font-bold text-navy">{Math.round(forgePercent)}%</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── New tile celebration (shown on CompletionPage) ──────────────────────────
export function NewTileCelebration({ tile, newCamp, campName, trailLength }) {
  if (!tile) return null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 18 }}
      className="bg-gradient-to-br from-gold-light to-cream border-2 border-gold rounded-2xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">🌄</span>
          <span className="text-sm font-black text-navy">Trail Updated!</span>
        </div>
        <span className="text-xs font-bold bg-white border border-navy/20 text-navy px-2 py-0.5 rounded-full">
          Tile #{trailLength}
        </span>
      </div>

      <div className="flex items-center gap-4">
        <motion.div
          initial={{ rotate: -30, scale: 0 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.2 }}
          className="w-16 h-16 rounded-2xl border-2 border-navy bg-white flex items-center justify-center shadow-[0_3px_0_#2D3436]"
        >
          <TileSVG type={tile.type} size={48} />
        </motion.div>

        <div className="space-y-1">
          <div className="text-base font-black text-navy">{tile.label}</div>
          <div className="text-xs text-navy-light">
            Added to your unique landscape. Your trail only grows — never shrinks.
          </div>
        </div>
      </div>

      {newCamp && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-white border-2 border-coral-200 rounded-xl p-3 text-center"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-coral-500">
            🏕️ New Camp Reached!
          </div>
          <div className="text-base font-black text-navy mt-0.5">{campName}</div>
          <div className="text-xs text-navy-light">
            {trailLength} sessions of showing up. That compounds.
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
