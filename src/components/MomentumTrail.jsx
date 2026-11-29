/**
 * MomentumTrail — Animated Mountain Ascent & Cumulative Landscape
 * ───────────────────────────────────────────────────────────────
 * An ever-growing climb that NEVER slides backward. Each completed session
 * moves your climber forward up the ridge and plants a terrain marker.
 * Every 5 sessions plants a named Camp Flag at the summit of that stage.
 *
 * Psychology:
 *   • Cumulative altitude > fragile streak (missed days never knock you down)
 *   • Goal-Gradient Effect: seeing the next Flag right ahead pulls you uphill
 *   • Endowment Effect: your planted flags + tiles stay yours forever
 *   • Variable Reward: Flow / Single-Tab focus unlocks rarer terrain tiles
 */

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { CAMP_INTERVAL, getCampName, getTrailStats } from '../services/trailService';

// ── Mountain ascent waypoints (bottom-left -> summit-right) ─────────────────
const WAYPOINTS = [
  { x: 56, y: 176 },
  { x: 150, y: 150 },
  { x: 244, y: 124 },
  { x: 338, y: 98 },
  { x: 432, y: 72 },
  { x: 530, y: 46 },
];

const CLIMB_PATH_D =
  'M 56 176 Q 104 166 150 150 T 244 124 T 338 98 T 432 72 Q 482 54 530 46';

// Approximate cumulative path fractions for each waypoint (0..5)
const PATH_FRACTIONS = [0, 0.2, 0.4, 0.6, 0.8, 1];

// ── SVG Tile Shapes (no <text> nodes) ───────────────────────────────────────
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

// ── Cute Animated Cyclist SVG (drawn anchored around (0, 0) tires) ───────
function ClimberFigure({ isMoving = true, isResting = false }) {
  return (
    <motion.g
      animate={
        isResting
          ? { y: [0, 1, 0] }
          : isMoving
          ? { y: [0, -2, 0, -1, 0] }
          : { y: [0, -1, 0] }
      }
      transition={{
        duration: isResting ? 2.2 : 0.75,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      transform="rotate(-14)"
    >
      <ellipse cx="0" cy="1" rx="13" ry="2.2" fill="#2D3436" opacity="0.2" />
      <circle cx="-8" cy="-6" r="5.5" fill="none" stroke="#2D3436" strokeWidth="2.2" />
      <circle cx="9" cy="-6" r="5.5" fill="none" stroke="#2D3436" strokeWidth="2.2" />
      <path d="M -8 -6 L -1 -6 L 4 -13 L -3 -13 Z M 4 -13 L 9 -6 M 4 -13 L 6 -16 L 9 -16" fill="none" stroke="#FF5252" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="-7" y="-23" width="4.5" height="6.5" rx="1.8" fill="#FFD93D" stroke="#2D3436" strokeWidth="1.2" />
      <path d="M -3 -15 L 1 -22 L 5 -20 L 0 -14 Z" fill="#4A90D9" stroke="#2D3436" strokeWidth="1.2" />
      <circle cx="3.5" cy="-25" r="3.4" fill="#FFE0C2" stroke="#2D3436" strokeWidth="1.2" />
      <path d="M 0 -26 Q 3.5 -31 7.5 -26 Z" fill="#6BCB77" stroke="#2D3436" strokeWidth="1.2" />
    </motion.g>
  );
}

// ── Checkpoint Flag SVG (anchored around pole base (0, 0)) ─────────────────
function CheckpointFlag({ planted = false, highlight = false, scale = 1 }) {
  return (
    <motion.g
      transform={`scale(${scale})`}
      initial={highlight ? { y: -18, scale: scale * 0.4, opacity: 0 } : false}
      animate={{ y: 0, scale, opacity: 1 }}
      transition={highlight ? { type: 'spring', stiffness: 260, damping: 14, delay: 0.45 } : undefined}
    >
      {/* Pole */}
      <line
        x1="0"
        y1="0"
        x2="0"
        y2="-28"
        stroke="#2D3436"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray={planted ? undefined : '3 2'}
      />
      {/* Pennant */}
      <motion.path
        d="M 1 -27 L 20 -21 L 1 -14 Z"
        fill={planted ? '#FF6B6B' : '#FFFFFF'}
        stroke="#2D3436"
        strokeWidth="1.8"
        strokeLinejoin="round"
        animate={
          planted
            ? {
                d: [
                  'M 1 -27 L 20 -21 L 1 -14 Z',
                  'M 1 -27 L 19 -19 L 1 -14 Z',
                  'M 1 -27 L 20 -21 L 1 -14 Z',
                ],
              }
            : undefined
        }
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      />
      {planted && (
        <circle cx="0" cy="-29" r="2.2" fill="#FFD93D" stroke="#2D3436" strokeWidth="1.2" />
      )}
    </motion.g>
  );
}

// ── Animated Mountain Climb Map (full card SVG scene) ───────────────────────
export function MountainClimbMap({
  total = 0,
  justEarned = false,
  justReachedCamp = false,
}) {
  // Determine which 5-step mountain stage to visualize
  // If user JUST completed step 5/10/15 on CompletionPage, animate 4 -> 5 to celebrate planting the flag!
  const displayAsSummitComplete = justEarned && justReachedCamp && total > 0;
  const stageNumber = displayAsSummitComplete
    ? Math.max(0, Math.floor((total - 1) / CAMP_INTERVAL))
    : Math.floor(total / CAMP_INTERVAL);

  const currentStep = displayAsSummitComplete
    ? CAMP_INTERVAL
    : total % CAMP_INTERVAL;

  const prevStep = justEarned ? Math.max(0, currentStep - 1) : Math.max(0, currentStep - (currentStep > 0 ? 1 : 0));

  const startWp = WAYPOINTS[prevStep];
  const endWp = WAYPOINTS[currentStep];
  const prevFraction = PATH_FRACTIONS[prevStep];
  const currFraction = PATH_FRACTIONS[currentStep];

  const startLabel = stageNumber === 0 ? 'Trailhead' : getCampName(stageNumber - 1);
  const summitLabel = getCampName(stageNumber);
  const stepsRemaining = CAMP_INTERVAL - currentStep;

  return (
    <div className="space-y-2">
      {/* Scenic SVG Mountain Canvas (zero <text> nodes) */}
      <div className="relative rounded-2xl border-2 border-navy/15 overflow-hidden bg-gradient-to-b from-[#E3F0FF] via-[#F2F7FF] to-[#FFF8F0]">
        <svg
          viewBox="0 0 600 210"
          className="w-full h-auto block"
          role="img"
          aria-label={`Mountain climb stage from ${startLabel} toward ${summitLabel}`}
        >
          {/* Warm Sun */}
          <motion.circle
            cx="86"
            cy="42"
            r="20"
            fill="#FFD93D"
            opacity="0.85"
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <circle cx="86" cy="42" r="27" fill="#FFD93D" opacity="0.2" />

          {/* Drifting clouds */}
          <motion.g
            animate={{ x: [0, 14, 0] }}
            transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
            opacity="0.85"
          >
            <ellipse cx="215" cy="46" rx="22" ry="9" fill="#FFFFFF" />
            <ellipse cx="229" cy="42" rx="14" ry="8" fill="#FFFFFF" />
          </motion.g>
          <motion.g
            animate={{ x: [0, -12, 0] }}
            transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
            opacity="0.75"
          >
            <ellipse cx="405" cy="34" rx="20" ry="8" fill="#FFFFFF" />
            <ellipse cx="392" cy="31" rx="12" ry="7" fill="#FFFFFF" />
          </motion.g>

          {/* Far mountain range */}
          <polygon points="0,210 95,120 195,180 310,92 430,170 545,42 600,90 600,210" fill="#D4E2F1" />
          {/* Snow cap on distant summit */}
          <polygon points="545,42 522,68 538,65 552,72 567,62" fill="#FFFFFF" opacity="0.9" />

          {/* Foreground green-cream ridge following the climb */}
          <path
            d="M 0 196 L 56 176 Q 104 166 150 150 T 244 124 T 338 98 T 432 72 Q 482 54 530 46 L 600 66 L 600 210 L 0 210 Z"
            fill="#E8F8E8"
            stroke="#2D3436"
            strokeOpacity="0.18"
            strokeWidth="2"
          />

          {/* Unclimbed dashed trail */}
          <path
            d={CLIMB_PATH_D}
            fill="none"
            stroke="#2D3436"
            strokeOpacity="0.22"
            strokeWidth="4"
            strokeDasharray="7 7"
            strokeLinecap="round"
          />

          {/* Climbed solid path animating uphill */}
          <motion.path
            d={CLIMB_PATH_D}
            fill="none"
            stroke="#FF6B6B"
            strokeWidth="5"
            strokeLinecap="round"
            initial={{ pathLength: prevFraction }}
            animate={{ pathLength: currFraction }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          />

          {/* Base Flag (Start of stage / Previous Camp cleared) */}
          <g transform={`translate(${WAYPOINTS[0].x - 14}, ${WAYPOINTS[0].y})`}>
            <CheckpointFlag planted={stageNumber > 0 || total > 0} scale={0.85} />
          </g>

          {/* Waypoint checkpoints along the ridge (Steps 1..4) */}
          {WAYPOINTS.slice(1, 5).map((wp, idx) => {
            const stepNum = idx + 1;
            const reached = currentStep >= stepNum;
            const newlyPlanted = justEarned && currentStep === stepNum;

            return (
              <g key={stepNum} transform={`translate(${wp.x}, ${wp.y})`}>
                <circle
                  cx="0"
                  cy="0"
                  r={reached ? 6 : 4.5}
                  fill={reached ? '#6BCB77' : '#FFFFFF'}
                  stroke="#2D3436"
                  strokeWidth="2"
                />
                {reached && (
                  <motion.g
                    initial={newlyPlanted ? { scale: 0, y: -12 } : false}
                    animate={{ scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 14, delay: 0.55 }}
                    transform="translate(0, -4)"
                  >
                    <line x1="0" y1="0" x2="0" y2="-14" stroke="#2D3436" strokeWidth="1.6" strokeLinecap="round" />
                    <path d="M 0 -14 L 11 -10 L 0 -6 Z" fill="#FFD93D" stroke="#2D3436" strokeWidth="1.2" />
                  </motion.g>
                )}
              </g>
            );
          })}

          {/* Summit Camp Flag (Step 5 target!) */}
          <g transform={`translate(${WAYPOINTS[5].x + 10}, ${WAYPOINTS[5].y})`}>
            <CheckpointFlag
              planted={displayAsSummitComplete}
              highlight={displayAsSummitComplete}
              scale={1.08}
            />
          </g>
          <circle
            cx={WAYPOINTS[5].x}
            cy={WAYPOINTS[5].y}
            r={displayAsSummitComplete ? 7 : 5.5}
            fill={displayAsSummitComplete ? '#FFD93D' : '#FFF3CD'}
            stroke="#2D3436"
            strokeWidth="2"
          />

          {/* Celebratory sparkles if summit reached */}
          {displayAsSummitComplete && (
            <motion.g
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 1, 0.8], scale: [0.5, 1.15, 1] }}
              transition={{ duration: 0.9, delay: 0.6 }}
            >
              <circle cx="512" cy="22" r="3" fill="#FFD93D" />
              <circle cx="554" cy="18" r="2.5" fill="#FF6B6B" />
              <circle cx="566" cy="36" r="3" fill="#6BCB77" />
              <circle cx="525" cy="14" r="2" fill="#5BB5E0" />
            </motion.g>
          )}

          {/* Animated Climber walking up the mountain */}
          <motion.g
            initial={{ x: startWp.x, y: startWp.y - 2 }}
            animate={{ x: endWp.x, y: endWp.y - 2 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          >
            <ClimberFigure isMoving={justEarned || currentStep > 0} />
          </motion.g>
        </svg>

        {/* Bottom HTML badge strip inside mountain frame */}
        <div className="px-3 py-2 bg-white/85 border-t border-navy/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 text-navy">
            <span>🚩</span>
            <span>{startLabel}</span>
          </span>
          <span className="text-navy-light">
            {displayAsSummitComplete
              ? `Flag planted at ${summitLabel}!`
              : total === 0
              ? 'Take step 1 to start climbing'
              : `Step ${currentStep}/${CAMP_INTERVAL} · ${stepsRemaining} climb${stepsRemaining !== 1 ? 's' : ''} to flag`}
          </span>
          <span className="inline-flex items-center gap-1 text-coral-600">
            <span>🏁</span>
            <span>{summitLabel}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Camp Flag badge for tile strip ──────────────────────────────────────────
function CampMarker({ campName }) {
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
function CampProgress({ untilNextCamp, nextCampName }) {
  const inCurrentCamp = CAMP_INTERVAL - untilNextCamp;
  const percent = (inCurrentCamp / CAMP_INTERVAL) * 100;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-bold text-navy">
        <span>Next Flag Checkpoint: {nextCampName}</span>
        <span className="text-navy-light">{untilNextCamp} sprint{untilNextCamp !== 1 ? 's' : ''} away</span>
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

// ── Main Trail Card (LandingPage & CompletionPage) ──────────────────────────
export function MomentumTrailCard({
  className = '',
  justEarned = false,
  justReachedCamp = false,
  showMountainMap = true,
}) {
  const stats = useMemo(() => getTrailStats(), []);
  const { total, camps, totalPoints, untilNextCamp, nextCampName, tiles, rarestTile } = stats;

  if (total === 0) {
    return (
      <div className={`bg-white border-2 border-navy rounded-2xl p-4 sm:p-5 space-y-3 shadow-[0_4px_0_#2D3436] ${className}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-lg">🚵</span>
            <span className="text-sm font-black text-navy">Your Mountain Ride Journey</span>
          </div>
          <span className="text-xs font-bold bg-cream border border-navy/15 text-navy px-2.5 py-0.5 rounded-full">
            Basecamp awaits
          </span>
        </div>
        {showMountainMap && <MountainClimbMap total={0} />}
        <p className="text-xs text-navy-light text-center">
          Every focus sprint rides your cyclist uphill toward checkpoint flags and earns points. Missing a day never resets your climb.
        </p>
      </div>
    );
  }

  const visibleTiles = tiles.slice(-20);
  const startIndex = Math.max(0, tiles.length - 20);

  return (
    <div className={`bg-white border-2 border-navy rounded-2xl p-4 sm:p-5 space-y-4 shadow-[0_4px_0_#2D3436] ${className}`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">🚵</span>
          <span className="text-sm font-black text-navy">Momentum Ride Journey</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          {totalPoints > 0 && (
            <span className="bg-coral-50 border border-coral-200 text-coral-600 px-2 py-0.5 rounded-full">
              {totalPoints} total pts
            </span>
          )}
          <span className="bg-mint-light border border-mint text-navy px-2 py-0.5 rounded-full">
            {total} ride{total !== 1 ? 's' : ''}
          </span>
          {camps > 0 && (
            <span className="bg-gold-light border border-gold text-navy px-2 py-0.5 rounded-full">
              {camps} flag{camps !== 1 ? 's' : ''} planted
            </span>
          )}
        </div>
      </div>

      {/* Animated Mountain Ascent Map */}
      {showMountainMap && (
        <MountainClimbMap
          total={total}
          justEarned={justEarned}
          justReachedCamp={justReachedCamp}
        />
      )}

      {/* Trail tile collection strip */}
      <div className="overflow-x-auto no-scrollbar -mx-1 px-1">
        <div className="flex items-end gap-1 min-w-max py-1">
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
                  <div className="absolute -top-9 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    <div className="bg-navy text-white text-[10px] font-bold px-2 py-1 rounded-lg whitespace-nowrap shadow-lg">
                      {tile.label}
                    </div>
                  </div>
                </motion.div>

                {isCampTile && <CampMarker campName={getCampName(campIdx)} />}
              </div>
            );
          })}

          <div className="flex flex-col items-center gap-0.5 ml-1">
            <div className="w-10 h-10 rounded-xl border-2 border-dashed border-navy/20 flex items-center justify-center">
              <span className="text-navy-light text-xs font-bold">?</span>
            </div>
          </div>
        </div>
      </div>

      {/* Progress toward next camp */}
      <CampProgress untilNextCamp={untilNextCamp} nextCampName={nextCampName} />

      {/* Rarest tile badge */}
      {rarestTile && total >= 3 && (
        <div className="flex items-center gap-2 text-xs text-navy-light pt-1 border-t border-navy/10">
          <span>Rarest terrain unlocked:</span>
          <span className="inline-flex items-center gap-1 font-bold text-navy bg-cream border border-navy/15 px-2 py-0.5 rounded-full">
            <TileSVG type={rarestTile.type} size={16} />
            {rarestTile.label}
          </span>
        </div>
      )}
    </div>
  );
}

// ── Live Mini Mountain Climb (inside FocusSessionPage) ──────────────────────
export function TrailPreview({
  forgePercent = 0,
  singleTabClean = true,
  isPausedByDrift = false,
  isActive = false,
  isInFlow = false,
}) {
  const stats = useMemo(() => getTrailStats(), []);
  const { total, untilNextCamp, nextCampName } = stats;

  const pct = isInFlow ? 100 : Math.min(100, Math.max(0, forgePercent));
  // Map 0..100% smoothly along a slope from (28, 48) -> (272, 16)
  const climbX = 28 + (pct / 100) * (272 - 28);
  const climbY = 48 - (pct / 100) * (48 - 16);

  const rarityHint = isInFlow
    ? 'Summit ridge! Flow multiplier active ✨'
    : singleTabClean
    ? 'Single-tab climb bonus ✦'
    : 'Steady climb (zero guilt)';

  return (
    <div className="bg-cream/90 border border-navy/15 rounded-2xl px-4 py-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-sm">⛰️</span>
          <span className="font-bold text-navy">
            {total} climb{total !== 1 ? 's' : ''}
          </span>
          <span className="text-navy-muted">·</span>
          <span className="text-navy-light">
            {untilNextCamp} to <span className="font-bold text-navy">🏁 {nextCampName}</span>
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
          {isPausedByDrift ? '⏸ Resting away' : rarityHint}
        </span>
      </div>

      {/* Live mini mountain ridge SVG where the climber walks up to the flag */}
      <div className="rounded-xl bg-gradient-to-b from-[#E3F0FF] to-[#FFF8F0] border border-navy/10 overflow-hidden">
        <svg viewBox="0 0 300 58" className="w-full h-14 block" aria-hidden="true">
          {/* Slope silhouette */}
          <path d="M 0 54 L 28 48 L 272 16 L 300 24 L 300 58 L 0 58 Z" fill="#E8F8E8" />
          {/* Dashed path ahead */}
          <line x1="28" y1="48" x2="272" y2="16" stroke="#2D3436" strokeOpacity="0.2" strokeWidth="2.5" strokeDasharray="4 4" strokeLinecap="round" />
          {/* Climbed solid coral path */}
          <motion.line
            x1="28"
            y1="48"
            animate={{ x2: climbX, y2: climbY }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            stroke="#FF6B6B"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Target flag at right peak */}
          <g transform="translate(274, 16) scale(0.55)">
            <CheckpointFlag planted={pct >= 100} />
          </g>
          {/* Climber moving uphill in real time */}
          <motion.g
            animate={{ x: climbX, y: climbY }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
            <g transform="scale(0.62)">
              <ClimberFigure isMoving={isActive && !isPausedByDrift} isResting={isPausedByDrift} />
            </g>
          </motion.g>
        </svg>
      </div>

      {isActive && (
        <div className="flex items-center justify-between text-[11px] font-semibold text-navy-light">
          <span>
            {isInFlow
              ? 'Reached this sprint peak — riding flow higher!'
              : pct >= 20
              ? 'Past 60s friction! Climbing steadily toward checkpoint'
              : 'Cross the first 60s to gain uphill momentum'}
          </span>
          <span className="font-bold text-navy">{Math.round(pct)}%</span>
        </div>
      )}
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
          <span className="text-lg">🚩</span>
          <span className="text-sm font-black text-navy">Climbed Higher!</span>
        </div>
        <span className="text-xs font-bold bg-white border border-navy/20 text-navy px-2 py-0.5 rounded-full">
          Climb #{trailLength}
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
            Planted on your mountain ridge. Every climb stays yours forever.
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
            🏁 Checkpoint Flag Planted!
          </div>
          <div className="text-base font-black text-navy mt-0.5">{campName}</div>
          <div className="text-xs text-navy-light">
            {trailLength} sessions climbed. Momentum compounds.
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
