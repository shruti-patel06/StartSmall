import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useFlags } from '@flagsmith/flagsmith/react';
import { useSession } from '../context/SessionContext';
import { FLAGS } from '../flagsmith/flags';
import { EXPERIMENT_EVENTS, FOCUS_DURATION_SECONDS } from '../constants/experimentEvents';
import { calculateRideScore, earnTile } from '../services/trailService';
import { Layout } from '../components/Layout';
import { FeedbackForm } from '../components/FeedbackForm';
import { CHECKPOINT_SPECS, MountainRideGraph } from '../components/MountainRideGraph';

function resolveOutcomeTelemetry(telemetry, outcomeId) {
  if (!outcomeId) {
    return {
      altitude: telemetry.altitude,
      peakAltitude: telemetry.peakAltitude,
      checkpointsReached: telemetry.checkpointsReached,
      zone: telemetry.zone,
    };
  }

  if (outcomeId === 'got_distracted_or_stuck') {
    // Decline strictly down the SAME left climb side (never jump across to right side)
    const rolledAlt = Math.max(0, telemetry.altitude - 25);
    return {
      altitude: rolledAlt,
      peakAltitude: Math.max(telemetry.peakAltitude, telemetry.altitude),
      checkpointsReached: CHECKPOINT_SPECS.filter((cp) => rolledAlt >= cp.thresholdAlt).length,
      zone: 'rollback',
    };
  }

  if (outcomeId === 'completed_small_task') {
    const zone = telemetry.overtimeSeconds >= 60 ? 'momentum_coast' : 'saturated';
    return {
      altitude: 100,
      peakAltitude: 100,
      checkpointsReached: CHECKPOINT_SPECS.length,
      zone,
    };
  }

  // 'made_some_progress' — holds current reached altitude
  const alt = telemetry.altitude;
  return {
    altitude: alt,
    peakAltitude: Math.max(telemetry.peakAltitude, alt),
    checkpointsReached:
      alt >= 100
        ? CHECKPOINT_SPECS.length
        : CHECKPOINT_SPECS.filter((cp) => alt >= cp.thresholdAlt).length,
    zone:
      telemetry.overtimeSeconds >= 60
        ? 'momentum_coast'
        : alt >= 100
        ? 'saturated'
        : 'climbing',
  };
}

export function FeedbackPage() {
  const navigate = useNavigate();
  const { session, updateSession, saveLocalFeedback, resetForNewTask, trackEvent } =
    useSession();
  const featureFlags = useFlags([FLAGS.MOMENTUM_TRAIL]);
  const trailFlag = featureFlags[FLAGS.MOMENTUM_TRAIL];
  const trailEnabled = !trailFlag?.id ? true : Boolean(trailFlag?.enabled);

  const [previewOutcome, setPreviewOutcome] = useState('');

  useEffect(() => {
    if (!session.taskText) {
      navigate('/task', { replace: true });
    }
  }, [session.taskText, navigate]);

  const telemetry = useMemo(
    () =>
      session.rideTelemetry || {
        altitude: session.timeSpentSeconds >= FOCUS_DURATION_SECONDS ? 100 : 35,
        peakAltitude: session.timeSpentSeconds >= FOCUS_DURATION_SECONDS ? 100 : 35,
        stopsCount: 0,
        checkpointsReached: session.timeSpentSeconds >= FOCUS_DURATION_SECONDS ? 4 : 1,
        overtimeSeconds: Math.max(0, (session.timeSpentSeconds || 0) - FOCUS_DURATION_SECONDS),
        singleTabClean: session.singleTabClean !== false,
        stopMarkers: [],
        zone: session.timeSpentSeconds >= FOCUS_DURATION_SECONDS ? 'saturated' : 'climbing',
      },
    [session.rideTelemetry, session.timeSpentSeconds, session.singleTabClean]
  );

  const previewOutcomeState = useMemo(
    () => resolveOutcomeTelemetry(telemetry, previewOutcome),
    [telemetry, previewOutcome]
  );

  const previewScore = useMemo(
    () =>
      calculateRideScore({
        altitude: previewOutcomeState.altitude,
        checkpointsReached: previewOutcomeState.checkpointsReached,
        stopsCount: telemetry.stopsCount,
        overtimeSeconds: telemetry.overtimeSeconds,
        singleTabClean: telemetry.singleTabClean,
        feedbackResponse: previewOutcome,
      }),
    [previewOutcomeState, telemetry, previewOutcome]
  );

  if (!session.taskText) {
    return null;
  }

  const handleFinish = (responseId, note) => {
    const resolved = resolveOutcomeTelemetry(telemetry, responseId);
    const finalScore = calculateRideScore({
      altitude: resolved.altitude,
      checkpointsReached: resolved.checkpointsReached,
      stopsCount: telemetry.stopsCount,
      overtimeSeconds: telemetry.overtimeSeconds,
      singleTabClean: telemetry.singleTabClean,
      feedbackResponse: responseId,
    });

    const updatedTelemetry = {
      ...telemetry,
      ...resolved,
      scoreBreakdown: finalScore,
    };

    if (trailEnabled && !session.earnedTileResult && (session.timeSpentSeconds ?? 0) > 0) {
      const timeSpent = session.timeSpentSeconds || 0;
      const result = earnTile({
        flowOvertime: timeSpent > FOCUS_DURATION_SECONDS + 15,
        rescueUsed: Boolean(session.rescueUsed),
        fullDuration: timeSpent >= FOCUS_DURATION_SECONDS,
        singleTabClean: session.singleTabClean !== false,
        survived60s: timeSpent >= 60,
        taskCategory: session.taskCategory,
        sessionPoints: finalScore.totalPoints,
      });
      updateSession({
        earnedTileResult: result,
        rideTelemetry: updatedTelemetry,
      });
      trackEvent(EXPERIMENT_EVENTS.TRAIL_TILE_EARNED);
      if (result.newCamp) {
        trackEvent(EXPERIMENT_EVENTS.TRAIL_CAMP_REACHED);
      }
    } else {
      updateSession({ rideTelemetry: updatedTelemetry });
    }

    saveLocalFeedback(responseId, note);
    trackEvent(EXPERIMENT_EVENTS.FOCUS_SESSION_FEEDBACK_SUBMITTED);
    navigate('/complete');
  };

  const handleStartAnother = () => {
    resetForNewTask();
    navigate('/task');
  };

  return (
    <Layout showStep={4} maxWidthClass={trailEnabled ? 'max-w-5xl' : 'max-w-3xl'}>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="bg-white border-2 border-black rounded-2xl p-5 xs:p-6 sm:p-8 space-y-6"
      >
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-white bg-[#1D4ED8] border-2 border-black rounded-full px-3.5 py-1 mb-3">
            Stage 4 · Quick check-in &amp; Final Ride Outcome
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-black tracking-tight">
            How did that go?
          </h1>
          <p className="mt-1.5 text-sm sm:text-base italic text-black/80">
            Pick your outcome to lock in your summit plateau, steady climb, or same-slope rollback and earn session points.
          </p>
        </div>

        <div className={trailEnabled ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : ''}>
          <div className={trailEnabled ? 'lg:col-span-6' : ''}>
            <FeedbackForm
              alreadySubmitted={session.feedbackSubmitted}
              onSelectOutcome={setPreviewOutcome}
              onSubmitFinish={handleFinish}
              onStartAnother={handleStartAnother}
            />
          </div>

          {trailEnabled && (
            <div className="lg:col-span-6 space-y-3">
              <MountainRideGraph
                altitude={previewOutcomeState.altitude}
                peakAltitude={previewOutcomeState.peakAltitude}
                zone={previewOutcomeState.zone}
                stopsCount={telemetry.stopsCount}
                checkpointsReached={previewOutcomeState.checkpointsReached}
                points={previewScore.totalPoints}
                stopMarkers={telemetry.stopMarkers || []}
                flowSeconds={telemetry.overtimeSeconds}
                compact
              />
              <div className="bg-[#F8F8F8] border-2 border-black rounded-full px-4 py-2 text-xs text-black flex flex-wrap items-center justify-between gap-2">
                <span className="italic font-semibold">
                  {previewOutcomeState.zone === 'momentum_coast'
                    ? 'Momentum Coast! Effortless downhill 2× flow bonus'
                    : previewOutcomeState.zone === 'saturated'
                    ? 'Summit Saturated! (+100 completion bonus)'
                    : previewOutcomeState.zone === 'rollback'
                    ? 'Slid back down climb slope (-25% altitude, +10 honest check-in)'
                    : 'Holding altitude on the climb (+50 progress bonus)'}
                </span>
                <span className="font-black text-[#1D4ED8]">
                  +{previewScore.totalPoints} pts
                </span>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </Layout>
  );
}
