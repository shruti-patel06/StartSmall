/**
 * Momentum Trail Service
 * --------------------------------------------------------------------------
 * Persists the user's ever-growing landscape trail in localStorage.
 * Each completed focus session earns a unique terrain tile.
 * The trail NEVER shrinks — it only grows, creating positive sunk-cost.
 *
 * Psychology: Cumulative Score > Fragile Streak  (Substack research)
 *   • Missing a day doesn't destroy anything → no shame loops
 *   • Visual accumulation triggers endowment effect → "this is mine"
 *   • Goal-gradient effect: approaching a Camp milestone accelerates effort
 */

import { getJSON, setJSON } from './storageService';

const TRAIL_KEY = 'startsmall_momentum_trail';

// ── Tile types with rarity weights ──────────────────────────────────────────
// Tile type assignment is semi-random, biased by session quality signals.
export const TILE_TYPES = {
  MEADOW:   { id: 'meadow',   emoji: '🌿', label: 'Meadow',       color: '#6BCB77', weight: 30 },
  FOREST:   { id: 'forest',   emoji: '🌲', label: 'Pine Forest',   color: '#2D8B4E', weight: 20 },
  RIVER:    { id: 'river',    emoji: '🌊', label: 'River Crossing', color: '#5BB5E0', weight: 15 },
  BRIDGE:   { id: 'bridge',   emoji: '🌉', label: 'Stone Bridge',  color: '#B8860B', weight: 10 },
  CAMPFIRE: { id: 'campfire', emoji: '🔥', label: 'Campfire Rest',  color: '#FF6B6B', weight: 10 },
  SUMMIT:   { id: 'summit',   emoji: '⛰️', label: 'Mountain Peak',  color: '#7C6AA0', weight: 8  },
  STARFALL: { id: 'starfall', emoji: '✨', label: 'Starfall Glade', color: '#FFD93D', weight: 5  },
  AURORA:   { id: 'aurora',   emoji: '🌌', label: 'Aurora Ridge',   color: '#9B59B6', weight: 2  },
};

const ALL_TILES = Object.values(TILE_TYPES);

// ── Milestones (Camps) — every 5 tiles ──────────────────────────────────────
export const CAMP_INTERVAL = 5;

export const CAMP_NAMES = [
  'Basecamp',         // 5 tiles
  'Fern Hollow',      // 10
  'Echo Ridge',       // 15
  'Misty Summit',     // 20
  'Ember Clearing',   // 25
  'Starfall Peak',    // 30
  'Aurora Plateau',   // 35
  'Infinite Trail',   // 40+
];

export function getCampName(campIndex) {
  return CAMP_NAMES[Math.min(campIndex, CAMP_NAMES.length - 1)] || 'The Horizon';
}

// ── Core data access ────────────────────────────────────────────────────────

/**
 * @returns {{ tiles: Tile[], camps: number, createdAt: string }}
 */
export function getTrail() {
  const fallback = { tiles: [], camps: 0, totalPoints: 0, createdAt: new Date().toISOString() };
  const data = getJSON(TRAIL_KEY, fallback, 'localStorage');
  return { totalPoints: 0, ...data };
}

export function saveTrail(trail) {
  setJSON(TRAIL_KEY, trail, 'localStorage');
}

// ── Tile earning logic ──────────────────────────────────────────────────────

/**
 * Picks a tile type based on session quality signals.
 * Better sessions (Flow Overtime, Single-Tab Focus, Full Sprint) bias toward rarer tiles.
 *
 * @param {{ flowOvertime?: boolean, rescueUsed?: boolean, fullDuration?: boolean, singleTabClean?: boolean, survived60s?: boolean }} signals
 */
export function pickTileType(signals = {}) {
  const {
    flowOvertime = false,
    rescueUsed = false,
    fullDuration = true,
    singleTabClean = true,
    survived60s = true,
  } = signals;

  // Sessions under 60s earn a gentle starter Meadow tile (never farms rare tiles)
  if (!survived60s) {
    return TILE_TYPES.MEADOW;
  }

  // Build a weighted pool, boosting rare tiles for quality signals
  const pool = [];
  for (const tile of ALL_TILES) {
    let w = tile.weight;

    // Flow overtime → boost Summit + Aurora + Starfall
    if (flowOvertime && (tile.id === 'summit' || tile.id === 'aurora' || tile.id === 'starfall')) {
      w *= 4;
    }
    // Single-tab unbroken focus → boost Aurora + Starfall + Forest
    if (singleTabClean && (tile.id === 'aurora' || tile.id === 'starfall')) {
      w *= 2;
    }
    // Rescue used → boost Bridge (you built a bridge over your freeze!)
    if (rescueUsed && tile.id === 'bridge') {
      w *= 5;
    }
    // Full duration completion → slight boost to Campfire
    if (fullDuration && tile.id === 'campfire') {
      w *= 2;
    }

    for (let i = 0; i < w; i++) pool.push(tile);
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Calculates session bike-climb points from telemetry + feedback outcome.
 */
export function calculateRideScore({
  peakAltitude = 0,
  checkpointsReached = 0,
  stopsCount = 0,
  overtimeSeconds = 0,
  singleTabClean = true,
  feedbackResponse = '',
} = {}) {
  const climbPts = Math.round(Math.min(100, Math.max(0, peakAltitude)) * 1.5);
  const checkpointPts = checkpointsReached * 30;
  const flowPts = Math.min(120, Math.floor(overtimeSeconds / 15) * 10);
  const singleTabPts = singleTabClean && peakAltitude >= 20 ? 30 : 0;
  const stopPenalty = Math.min(climbPts, stopsCount * 10);

  let outcomePts = 0;
  let outcomeZone = 'climbing';
  if (feedbackResponse === 'completed_small_task') {
    outcomePts = 100;
    outcomeZone = 'saturated';
  } else if (feedbackResponse === 'made_some_progress') {
    outcomePts = 50;
    outcomeZone = peakAltitude >= 95 ? 'saturated' : 'climbing';
  } else if (feedbackResponse === 'got_distracted_or_stuck') {
    outcomePts = 15;
    outcomeZone = 'downhill';
  }

  const totalPoints = Math.max(
    10,
    climbPts + checkpointPts + flowPts + singleTabPts + outcomePts - stopPenalty
  );

  return {
    totalPoints,
    climbPts,
    checkpointPts,
    flowPts,
    singleTabPts,
    stopPenalty,
    outcomePts,
    outcomeZone,
  };
}

/**
 * Adds a new tile to the trail after a completed session.
 * Returns the new tile, camp milestone state, and updated score totals.
 */
export function earnTile(sessionData = {}) {
  const trail = getTrail();
  const tileType = pickTileType(sessionData);
  const sessionPoints = Number(sessionData.sessionPoints) || 0;

  const newTile = {
    type: tileType.id,
    emoji: tileType.emoji,
    label: tileType.label,
    color: tileType.color,
    earnedAt: new Date().toISOString(),
    category: sessionData.taskCategory || 'general',
    singleTabClean: Boolean(sessionData.singleTabClean),
    flowOvertime: Boolean(sessionData.flowOvertime),
    sessionPoints,
    sessionIndex: trail.tiles.length,
  };

  trail.tiles.push(newTile);
  trail.totalPoints = (trail.totalPoints || 0) + sessionPoints;

  // Check camp milestone
  const prevCamps = Math.floor((trail.tiles.length - 1) / CAMP_INTERVAL);
  const newCamps = Math.floor(trail.tiles.length / CAMP_INTERVAL);
  const newCamp = newCamps > prevCamps;
  const campName = newCamp ? getCampName(newCamps - 1) : null;
  trail.camps = newCamps;

  saveTrail(trail);

  return {
    tile: newTile,
    newCamp,
    campName,
    trailLength: trail.tiles.length,
    sessionPoints,
    totalPoints: trail.totalPoints,
  };
}

// ── Progress helpers ────────────────────────────────────────────────────────

export function getTilesUntilNextCamp() {
  const trail = getTrail();
  const current = trail.tiles.length;
  return CAMP_INTERVAL - (current % CAMP_INTERVAL);
}

export function getNextCampName() {
  const trail = getTrail();
  const nextCampIndex = Math.floor(trail.tiles.length / CAMP_INTERVAL);
  return getCampName(nextCampIndex);
}

export function getTrailStats() {
  const trail = getTrail();
  const total = trail.tiles.length;
  const camps = Math.floor(total / CAMP_INTERVAL);
  const untilNextCamp = CAMP_INTERVAL - (total % CAMP_INTERVAL);
  const nextCampName = getCampName(camps);

  // Count tile type distribution
  const distribution = {};
  trail.tiles.forEach((t) => {
    distribution[t.type] = (distribution[t.type] || 0) + 1;
  });

  // Find rarest tile earned
  const rarestTile = trail.tiles.length > 0
    ? trail.tiles.reduce((rarest, t) => {
        const tileInfo = ALL_TILES.find((at) => at.id === t.type);
        const rarestInfo = ALL_TILES.find((at) => at.id === rarest.type);
        return (tileInfo?.weight || 100) < (rarestInfo?.weight || 100) ? t : rarest;
      })
    : null;

  return {
    total,
    camps,
    totalPoints: trail.totalPoints || 0,
    untilNextCamp,
    nextCampName,
    distribution,
    rarestTile,
    tiles: trail.tiles,
  };
}
