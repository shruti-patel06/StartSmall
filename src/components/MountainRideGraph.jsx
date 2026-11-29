/**
 * MountainRideGraph — 2D Game Elevation & Cycling Momentum Graph
 * ──────────────────────────────────────────────────────────────────────────────
 * Pre-designed 2D mountain profile:
 *   • Left slope (0..56%):  Uphill Climb with 4 Flag Checkpoints (25%, 50%, 75%, 100%)
 *   • Top crest  (56..78%): Saturated Summit Plateau (Completed / Flow steady state)
 *   • Right slope(78..100%):Downhill Descent (Skipped / Distracted / Momentum Loss)
 *
 * Within a single session, pauses/tab-drifts record Stop markers on the graph
 * and gently dip elevation; resuming pedals back uphill. Final feedback or
 * completion locks the rider into Saturated Peak or sends them Downhill.
 */

import { useMemo } from 'react';
import { motion } from 'framer-motion';

// ── Pre-designed Mountain Profile (viewBox 0 0 600 290) ─────────────────────
// Each node: [u (0..1 across width), y (SVG Y coordinate; 244=valley, 72=peak)]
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
  [0.64, 72],  // Saturated Summit Plateau start
  [0.72, 72],
  [0.78, 74],  // Plateau exit / Descent lip
  [0.85, 120],
  [0.92, 180],
  [1.00, 238], // Valley Floor
];

const PAD_LEFT = 42;
const PLOT_WIDTH = 528;

export function uToX(u) {
  return PAD_LEFT + Math.max(0, Math.min(1, u)) * PLOT_WIDTH;
}

/**
 * Evaluates smooth elevation Y on the pre-designed mountain at horizontal u in [0, 1].
 */
export function sampleMountainY(u) {
  const clamped = Math.max(0, Math.min(1, u));
  for (let i = 0; i < TERRAIN_NODES.length - 1; i++) {
    const [u0, y0] = TERRAIN_NODES[i];
    const [u1, y1] = TERRAIN_NODES[i + 1];
    if (clamped >= u0 && clamped <= u1) {
      const t = (clamped - u0) / (u1 - u0 || 1);
      // Smooth cosine easing so hills feel natural and rideable
      const mu = (1 - Math.cos(t * Math.PI)) / 2;
      return y0 + (y1 - y0) * mu;
    }
  }
  return TERRAIN_NODES[TERRAIN_NODES.length - 1][1];
}

/**
 * Computes cyclist tilt angle (degrees) matching exact mountain slope at u.
 */
export function sampleMountainSlopeDeg(u) {
  const eps = 0.012;
  const uA = Math.max(0, u - eps);
  const uB = Math.min(1, u + eps);
  const dx = uToX(uB) - uToX(uA);
  const dy = sampleMountainY(uB) - sampleMountainY(uA);
  return (Math.atan2(dy, dx || 1) * 180) / Math.PI;
}

// Checkpoint positions along the ascent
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

function buildRidgeStrokePath(uStart = 0, uEnd = 1) {
  const steps = 70;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = uStart + ((uEnd - uStart) * i) / steps;
    pts.push(`${uToX(u).toFixed(1)} ${sampleMountainY(u).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')}`;
}

// ── Spinning Spoked Wheel (top-level so animation never resets on timer ticks) ──
function SpokedWheel({ cx, spinDuration }) {
  return (
    <g transform={`translate(${cx}, -11)`}>
      {/* Tire */}
      <circle cx="0" cy="0" r="10.5" fill="none" stroke="#2D3436" strokeWidth="3" />
      <circle cx="0" cy="0" r="8.5" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.5" />
      {/* Rotating hub + spokes */}
      <motion.g
        animate={spinDuration > 0 ? { rotate: 360 } : undefined}
        transition={
          spinDuration > 0
            ? { duration: spinDuration, repeat: Infinity, ease: 'linear' }
            : undefined
        }
      >
        <line x1="-8" y1="0" x2="8" y2="0" stroke="#636E72" strokeWidth="1.2" />
        <line x1="0" y1="-8" x2="0" y2="8" stroke="#636E72" strokeWidth="1.2" />
        <line x1="-5.6" y1="-5.6" x2="5.6" y2="5.6" stroke="#636E72" strokeWidth="1.2" />
        <line x1="-5.6" y1="5.6" x2="5.6" y2="-5.6" stroke="#636E72" strokeWidth="1.2" />
      </motion.g>
      <circle cx="0" cy="0" r="2.2" fill="#FFD93D" stroke="#2D3436" strokeWidth="1.2" />
    </g>
  );
}

// ── Detailed 2D Game Cyclist Sprite (anchored at ground contact (0,0)) ────────
function CyclistSprite({ isMoving = true, isPaused = false, isFlow = false, isDownhill = false }) {
  const spinDuration = !isMoving || isPaused ? 0 : isDownhill ? 0.35 : isFlow ? 0.55 : 0.85;

  return (
    <g>
      {/* Ground shadow */}
      <ellipse cx="0" cy="1" rx="22" ry="3" fill="#2D3436" opacity="0.22" />

      {/* Motion streaks behind rear wheel when riding */}
      {isMoving && !isPaused && (
        <motion.g
          animate={{ opacity: [0.2, 0.85, 0.2], x: [-2, -9, -2] }}
          transition={{ duration: 0.7, repeat: Infinity, ease: 'easeOut' }}
        >
          <line x1="-22" y1="-10" x2="-34" y2="-10" stroke={isFlow ? '#FFD93D' : '#FF6B6B'} strokeWidth="2" strokeLinecap="round" />
          <line x1="-20" y1="-16" x2="-29" y2="-16" stroke="#5BB5E0" strokeWidth="1.6" strokeLinecap="round" />
        </motion.g>
      )}

      {/* Wheels */}
      <SpokedWheel cx={-14} spinDuration={spinDuration} />
      <SpokedWheel cx={15} spinDuration={spinDuration} />

      {/* Bike Frame */}
      <path
        d="M -14 -11 L -2 -11 L 8 -23 L -5 -23 Z M -2 -11 L -6 -26 M 8 -23 L 15 -11 M 8 -23 L 10 -27 L 14 -27"
        fill="none"
        stroke="#FF5252"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Saddle */}
      <line x1="-10" y1="-26" x2="-3" y2="-26" stroke="#2D3436" strokeWidth="3" strokeLinecap="round" />

      {/* Warm Headlight glow at peak or downhill */}
      {(isFlow || isDownhill) && (
        <polygon
          points="13,-24 44,-30 44,-14"
          fill="#FFD93D"
          opacity="0.28"
        />
      )}

      {/* Animated Pedaling Crank & Rider Leg */}
      <motion.g
        transform="translate(-2, -11)"
        animate={spinDuration > 0 ? { rotate: 360 } : undefined}
        transition={
          spinDuration > 0
            ? { duration: spinDuration * 1.15, repeat: Infinity, ease: 'linear' }
            : undefined
        }
      >
        <line x1="0" y1="0" x2="4.5" y2="3" stroke="#2D3436" strokeWidth="2" strokeLinecap="round" />
        <circle cx="4.5" cy="3" r="1.8" fill="#FFD93D" stroke="#2D3436" strokeWidth="1" />
      </motion.g>

      {/* Rider Legs (leaning & subtly pumping) */}
      <motion.path
        d="M -6 -26 L 1 -17 L -1 -9"
        fill="none"
        stroke="#2D3436"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={
          isMoving && !isPaused
            ? { d: ['M -6 -26 L 2 -18 L -1 -9', 'M -6 -26 L -1 -16 L -3 -12', 'M -6 -26 L 2 -18 L -1 -9'] }
            : undefined
        }
        transition={{ duration: Math.max(0.4, spinDuration), repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Rider Torso + Arms reaching to bars */}
      <motion.g
        animate={isMoving && !isPaused ? { y: [0, -1.2, 0] } : undefined}
        transition={{ duration: 0.45, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Backpack */}
        <rect x="-12" y="-38" width="6.5" height="9" rx="2.5" fill="#FFD93D" stroke="#2D3436" strokeWidth="1.5" />
        {/* Jacket torso leaning forward */}
        <path
          d="M -7 -26 L 1 -37 L 7 -34 L -1 -25 Z"
          fill="#4A90D9"
          stroke="#2D3436"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Arm to handlebar */}
        <path
          d="M 3 -35 L 9 -30 L 12 -27"
          fill="none"
          stroke="#2D3436"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Head */}
        <circle cx="5.5" cy="-42" r="4.8" fill="#FFE0C2" stroke="#2D3436" strokeWidth="1.5" />
        {/* Cycling Helmet */}
        <path
          d="M 0 -43 Q 5.5 -51 11.5 -43 Z"
          fill="#6BCB77"
          stroke="#2D3436"
          strokeWidth="1.5"
        />
        <line x1="9.5" y1="-43" x2="12.5" y2="-42.5" stroke="#2D3436" strokeWidth="1.6" strokeLinecap="round" />
      </motion.g>
    </g>
  );
}

// ── Forest Pine Tree Detail ─────────────────────────────────────────────────
function PineTree({ x, y, scale = 1, tint = '#2D8B4E' }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <rect x="-1.5" y="-6" width="3" height="6" fill="#5C4033" />
      <polygon points="0,-24 -9,-10 9,-10" fill={tint} />
      <polygon points="0,-18 -11,-5 11,-5" fill="#6BCB77" opacity="0.85" />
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
      {/* Subtle vertical graph grid drop-line */}
      <line
        x1="0"
        y1="0"
        x2="0"
        y2={252 - y}
        stroke="#2D3436"
        strokeOpacity="0.1"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      {/* Pole */}
      <line
        x1="0"
        y1="0"
        x2="0"
        y2={-h}
        stroke="#2D3436"
        strokeWidth={isSummit ? 2.4 : 1.8}
        strokeLinecap="round"
      />
      {/* Pennant */}
      <motion.path
        d={`M 1 ${-h + 1} L ${isSummit ? 20 : 14} ${-h + 6} L 1 ${-h + 12} Z`}
        fill={reached ? (isSummit ? '#FFD93D' : '#6BCB77') : '#FFFFFF'}
        stroke="#2D3436"
        strokeWidth="1.6"
        strokeLinejoin="round"
        animate={
          reached
            ? {
                d: [
                  `M 1 ${-h + 1} L ${isSummit ? 20 : 14} ${-h + 6} L 1 ${-h + 12} Z`,
                  `M 1 ${-h + 1} L ${isSummit ? 18 : 13} ${-h + 7.5} L 1 ${-h + 12} Z`,
                  `M 1 ${-h + 1} L ${isSummit ? 20 : 14} ${-h + 6} L 1 ${-h + 12} Z`,
                ],
              }
            : undefined
        }
        transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* Base marker dot on the ridge */}
      <circle
        cx="0"
        cy="0"
        r={isSummit ? 5.5 : 4}
        fill={reached ? '#FFD93D' : '#FFFFFF'}
        stroke="#2D3436"
        strokeWidth="1.8"
      />
    </g>
  );
}

// ── Main 2D Game Mountain Graph Component ───────────────────────────────────
export function MountainRideGraph({
  altitude = 0,          // 0..100
  zone = 'ready',        // 'ready' | 'climbing' | 'paused_dip' | 'saturated' | 'downhill'
  stopsCount = 0,
  checkpointsReached = 0,
  points = 0,
  graphSamples = [],     // Array of { u, y, kind: 'climb' | 'stop' | 'saturated' | 'downhill' }
  flowSeconds = 0,
  className = '',
  compact = false,
}) {
  const mountainFillD = useMemo(() => buildMountainFillPath(), []);
  const ascentRidgeD = useMemo(() => buildRidgeStrokePath(0, 0.56), []);
  const plateauRidgeD = useMemo(() => buildRidgeStrokePath(0.56, 0.78), []);
  const downhillRidgeD = useMemo(() => buildRidgeStrokePath(0.78, 1.0), []);

  // Compute current horizontal u on the pre-designed mountain based on zone + progress
  const riderU = useMemo(() => {
    const safeAlt = Math.max(0, Math.min(100, altitude));
    if (zone === 'saturated') {
      // Ride smoothly along the Saturated Summit Plateau (0.58 .. 0.76)
      const flowShift = Math.min(0.18, (flowSeconds / 180) * 0.18);
      return 0.58 + flowShift;
    }
    if (zone === 'downhill') {
      // Ride down the right-hand Downhill Descent Slope (0.79 .. 0.95)
      return 0.89;
    }
    // Climbing or paused dip stays along the ascent ridge (0 .. 0.56)
    return (safeAlt / 100) * 0.56;
  }, [altitude, zone, flowSeconds]);

  const riderX = uToX(riderU);
  const riderY = sampleMountainY(riderU);
  const riderAngle = sampleMountainSlopeDeg(riderU);

  const isMoving = zone === 'climbing' || zone === 'saturated' || zone === 'downhill';
  const isPaused = zone === 'paused_dip' || zone === 'ready';
  const isFlow = zone === 'saturated';
  const isDownhill = zone === 'downhill';

  // Sky tint responds to ride state
  const skyGradientClass = isDownhill
    ? 'from-[#CBD8E8] via-[#E2E8F0] to-[#FFF8F0]'
    : isFlow
    ? 'from-[#FFF0B8] via-[#E3F4FF] to-[#FFF8F0]'
    : isPaused
    ? 'from-[#DCE5EE] via-[#EEF3F8] to-[#FFF8F0]'
    : 'from-[#CFE7FF] via-[#E9F4FF] to-[#FFF8F0]';

  // Build polyline of the user's live telemetry path over the mountain
  const tracePoints = useMemo(() => {
    const base = graphSamples.length > 0 ? graphSamples : [{ u: 0, y: sampleMountainY(0), kind: 'climb' }];
    return [...base, { u: riderU, y: riderY, kind: zone }]
      .map((p) => `${uToX(p.u).toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
  }, [graphSamples, riderU, riderY, zone]);

  const stopMarkers = useMemo(
    () => graphSamples.filter((s) => s.kind === 'stop'),
    [graphSamples]
  );

  const zoneBadge = {
    ready: { text: 'At Basecamp · Ready to Pedal', bg: 'bg-white text-navy border-navy/20' },
    climbing: { text: 'Climbing Uphill', bg: 'bg-mint-light text-navy border-mint' },
    paused_dip: { text: 'Stopped · Momentum Dipping', bg: 'bg-sky-light text-navy border-sky-400/50' },
    saturated: { text: 'Summit Saturated · Flow Cruise', bg: 'bg-gold-light text-navy border-gold' },
    downhill: { text: 'Downhill Descent', bg: 'bg-coral-50 text-coral-600 border-coral-200' },
  }[zone] || { text: 'Climbing', bg: 'bg-white text-navy border-navy/20' };

  return (
    <div className={`bg-cream/60 border-2 border-navy rounded-2xl p-3 sm:p-4 space-y-3 flex flex-col justify-between ${className}`}>
      {/* Header Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-base">🚵</span>
          <span className="text-xs sm:text-sm font-black text-navy uppercase tracking-wide">
            Mountain Ride Graph
          </span>
        </div>
        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${zoneBadge.bg}`}>
          {zoneBadge.text}
        </span>
      </div>

      {/* Interactive 2D Game Mountain Canvas */}
      <div className={`relative rounded-xl border-2 border-navy/20 overflow-hidden bg-gradient-to-b ${skyGradientClass}`}>
        {/* HTML Left Elevation Axis Labels (no SVG <text>) */}
        <div className="pointer-events-none absolute left-1.5 top-3 bottom-6 flex flex-col justify-between text-[9px] font-bold text-navy-light/70 z-10">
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
            <linearGradient id="mountainBodyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#88C999" />
              <stop offset="32%" stopColor="#639E73" />
              <stop offset="100%" stopColor="#4A3F3A" />
            </linearGradient>
            <linearGradient id="farPeakGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B8CEE3" />
              <stop offset="100%" stopColor="#E6EFF7" />
            </linearGradient>
          </defs>

          {/* Horizontal Graph Elevation Grid Lines */}
          {[72, 115, 158, 201, 244].map((gy) => (
            <line
              key={gy}
              x1="40"
              y1={gy}
              x2="585"
              y2={gy}
              stroke="#2D3436"
              strokeOpacity="0.1"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          ))}

          {/* Sun / Golden Halo */}
          <motion.circle
            cx={isFlow ? 395 : 105}
            cy="42"
            r={isFlow ? 22 : 18}
            fill="#FFD93D"
            opacity={isDownhill ? 0.45 : 0.9}
            animate={{ scale: [1, 1.07, 1] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <circle cx={isFlow ? 395 : 105} cy="42" r="28" fill="#FFD93D" opacity="0.18" />

          {/* Drifting Parallax Clouds */}
          <motion.g
            animate={{ x: [0, 18, 0] }}
            transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
            opacity="0.85"
          >
            <ellipse cx="200" cy="48" rx="26" ry="9" fill="#FFFFFF" />
            <ellipse cx="216" cy="43" rx="16" ry="8" fill="#FFFFFF" />
          </motion.g>
          <motion.g
            animate={{ x: [0, -16, 0] }}
            transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            opacity="0.75"
          >
            <ellipse cx="485" cy="36" rx="24" ry="8" fill="#FFFFFF" />
            <ellipse cx="470" cy="32" rx="14" ry="7" fill="#FFFFFF" />
          </motion.g>

          {/* Far Mountain Range Layer (Parallax) */}
          <polygon
            points="0,285 75,148 165,198 275,105 375,168 485,84 600,152 600,285"
            fill="url(#farPeakGrad)"
          />
          {/* Far Snow Caps */}
          <polygon points="275,105 256,126 271,122 284,129 294,122" fill="#FFFFFF" opacity="0.85" />
          <polygon points="485,84 464,109 479,104 495,112 507,104" fill="#FFFFFF" opacity="0.85" />

          {/* Secondary Shadow Ridge */}
          <polygon
            points="0,285 110,188 220,218 335,122 440,182 555,106 600,145 600,285"
            fill="#9EB7CE"
            opacity="0.48"
          />

          {/* Foreground Pre-Designed Mountain Mass */}
          <path d={mountainFillD} fill="url(#mountainBodyGrad)" />

          {/* Subtle Rock Facet Highlights on Mountain Face */}
          <polygon points="180,285 245,190 295,285" fill="#3D3430" opacity="0.22" />
          <polygon points="350,285 405,150 475,285" fill="#3D3430" opacity="0.25" />
          <polygon points="270,285 335,195 378,285" fill="#5D7F68" opacity="0.3" />

          {/* Saturated Summit Snow / Glow Crest Strip */}
          <path
            d={plateauRidgeD}
            fill="none"
            stroke="#FFD93D"
            strokeWidth="8"
            strokeLinecap="round"
            opacity={isFlow ? 0.55 : 0.22}
          />

          {/* Pine Trees along Foothills & Valley */}
          <PineTree x={75} y={248} scale={0.95} />
          <PineTree x={118} y={222} scale={0.78} tint="#237240" />
          <PineTree x={198} y={216} scale={0.85} />
          <PineTree x={515} y={224} scale={0.9} tint="#237240" />
          <PineTree x={552} y={248} scale={1.0} />

          {/* Pre-designed Road Track Overlay across all 3 zones */}
          <path
            d={ascentRidgeD}
            fill="none"
            stroke="#FFF8F0"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d={plateauRidgeD}
            fill="none"
            stroke="#FFF3CD"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d={downhillRidgeD}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="4.5"
            strokeDasharray="6 4"
            strokeLinecap="round"
          />

          {/* Live Telemetry Ride Trace (shows every climb, stop-dip, plateau, or downhill!) */}
          <polyline
            points={tracePoints}
            fill="none"
            stroke={isDownhill ? '#FF5252' : isFlow ? '#FFD93D' : '#FF6B6B'}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* 4 Checkpoint Flags along the Ascent */}
          {CHECKPOINT_SPECS.map((cp) => (
            <CheckpointPin
              key={cp.id}
              u={cp.u}
              reached={checkpointsReached >= cp.id}
              isSummit={cp.id === 4}
            />
          ))}

          {/* Stop / Pause Marker Dots on Graph */}
          {stopMarkers.map((s, idx) => (
            <g key={idx} transform={`translate(${uToX(s.u)}, ${s.y})`}>
              <circle cx="0" cy="0" r="5" fill="#FF5252" stroke="#FFFFFF" strokeWidth="1.5" />
              <line x1="-1.5" y1="-2" x2="-1.5" y2="2" stroke="#FFFFFF" strokeWidth="1.2" />
              <line x1="1.5" y1="-2" x2="1.5" y2="2" stroke="#FFFFFF" strokeWidth="1.2" />
            </g>
          ))}

          {/* Animated Cyclist riding along the exact mountain slope */}
          <motion.g
            animate={{ x: riderX, y: riderY }}
            transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          >
            <motion.g
              animate={{ rotate: riderAngle }}
              transition={{ type: 'spring', stiffness: 140, damping: 20 }}
            >
              <CyclistSprite
                isMoving={isMoving}
                isPaused={isPaused}
                isFlow={isFlow}
                isDownhill={isDownhill}
              />
            </motion.g>
          </motion.g>
        </svg>

        {/* Bottom X-Axis Zone Labels */}
        <div className="px-4 py-1.5 bg-white/85 border-t border-navy/10 flex items-center justify-between text-[10px] font-bold text-navy-light">
          <span>🚩 Start</span>
          <span>⛰️ Uphill Climb</span>
          <span className={isFlow ? 'text-navy font-black' : ''}>🔥 Saturated Peak</span>
          <span className={isDownhill ? 'text-coral-600 font-black' : ''}>↘ Downhill</span>
        </div>
      </div>

      {/* 4-Metric Ride Telemetry Strip */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="bg-white border border-navy/15 rounded-xl px-2 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-navy-light">
            Checkpoints
          </div>
          <div className="text-sm sm:text-base font-black text-navy">
            {checkpointsReached} / 4
          </div>
        </div>

        <div className="bg-white border border-navy/15 rounded-xl px-2 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-navy-light">
            Stops
          </div>
          <div className={`text-sm sm:text-base font-black ${stopsCount > 0 ? 'text-coral-500' : 'text-navy'}`}>
            {stopsCount}
          </div>
        </div>

        <div className="bg-white border border-navy/15 rounded-xl px-2 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-navy-light">
            Altitude
          </div>
          <div className="text-sm sm:text-base font-black text-navy">
            {Math.round(altitude)}%
          </div>
        </div>

        <div className="bg-gold-light/70 border border-gold rounded-xl px-2 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-navy-light">
            Points
          </div>
          <div className="text-sm sm:text-base font-black text-navy">
            {points}
          </div>
        </div>
      </div>
    </div>
  );
}
