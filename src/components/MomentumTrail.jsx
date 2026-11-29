/**
 * MomentumTrail — Digital Bauhaus Cumulative Mountain Climb & Tile Landscape
 * ──────────────────────────────────────────────────────────────────────────────
 * An ever-growing climb that NEVER slides backward. Each completed session
 * moves your cyclist forward up the ridge and plants a terrain marker.
 * Every 5 sessions plants a named Camp Flag at the summit of that stage.
 */

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { CAMP_INTERVAL, getCampName, getTrailStats } from '../services/trailService';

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

const PATH_FRACTIONS = [0, 0.2, 0.4, 0.6, 0.8, 1];

// ── Bauhaus Primary Tile Shapes (no <text> nodes) ───────────────────────────
function TileSVG({ type, size = 36 }) {
  const s = size;
  const half = s / 2;

  const shapes = {
    meadow: (
      <g>
        <circle cx={half} cy={half} r={11} fill="#FACC15" stroke="#000000" strokeWidth={1.5} />
        <path d={`M${half - 6} ${half + 7} Q${half} ${half - 7} ${half + 6} ${half + 7}`} fill="#1D4ED8" stroke="#000000" strokeWidth={1.2} />
      </g>
    ),
    forest: (
      <g>
        <polygon points={`${half},${half - 11} ${half - 9},${half + 7} ${half + 9},${half + 7}`} fill="#1D4ED8" stroke="#000000" strokeWidth={1.5} />
        <polygon points={`${half},${half - 5} ${half - 6},${half + 4} ${half + 6},${half + 4}`} fill="#FACC15" />
        <rect x={half - 1.5} y={half + 7} width={3} height={5} fill="#000000" />
      </g>
    ),
    river: (
      <g>
        <path d={`M${half - 12} ${half - 1} Q${half - 4} ${half - 7} ${half} ${half - 1} Q${half + 4} ${half + 5} ${half + 12} ${half - 1}`} fill="none" stroke="#2563EB" strokeWidth={3.5} strokeLinecap="round" />
        <path d={`M${half - 10} ${half + 5} Q${half - 2} ${half - 1} ${half + 4} ${half + 5} Q${half + 8} ${half + 9} ${half + 12} ${half + 5}`} fill="none" stroke="#E63946" strokeWidth={2.5} strokeLinecap="round" />
      </g>
    ),
    bridge: (
      <g>
        <rect x={half - 10} y={half + 2} width={20} height={4} fill="#000000" rx={1} />
        <rect x={half - 8} y={half - 4} width={2.5} height={6} fill="#E63946" />
        <rect x={half + 5.5} y={half - 4} width={2.5} height={6} fill="#E63946" />
        <path d={`M${half - 8} ${half - 4} Q${half} ${half - 12} ${half + 8} ${half - 4}`} fill="none" stroke="#1D4ED8" strokeWidth={2} />
      </g>
    ),
    campfire: (
      <g>
        <ellipse cx={half} cy={half + 8} rx={8} ry={3} fill="#000000" />
        <path d={`M${half} ${half - 8} Q${half - 6} ${half} ${half - 4} ${half + 6} L${half + 4} ${half + 6} Q${half + 6} ${half} ${half} ${half - 8}`} fill="#E63946" stroke="#000000" strokeWidth={1.2} />
        <path d={`M${half} ${half - 2} Q${half - 3} ${half + 2} ${half - 1.5} ${half + 5} L${half + 1.5} ${half + 5} Q${half + 3} ${half + 2} ${half} ${half - 2}`} fill="#FACC15" />
      </g>
    ),
    summit: (
      <g>
        <polygon points={`${half},${half - 11} ${half - 12},${half + 8} ${half + 12},${half + 8}`} fill="#1D4ED8" stroke="#000000" strokeWidth={1.5} />
        <polygon points={`${half},${half - 11} ${half - 4.5},${half - 2} ${half + 4.5},${half - 2}`} fill="#FFFFFF" stroke="#000000" strokeWidth={1.2} />
      </g>
    ),
    starfall: (
      <g>
        <circle cx={half} cy={half} r={5} fill="#FACC15" stroke="#000000" strokeWidth={1.5} />
        {[0, 72, 144, 216, 288].map((angle) => {
          const rad = (angle * Math.PI) / 180;
          const x1 = half + Math.cos(rad) * 6;
          const y1 = half + Math.sin(rad) * 6;
          const x2 = half + Math.cos(rad) * 11;
          const y2 = half + Math.sin(rad) * 11;
          return <line key={angle} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#E63946" strokeWidth={2} strokeLinecap="round" />;
        })}
      </g>
    ),
    aurora: (
      <g>
        <path d={`M${half - 10} ${half + 4} Q${half - 5} ${half - 10} ${half} ${half - 4} Q${half + 5} ${half + 2} ${half + 10} ${half - 8}`} fill="none" stroke="#1D4ED8" strokeWidth={3.5} strokeLinecap="round" />
        <path d={`M${half - 8} ${half + 6} Q${half - 3} ${half - 6} ${half + 2} ${half} Q${half + 7} ${half + 6} ${half + 10} ${half - 2}`} fill="none" stroke="#E63946" strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={half - 3} cy={half - 6} r={2} fill="#FACC15" stroke="#000000" strokeWidth={0.8} />
      </g>
    ),
  };

  return (
    <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden="true">
      {shapes[type] || shapes.meadow}
    </svg>
  );
}

// ── Cute Animated Cyclist SVG (Bauhaus Primary Colors) ──────────────────────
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
      <circle cx="-8" cy="-6" r="5.5" fill="#FFFFFF" stroke="#000000" strokeWidth="2.2" />
      <circle cx="9" cy="-6" r="5.5" fill="#FFFFFF" stroke="#000000" strokeWidth="2.2" />
      <path d="M -8 -6 L -1 -6 L 4 -13 L -3 -13 Z M 4 -13 L 9 -6 M 4 -13 L 6 -16 L 9 -16" fill="none" stroke="#E63946" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="-7" y="-23" width="4.5" height="6.5" rx="1.8" fill="#FACC15" stroke="#000000" strokeWidth="1.3" />
      <path d="M -3 -15 L 1 -22 L 5 -20 L 0 -14 Z" fill="#1D4ED8" stroke="#000000" strokeWidth="1.3" />
      <circle cx="3.5" cy="-25" r="3.4" fill="#FFFFFF" stroke="#000000" strokeWidth="1.3" />
      <path d="M 0 -26 Q 3.5 -31 7.5 -26 Z" fill="#E63946" stroke="#000000" strokeWidth="1.3" />
    </motion.g>
  );
}

// ── Checkpoint Flag SVG ─────────────────────────────────────────────────────
function CheckpointFlag({ planted = false, highlight = false, scale = 1 }) {
  return (
    <motion.g
      transform={`scale(${scale})`}
      initial={highlight ? { y: -18, scale: scale * 0.4, opacity: 0 } : false}
      animate={{ y: 0, scale, opacity: 1 }}
      transition={highlight ? { type: 'spring', stiffness: 260, damping: 14, delay: 0.45 } : undefined}
    >
      <line
        x1="0"
        y1="0"
        x2="0"
        y2="-28"
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray={planted ? undefined : '3 2'}
      />
      <motion.path
        d="M 1 -27 L 20 -21 L 1 -14 Z"
        fill={planted ? '#E63946' : '#FFFFFF'}
        stroke="#000000"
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
        <circle cx="0" cy="-29" r="2.2" fill="#FACC15" stroke="#000000" strokeWidth="1.2" />
      )}
    </motion.g>
  );
}

// ── Animated Mountain Climb Map (Digital Bauhaus Poster Canvas) ─────────────
export function MountainClimbMap({
  total = 0,
  justEarned = false,
  justReachedCamp = false,
}) {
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
      <div className="relative rounded-2xl border-2 border-black overflow-hidden bg-[#FCD34D]">
        <svg
          viewBox="0 0 600 210"
          className="w-full h-auto block"
          role="img"
          aria-label={`Mountain climb stage from ${startLabel} toward ${summitLabel}`}
        >
          <defs>
            <pattern id="bauhausClimbDots" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#FFFFFF" />
              <circle cx="6" cy="6" r="2.2" fill="#1D4ED8" />
            </pattern>
          </defs>

          {/* Flat Bauhaus Yellow Poster Sky */}
          <rect width="600" height="210" fill="#FCD34D" />

          {/* Split Bauhaus Sun Circle */}
          <circle cx="86" cy="42" r="20" fill="#E63946" stroke="#000000" strokeWidth="2" />
          <path d="M 86 22 A 20 20 0 0 1 86 62 Z" fill="#FACC15" stroke="#000000" strokeWidth="2" />

          {/* Geometric Pill Clouds */}
          <motion.g animate={{ x: [0, 14, 0] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}>
            <rect x="195" y="38" width="44" height="14" rx="7" fill="#FFFFFF" stroke="#000000" strokeWidth="2" />
          </motion.g>
          <motion.g animate={{ x: [0, -12, 0] }} transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}>
            <rect x="385" y="28" width="42" height="14" rx="7" fill="#FFFFFF" stroke="#000000" strokeWidth="2" />
          </motion.g>

          {/* Far mountain range (patterned dots) */}
          <polygon points="0,210 95,120 195,180 310,92 430,170 545,42 600,90 600,210" fill="url(#bauhausClimbDots)" stroke="#000000" strokeWidth="2" />
          <polygon points="545,42 522,68 538,65 552,72 567,62" fill="#E63946" stroke="#000000" strokeWidth="1.5" />

          {/* Foreground Bauhaus Blue Ridge */}
          <path
            d="M 0 196 L 56 176 Q 104 166 150 150 T 244 124 T 338 98 T 432 72 Q 482 54 530 46 L 600 66 L 600 210 L 0 210 Z"
            fill="#2563EB"
            stroke="#000000"
            strokeWidth="2.5"
          />

          {/* Unclimbed white road track */}
          <path
            d={CLIMB_PATH_D}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4.5"
            strokeDasharray="7 7"
            strokeLinecap="round"
          />

          {/* Climbed solid red trail animating uphill */}
          <motion.path
            d={CLIMB_PATH_D}
            fill="none"
            stroke="#E63946"
            strokeWidth="5"
            strokeLinecap="round"
            initial={{ pathLength: prevFraction }}
            animate={{ pathLength: currFraction }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          />

          {/* Base Flag */}
          <g transform={`translate(${WAYPOINTS[0].x - 14}, ${WAYPOINTS[0].y})`}>
            <CheckpointFlag planted={stageNumber > 0 || total > 0} scale={0.85} />
          </g>

          {/* Waypoint checkpoints along ridge (1..4) */}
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
                  fill={reached ? '#FACC15' : '#FFFFFF'}
                  stroke="#000000"
                  strokeWidth="2"
                />
                {reached && (
                  <motion.g
                    initial={newlyPlanted ? { scale: 0, y: -12 } : false}
                    animate={{ scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 14, delay: 0.55 }}
                    transform="translate(0, -4)"
                  >
                    <line x1="0" y1="0" x2="0" y2="-14" stroke="#000000" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M 0 -14 L 11 -10 L 0 -6 Z" fill="#FACC15" stroke="#000000" strokeWidth="1.4" />
                  </motion.g>
                )}
              </g>
            );
          })}

          {/* Summit Camp Flag */}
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
            fill={displayAsSummitComplete ? '#FACC15' : '#FFFFFF'}
            stroke="#000000"
            strokeWidth="2"
          />

          {/* Celebratory Bauhaus dots if summit reached */}
          {displayAsSummitComplete && (
            <motion.g
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 1, 0.9], scale: [0.5, 1.15, 1] }}
              transition={{ duration: 0.9, delay: 0.6 }}
            >
              <circle cx="512" cy="22" r="3.5" fill="#FACC15" stroke="#000000" strokeWidth="1" />
              <circle cx="554" cy="18" r="3" fill="#E63946" stroke="#000000" strokeWidth="1" />
              <circle cx="566" cy="36" r="3.5" fill="#1D4ED8" stroke="#000000" strokeWidth="1" />
            </motion.g>
          )}

          {/* Animated Cyclist riding up the mountain */}
          <motion.g
            initial={{ x: startWp.x, y: startWp.y - 2 }}
            animate={{ x: endWp.x, y: endWp.y - 2 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          >
            <ClimberFigure isMoving={justEarned || currentStep > 0} />
          </motion.g>
        </svg>

        <div className="px-3 py-2 bg-white border-t-2 border-black flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 text-black">
            <span>🚩</span>
            <span>{startLabel}</span>
          </span>
          <span className="text-black/80 italic">
            {displayAsSummitComplete
              ? `Flag planted at ${summitLabel}!`
              : total === 0
              ? 'Take step 1 to start climbing'
              : `Step ${currentStep}/${CAMP_INTERVAL} · ${stepsRemaining} climb${stepsRemaining !== 1 ? 's' : ''} to flag`}
          </span>
          <span className="inline-flex items-center gap-1 text-[#DC2626]">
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
      <div className="w-8 h-8 rounded-xl bg-[#E63946] border-2 border-black flex items-center justify-center">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 2 L4 14 M4 2 L12 5 L4 8" fill="#FACC15" stroke="#000000" strokeWidth="1.2" />
        </svg>
      </div>
      <span className="text-[9px] font-bold text-black whitespace-nowrap">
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
      <div className="flex items-center justify-between text-xs font-bold text-black">
        <span>Next Flag Checkpoint: {nextCampName}</span>
        <span className="italic text-black/80">{untilNextCamp} sprint{untilNextCamp !== 1 ? 's' : ''} away</span>
      </div>
      <div className="h-3.5 bg-[#F8F8F8] border-2 border-black rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="h-full bg-[#1D4ED8] rounded-full"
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
      <div className={`bg-white border-2 border-black rounded-2xl p-4 sm:p-5 space-y-3 ${className}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-lg">🚵</span>
            <span className="font-serif text-base font-bold text-black">Your Mountain Ride Journey</span>
          </div>
          <span className="text-xs font-bold bg-[#FACC15] border-2 border-black text-black px-3 py-0.5 rounded-full">
            Basecamp awaits
          </span>
        </div>
        {showMountainMap && <MountainClimbMap total={0} />}
        <p className="text-xs italic text-black/80 text-center">
          Every focus sprint rides your cyclist uphill toward checkpoint flags and earns points. Missing a day never resets your climb.
        </p>
      </div>
    );
  }

  const visibleTiles = tiles.slice(-20);
  const startIndex = Math.max(0, tiles.length - 20);

  return (
    <div className={`bg-white border-2 border-black rounded-2xl p-4 sm:p-5 space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">🚵</span>
          <span className="font-serif text-base font-bold text-black">Momentum Ride Journey</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          {totalPoints > 0 && (
            <span className="bg-[#E63946] border-2 border-black text-white px-2.5 py-0.5 rounded-full">
              {totalPoints} total pts
            </span>
          )}
          <span className="bg-[#1D4ED8] border-2 border-black text-white px-2.5 py-0.5 rounded-full">
            {total} ride{total !== 1 ? 's' : ''}
          </span>
          {camps > 0 && (
            <span className="bg-[#FACC15] border-2 border-black text-black px-2.5 py-0.5 rounded-full">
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
            <div className="w-6 h-6 rounded-full bg-[#F8F8F8] border-2 border-black flex items-center justify-center text-xs">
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
                    className={`w-10 h-10 rounded-xl border-2 border-black flex items-center justify-center transition-transform group-hover:scale-110 ${
                      isNewest ? 'bg-[#FACC15]' : 'bg-[#F8F8F8]'
                    }`}
                  >
                    <TileSVG type={tile.type} size={32} />
                  </div>
                  <div className="absolute -top-9 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    <div className="bg-black text-white text-[10px] font-bold px-2 py-1 rounded-full whitespace-nowrap">
                      {tile.label}
                    </div>
                  </div>
                </motion.div>

                {isCampTile && <CampMarker campName={getCampName(campIdx)} />}
              </div>
            );
          })}

          <div className="flex flex-col items-center gap-0.5 ml-1">
            <div className="w-10 h-10 rounded-xl border-2 border-dashed border-black flex items-center justify-center">
              <span className="text-black text-xs font-bold">?</span>
            </div>
          </div>
        </div>
      </div>

      {/* Progress toward next camp */}
      <CampProgress untilNextCamp={untilNextCamp} nextCampName={nextCampName} />

      {/* Rarest tile badge */}
      {rarestTile && total >= 3 && (
        <div className="flex items-center gap-2 text-xs text-black pt-2 border-t-2 border-black/15">
          <span className="italic">Rarest terrain unlocked:</span>
          <span className="inline-flex items-center gap-1 font-bold text-black bg-[#F8F8F8] border-2 border-black px-2.5 py-0.5 rounded-full">
            <TileSVG type={rarestTile.type} size={16} />
            {rarestTile.label}
          </span>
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
      className="bg-[#FACC15] border-2 border-black rounded-2xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">🚩</span>
          <span className="font-serif text-base font-bold text-black">Climbed Higher!</span>
        </div>
        <span className="text-xs font-bold bg-white border-2 border-black text-black px-2.5 py-0.5 rounded-full">
          Climb #{trailLength}
        </span>
      </div>

      <div className="flex items-center gap-4">
        <motion.div
          initial={{ rotate: -30, scale: 0 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.2 }}
          className="w-16 h-16 rounded-2xl border-2 border-black bg-white flex items-center justify-center"
        >
          <TileSVG type={tile.type} size={48} />
        </motion.div>

        <div className="space-y-1">
          <div className="font-serif text-base font-bold text-black">{tile.label}</div>
          <div className="text-xs italic text-black/85">
            Planted on your mountain ridge. Every climb stays yours forever.
          </div>
        </div>
      </div>

      {newCamp && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-[#1D4ED8] border-2 border-black rounded-xl p-3 text-center text-white"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
            🏁 Checkpoint Flag Planted!
          </div>
          <div className="font-serif text-base font-bold mt-0.5">{campName}</div>
          <div className="text-xs italic text-white/90">
            {trailLength} sessions climbed. Momentum compounds.
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
