/**
 * MountainRideGraph — Digital Bauhaus 2D Cycling Telemetry Graph
 * ──────────────────────────────────────────────────────────────────────────────
 * Pre-designed 2D mountain profile:
 *   • Left slope (0..56%, 0–5m):  Uphill Climb against friction (+pts).
 *     If paused or distracted, gravity rolls the cyclist BACKWARD down this
 *     exact same slope while points decrease in real time (zero cross-mountain jumps).
 *   • Top crest  (56..78%, 5–6m): Saturated Summit Plateau (flow equilibrium, +pts).
 *   • Right slope(78..100%, 6m+): Momentum Coast Downhill (gravity works FOR you:
 *     effortless freewheel cool-down earning 2x bonus points).
 *
 * Digital Bauhaus styling: bold flat primary palette (#FACC15, #1D4ED8, #2563EB,
 * #E63946, #000000, #FFFFFF), striped SVG patterns, zero shadows, zero gradients.
 */

import { useMemo } from 'react';
import { motion } from 'framer-motion';

// ── Pre-designed Mountain Profile (viewBox 0 0 600 285) ─────────────────────
const TERRAIN_NODES = [
  [0.00, 244], // Trailhead Base
  [0.07, 224],
  [0.14, 200], // Checkpoint 1 (25%)
  [0.21, 182],
  [0.28, 156], // Checkpoint 2 (50%)
  [0.35, 136],
  [0.42, 108], // Checkpoint 3 (75%)
  [0.49, 86],
  [0.56, 72],  // Checkpoint 4 — Summit Crest (100%)
  [0.64, 72],  // Saturated Summit Plateau
  [0.72, 72],
  [0.78, 74],  // Plateau exit / Momentum Coast lip
  [0.85, 120],
  [0.92, 180],
  [1.00, 238], // Finish Valley
];

const PAD_LEFT = 42;
const PLOT_WIDTH = 528;

export function uToX(u) {
  return PAD_LEFT + Math.max(0, Math.min(1, u)) * PLOT_WIDTH;
}

export function sampleMountainY(u) {
  const clamped = Math.max(0, Math.min(1, u));
  for (let i = 0; i < TERRAIN_NODES.length - 1; i++) {
    const [u0, y0] = TERRAIN_NODES[i];
    const [u1, y1] = TERRAIN_NODES[i + 1];
    if (clamped >= u0 && clamped <= u1) {
      const t = (clamped - u0) / (u1 - u0 || 1);
      const mu = (1 - Math.cos(t * Math.PI)) / 2;
      return y0 + (y1 - y0) * mu;
    }
  }
  return TERRAIN_NODES[TERRAIN_NODES.length - 1][1];
}

export function sampleMountainSlopeDeg(u) {
  const eps = 0.012;
  const uA = Math.max(0, u - eps);
  const uB = Math.min(1, u + eps);
  const dx = uToX(uB) - uToX(uA);
  const dy = sampleMountainY(uB) - sampleMountainY(uA);
  return (Math.atan2(dy, dx || 1) * 180) / Math.PI;
}

/**
 * Computes exact horizontal position u along the pre-designed mountain.
 * Ensures continuous motion without teleporting across zones.
 */
export function computeRiderU({ altitude = 0, zone = 'ready', flowSeconds = 0 }) {
  const safeAlt = Math.max(0, Math.min(100, altitude));
  if (zone === 'momentum_coast') {
    // Effortless downhill freewheel after clearing 60s on the Saturation Plateau
    const coastProgress = Math.min(1, Math.max(0, (flowSeconds - 60) / 90));
    return 0.78 + coastProgress * 0.20;
  }
  if (zone === 'saturated') {
    // Steady cruise across the Saturation Summit Plateau (0..60s flow)
    const plateauProgress = Math.min(1, Math.max(0, flowSeconds / 60));
    return 0.56 + plateauProgress * 0.22;
  }
  // Ready, climbing, paused_dip, or rollback strictly stay along the left ascent ridge (0..0.56)
  return (safeAlt / 100) * 0.56;
}

export const CHECKPOINT_SPECS = [
  { id: 1, thresholdAlt: 25, u: 0.14, label: '60s Break' },
  { id: 2, thresholdAlt: 50, u: 0.28, label: 'Halfway' },
  { id: 3, thresholdAlt: 75, u: 0.42, label: 'High Pass' },
  { id: 4, thresholdAlt: 100, u: 0.56, label: 'Summit' },
];

function buildMountainFillPath() {
  const steps = 90;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    pts.push(`${uToX(u).toFixed(1)} ${sampleMountainY(u).toFixed(1)}`);
  }
  return `M 0 290 L 0 248 L ${pts.join(' L ')} L 600 244 L 600 290 Z`;
}

function buildRidgeStrokePath(uStart = 0, uEnd = 1, steps = 70) {
  const a = Math.max(0, Math.min(1, uStart));
  const b = Math.max(0, Math.min(1, uEnd));
  if (Math.abs(b - a) < 0.001) return '';
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = a + ((b - a) * i) / steps;
    pts.push(`${uToX(u).toFixed(1)} ${sampleMountainY(u).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')}`;
}

// ── Spinning Spoked Wheel (supports forward & backward rollback spin) ───────
function SpokedWheel({ cx, spinDuration, reverse = false }) {
  const targetAngle = reverse ? -360 : 360;
  return (
    <g transform={`translate(${cx}, -11)`}>
      <circle cx="0" cy="0" r="10.5" fill="#FFFFFF" stroke="#000000" strokeWidth="3" />
      <motion.g
        animate={spinDuration > 0 ? { rotate: targetAngle } : undefined}
        transition={
          spinDuration > 0
            ? { duration: spinDuration, repeat: Infinity, ease: 'linear' }
            : undefined
        }
      >
        <line x1="-8" y1="0" x2="8" y2="0" stroke="#000000" strokeWidth="1.4" />
        <line x1="0" y1="-8" x2="0" y2="8" stroke="#000000" strokeWidth="1.4" />
        <line x1="-5.6" y1="-5.6" x2="5.6" y2="5.6" stroke="#1D4ED8" strokeWidth="1.4" />
        <line x1="-5.6" y1="5.6" x2="5.6" y2="-5.6" stroke="#1D4ED8" strokeWidth="1.4" />
      </motion.g>
      <circle cx="0" cy="0" r="2.5" fill="#E63946" stroke="#000000" strokeWidth="1.2" />
    </g>
  );
}

// ── Detailed 2D Game Cyclist Sprite ─────────────────────────────────────────
function CyclistSprite({
  isMoving = true,
  isRollingBack = false,
  isFlow = false,
  isCoast = false,
}) {
  const spinDuration = isRollingBack
    ? 1.15
    : !isMoving
    ? 0
    : isCoast
    ? 0.35
    : isFlow
    ? 0.55
    : 0.85;

  return (
    <g>
      {/* Forward speed streaks */}
      {isMoving && !isRollingBack && (
        <motion.g
          animate={{ opacity: [0.25, 1, 0.25], x: [-2, -9, -2] }}
          transition={{ duration: 0.7, repeat: Infinity, ease: 'easeOut' }}
        >
          <line x1="-22" y1="-10" x2="-35" y2="-10" stroke={isCoast ? '#FACC15' : '#E63946'} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="-20" y1="-16" x2="-30" y2="-16" stroke={isCoast ? '#FFFFFF' : '#FACC15'} strokeWidth="2" strokeLinecap="round" />
        </motion.g>
      )}

      {/* Backward rollback warning streaks */}
      {isRollingBack && (
        <motion.g
          animate={{ opacity: [0.3, 1, 0.3], x: [2, 9, 2] }}
          transition={{ duration: 0.75, repeat: Infinity, ease: 'easeOut' }}
        >
          <line x1="22" y1="-12" x2="34" y2="-12" stroke="#E63946" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="20" y1="-18" x2="29" y2="-18" stroke="#000000" strokeWidth="2" strokeLinecap="round" />
        </motion.g>
      )}

      {/* Wheels */}
      <SpokedWheel cx={-14} spinDuration={spinDuration} reverse={isRollingBack} />
      <SpokedWheel cx={15} spinDuration={spinDuration} reverse={isRollingBack} />

      {/* Bike Frame */}
      <path
        d="M -14 -11 L -2 -11 L 8 -23 L -5 -23 Z M -2 -11 L -6 -26 M 8 -23 L 15 -11 M 8 -23 L 10 -27 L 14 -27"
        fill="none"
        stroke="#E63946"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Saddle */}
      <line x1="-10" y1="-26" x2="-3" y2="-26" stroke="#000000" strokeWidth="3" strokeLinecap="round" />

      {/* Pedaling Crank (freewheels flat when coasting downhill or rolling back) */}
      <motion.g
        transform="translate(-2, -11)"
        animate={isMoving && !isRollingBack && !isCoast ? { rotate: 360 } : undefined}
        transition={
          isMoving && !isRollingBack && !isCoast
            ? { duration: spinDuration * 1.15, repeat: Infinity, ease: 'linear' }
            : undefined
        }
      >
        <line x1="0" y1="0" x2="4.5" y2="3" stroke="#000000" strokeWidth="2" strokeLinecap="round" />
        <circle cx="4.5" cy="3" r="2" fill="#FACC15" stroke="#000000" strokeWidth="1" />
      </motion.g>

      {/* Rider Legs */}
      <motion.path
        d="M -6 -26 L 1 -17 L -1 -9"
        fill="none"
        stroke="#000000"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={
          isMoving && !isRollingBack && !isCoast
            ? { d: ['M -6 -26 L 2 -18 L -1 -9', 'M -6 -26 L -1 -16 L -3 -12', 'M -6 -26 L 2 -18 L -1 -9'] }
            : undefined
        }
        transition={{ duration: Math.max(0.4, spinDuration), repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Rider Torso + Helmet */}
      <motion.g
        animate={isMoving && !isRollingBack ? { y: [0, -1.2, 0] } : undefined}
        transition={{ duration: 0.45, repeat: Infinity, ease: 'easeInOut' }}
      >
        <rect x="-12" y="-38" width="6.5" height="9" rx="2.5" fill="#FACC15" stroke="#000000" strokeWidth="1.6" />
        <path
          d="M -7 -26 L 1 -37 L 7 -34 L -1 -25 Z"
          fill="#1D4ED8"
          stroke="#000000"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M 3 -35 L 9 -30 L 12 -27"
          fill="none"
          stroke="#000000"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="5.5" cy="-42" r="4.8" fill="#FFFFFF" stroke="#000000" strokeWidth="1.6" />
        <path
          d="M 0 -43 Q 5.5 -51 11.5 -43 Z"
          fill="#E63946"
          stroke="#000000"
          strokeWidth="1.6"
        />
        <line x1="9.5" y1="-43" x2="12.5" y2="-42.5" stroke="#000000" strokeWidth="1.6" strokeLinecap="round" />
      </motion.g>
    </g>
  );
}

// ── Geometric Bauhaus Tree Shape ────────────────────────────────────────────
function PineTree({ x, y, scale = 1, tint = '#1D4ED8' }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <rect x="-1.5" y="-6" width="3" height="6" fill="#000000" />
      <polygon points="0,-25 -9,-10 9,-10" fill={tint} stroke="#000000" strokeWidth="1.2" />
      <polygon points="0,-18 -11,-5 11,-5" fill="#FACC15" stroke="#000000" strokeWidth="1.2" />
    </g>
  );
}

// ── Checkpoint Flagpole along the Mountain ──────────────────────────────────
function CheckpointPin({ u, reached = false, isSummit = false }) {
  const x = uToX(u);
  const y = sampleMountainY(u);
  const h = isSummit ? 34 : 26;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <line
        x1="0"
        y1="0"
        x2="0"
        y2={252 - y}
        stroke="#000000"
        strokeOpacity="0.18"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <line
        x1="0"
        y1="0"
        x2="0"
        y2={-h}
        stroke="#000000"
        strokeWidth={isSummit ? 2.6 : 2}
        strokeLinecap="round"
      />
      <motion.path
        d={`M 1 ${-h + 1} L ${isSummit ? 21 : 15} ${-h + 6} L 1 ${-h + 12} Z`}
        fill={reached ? (isSummit ? '#FACC15' : '#E63946') : '#FFFFFF'}
        stroke="#000000"
        strokeWidth="1.8"
        strokeLinejoin="round"
        animate={
          reached
            ? {
                d: [
                  `M 1 ${-h + 1} L ${isSummit ? 21 : 15} ${-h + 6} L 1 ${-h + 12} Z`,
                  `M 1 ${-h + 1} L ${isSummit ? 19 : 13} ${-h + 7.5} L 1 ${-h + 12} Z`,
                  `M 1 ${-h + 1} L ${isSummit ? 21 : 15} ${-h + 6} L 1 ${-h + 12} Z`,
                ],
              }
            : undefined
        }
        transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
      />
      <circle
        cx="0"
        cy="0"
        r={isSummit ? 6 : 4.5}
        fill={reached ? '#FACC15' : '#FFFFFF'}
        stroke="#000000"
        strokeWidth="2"
      />
    </g>
  );
}

// ── Main Digital Bauhaus 2D Mountain Graph Component ────────────────────────
export function MountainRideGraph({
  altitude = 0,
  peakAltitude = 0,
  zone = 'ready', // 'ready' | 'climbing' | 'paused_dip' | 'rollback' | 'saturated' | 'momentum_coast'
  stopsCount = 0,
  checkpointsReached = 0,
  points = 0,
  pointsDelta = 0,
  stopMarkers = [], // Array of { u, y }
  flowSeconds = 0,
  className = '',
  compact = false,
}) {
  const mountainFillD = useMemo(() => buildMountainFillPath(), []);
  const ascentRidgeD = useMemo(() => buildRidgeStrokePath(0, 0.56), []);
  const plateauRidgeD = useMemo(() => buildRidgeStrokePath(0.56, 0.78), []);
  const downhillRidgeD = useMemo(() => buildRidgeStrokePath(0.78, 1.0), []);

  const riderU = useMemo(
    () => computeRiderU({ altitude, zone, flowSeconds }),
    [altitude, zone, flowSeconds]
  );

  // Peak horizontal coordinate (shows dashed rollback scar along the SAME uphill slope if slid back)
  const peakU = useMemo(() => {
    const safePeak = Math.max(altitude, peakAltitude);
    if (zone === 'momentum_coast' || zone === 'saturated') {
      return riderU;
    }
    return (Math.min(100, safePeak) / 100) * 0.56;
  }, [altitude, peakAltitude, zone, riderU]);

  const riderX = uToX(riderU);
  const riderY = sampleMountainY(riderU);
  const riderAngle = sampleMountainSlopeDeg(riderU);

  // Exact road-hugging curves (zero straight chord shortcuts across the sky/mountain!)
  const activeTraceD = useMemo(
    () => buildRidgeStrokePath(0, riderU, 60),
    [riderU]
  );
  const rollbackScarD = useMemo(
    () => (peakU > riderU + 0.01 ? buildRidgeStrokePath(riderU, peakU, 24) : ''),
    [riderU, peakU]
  );

  const isFlow = zone === 'saturated';
  const isCoast = zone === 'momentum_coast';
  const isRollingBack = zone === 'paused_dip' || zone === 'rollback';
  const isMoving = zone === 'climbing' || isFlow || isCoast;

  // Flat solid Digital Bauhaus poster sky fill
  const skyFill = isCoast
    ? '#FACC15'
    : isFlow
    ? '#1D4ED8'
    : isRollingBack
    ? '#F8F8F8'
    : '#FCD34D';

  const zoneBadge = {
    ready: { text: 'At Base · Ready to Pedal', bg: 'bg-white text-black border-black' },
    climbing: { text: 'Climbing Uphill (Breaking Friction)', bg: 'bg-[#1D4ED8] text-white border-black' },
    paused_dip: { text: 'Paused · Rolling Back Downhill', bg: 'bg-[#E63946] text-white border-black' },
    rollback: { text: 'Distracted · Slid Down Climb Slope', bg: 'bg-[#E63946] text-white border-black' },
    saturated: { text: 'Summit Saturated · Steady Flow', bg: 'bg-[#FACC15] text-black border-black' },
    momentum_coast: { text: 'Momentum Coast · 2× Effortless Flow', bg: 'bg-[#1D4ED8] text-white border-black' },
  }[zone] || { text: 'Climbing Uphill', bg: 'bg-white text-black border-black' };

  return (
    <div className={`bg-white border-2 border-black rounded-2xl p-3 sm:p-4 space-y-3 flex flex-col justify-between ${className}`}>
      {/* Header Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-base">🚵</span>
          <span className="font-serif text-sm sm:text-base font-bold text-black tracking-tight">
            Mountain Ride Graph
          </span>
        </div>
        <span className={`text-[11px] font-bold px-3 py-0.5 rounded-full border-2 ${zoneBadge.bg}`}>
          {zoneBadge.text}
        </span>
      </div>

      {/* Interactive 2D Bauhaus Mountain Canvas (flat primary shapes + patterns, zero gradients) */}
      <div className="relative rounded-xl border-2 border-black overflow-hidden bg-white">
        {/* HTML Left Elevation Axis Labels */}
        <div className={`pointer-events-none absolute left-1.5 top-3 bottom-6 flex flex-col justify-between text-[9px] font-bold z-10 ${isFlow ? 'text-white' : 'text-black'}`}>
          <span>Peak</span>
          <span>75%</span>
          <span>50%</span>
          <span>25%</span>
          <span>Base</span>
        </div>

        <svg
          viewBox="0 0 600 285"
          className={`w-full h-auto block ${compact ? 'max-h-52' : ''}`}
          role="img"
          aria-label="2D mountain cycling elevation graph"
        >
          <defs>
            <pattern id="bauhausFacetStripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="10" fill="#1D4ED8" />
              <rect x="5" width="5" height="10" fill="#000000" />
            </pattern>
            <pattern id="bauhausFarDots" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#FFFFFF" />
              <circle cx="6" cy="6" r="2.2" fill="#1D4ED8" />
            </pattern>
          </defs>

          {/* Flat Primary Sky Canvas */}
          <rect width="600" height="285" fill={skyFill} />

          {/* Horizontal Graph Elevation Grid Lines */}
          {[72, 115, 158, 201, 244].map((gy) => (
            <line
              key={gy}
              x1="40"
              y1={gy}
              x2="585"
              y2={gy}
              stroke={isFlow ? '#FFFFFF' : '#000000'}
              strokeOpacity="0.2"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          ))}

          {/* Bauhaus Split Sun Circle */}
          <motion.g
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <circle cx={isFlow || isCoast ? 445 : 105} cy="44" r="20" fill="#E63946" stroke="#000000" strokeWidth="2" />
            <path
              d={`M ${isFlow || isCoast ? 445 : 105} 24 A 20 20 0 0 1 ${isFlow || isCoast ? 445 : 105} 64 Z`}
              fill="#FACC15"
              stroke="#000000"
              strokeWidth="2"
            />
          </motion.g>

          {/* Geometric Bauhaus Pill Clouds */}
          <motion.g
            animate={{ x: [0, 16, 0] }}
            transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect x="178" y="38" width="50" height="16" rx="8" fill="#FFFFFF" stroke="#000000" strokeWidth="2" />
            <circle cx="212" cy="38" r="9" fill="#FFFFFF" stroke="#000000" strokeWidth="2" />
          </motion.g>
          <motion.g
            animate={{ x: [0, -14, 0] }}
            transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect x="488" y="28" width="46" height="14" rx="7" fill="#FFFFFF" stroke="#000000" strokeWidth="2" />
          </motion.g>

          {/* Far Mountain Range Layer */}
          <polygon
            points="0,285 75,148 165,198 275,105 375,168 485,84 600,152 600,285"
            fill="url(#bauhausFarDots)"
            stroke="#000000"
            strokeWidth="2"
          />
          <polygon points="275,105 256,126 271,122 284,129 294,122" fill="#E63946" stroke="#000000" strokeWidth="1.5" />
          <polygon points="485,84 464,109 479,104 495,112 507,104" fill="#FACC15" stroke="#000000" strokeWidth="1.5" />

          {/* Secondary Bauhaus Geometric Ridge */}
          <polygon
            points="0,285 110,188 220,218 335,122 440,182 555,106 600,145 600,285"
            fill="#1D4ED8"
            stroke="#000000"
            strokeWidth="2"
          />

          {/* Foreground Pre-Designed Mountain Mass */}
          <path d={mountainFillD} fill="#2563EB" stroke="#000000" strokeWidth="2.5" />

          {/* Bauhaus Patterned Rock Triangles */}
          <polygon points="180,285 245,190 295,285" fill="url(#bauhausFacetStripes)" stroke="#000000" strokeWidth="1.5" />
          <polygon points="350,285 405,150 475,285" fill="#000000" />
          <polygon points="270,285 335,195 378,285" fill="#FACC15" stroke="#000000" strokeWidth="1.5" />

          {/* Saturated Summit Plateau Accent Strip */}
          <path
            d={plateauRidgeD}
            fill="none"
            stroke="#FACC15"
            strokeWidth="8"
            strokeLinecap="round"
          />

          {/* Bauhaus Geometric Pine Trees */}
          <PineTree x={75} y={248} scale={0.95} />
          <PineTree x={118} y={222} scale={0.78} tint="#E63946" />
          <PineTree x={198} y={216} scale={0.85} />
          <PineTree x={515} y={224} scale={0.9} tint="#E63946" />
          <PineTree x={552} y={248} scale={1.0} />

          {/* Pre-designed Road Track across all 3 zones */}
          <path d={ascentRidgeD} fill="none" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" />
          <path d={plateauRidgeD} fill="none" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" />
          <path d={downhillRidgeD} fill="none" stroke="#FFFFFF" strokeWidth="4.5" strokeDasharray="6 4" strokeLinecap="round" />

          {/* Rollback Scar along the exact uphill road when slipped back from peakU */}
          {rollbackScarD && (
            <path
              d={rollbackScarD}
              fill="none"
              stroke="#000000"
              strokeWidth="4"
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
          )}

          {/* Road-hugging Active Telemetry Trace (zero strike-through lines!) */}
          {activeTraceD && (
            <path
              d={activeTraceD}
              fill="none"
              stroke={isCoast ? '#FACC15' : '#E63946'}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          )}

          {/* 4 Checkpoint Flags along the Ascent */}
          {CHECKPOINT_SPECS.map((cp) => (
            <CheckpointPin
              key={cp.id}
              u={cp.u}
              reached={checkpointsReached >= cp.id}
              isSummit={cp.id === 4}
            />
          ))}

          {/* Momentum Coast Finish Flag at bottom of right freewheel slope */}
          <CheckpointPin u={0.98} reached={isCoast && flowSeconds >= 145} />

          {/* Stop / Pause Marker Dots on the Climb Slope */}
          {stopMarkers.map((s, idx) => (
            <g key={idx} transform={`translate(${uToX(s.u)}, ${s.y})`}>
              <circle cx="0" cy="0" r="5.5" fill="#E63946" stroke="#000000" strokeWidth="1.8" />
              <line x1="-1.5" y1="-2" x2="-1.5" y2="2" stroke="#FFFFFF" strokeWidth="1.4" />
              <line x1="1.5" y1="-2" x2="1.5" y2="2" stroke="#FFFFFF" strokeWidth="1.4" />
            </g>
          ))}

          {/* Animated Cyclist locked onto exact road coordinates via native SVG transform */}
          <g transform={`translate(${riderX.toFixed(2)}, ${riderY.toFixed(2)}) rotate(${riderAngle.toFixed(2)})`}>
            <CyclistSprite
              isMoving={isMoving}
              isRollingBack={isRollingBack}
              isFlow={isFlow}
              isCoast={isCoast}
            />
          </g>
        </svg>

        {/* Bottom X-Axis Zone Labels */}
        <div className="px-4 py-1.5 bg-white border-t-2 border-black flex items-center justify-between text-[10px] font-bold text-black">
          <span>🚩 Base</span>
          <span className={zone === 'climbing' || isRollingBack ? 'text-[#E63946] font-black' : ''}>
            ⛰️ Climb (Friction)
          </span>
          <span className={isFlow ? 'text-[#1D4ED8] font-black' : ''}>
            🔥 Saturated (5m)
          </span>
          <span className={isCoast ? 'text-[#1D4ED8] font-black' : ''}>
            ⚡ Momentum Coast (6m+)
          </span>
        </div>
      </div>

      {/* 4-Metric Ride Telemetry Strip */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="bg-[#F8F8F8] border-2 border-black rounded-xl px-2 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-black/75">
            Checkpoints
          </div>
          <div className="font-serif text-sm sm:text-base font-bold text-black">
            {checkpointsReached} / 4
          </div>
        </div>

        <div className="bg-[#F8F8F8] border-2 border-black rounded-xl px-2 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-black/75">
            Stops
          </div>
          <div className={`font-serif text-sm sm:text-base font-bold ${stopsCount > 0 ? 'text-[#E63946]' : 'text-black'}`}>
            {stopsCount}
          </div>
        </div>

        <div className="bg-[#1D4ED8] border-2 border-black rounded-xl px-2 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white">
            Altitude
          </div>
          <div className="font-serif text-sm sm:text-base font-bold text-white">
            {Math.round(altitude)}%
          </div>
        </div>

        <div className={`border-2 border-black rounded-xl px-2 py-2 transition-colors ${isRollingBack && pointsDelta < 0 ? 'bg-[#E63946] text-white' : 'bg-[#FACC15] text-black'}`}>
          <div className="text-[10px] font-bold uppercase tracking-wider">
            Points
          </div>
          <div className="font-serif text-sm sm:text-base font-bold">
            {points}
            {pointsDelta !== 0 && (
              <span className="ml-1 text-[10px] font-sans font-black">
                ({pointsDelta > 0 ? `+${pointsDelta}` : pointsDelta})
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
