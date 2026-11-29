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
import { MountainRideGraph } from '../components/MountainRideGraph';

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
        graphSamples: [{ u: 0, y: 244, kind: 'climb' }],
        zone: session.timeSpentSeconds >= FOCUS_DURATION_SECONDS ? 'saturated' : 'climbing',
      },
    [session.rideTelemetry, session.timeSpentSeconds, session.singleTabClean]
  );

  // Live preview of final mountain state & points as user picks feedback
  const previewScore = useMemo(
    () =>
      calculateRideScore({
        peakAltitude: telemetry.peakAltitude,
        checkpointsReached: telemetry.checkpointsReached,
        stopsCount: telemetry.stopsCount,
        overtimeSeconds: telemetry.overtimeSeconds,
        singleTabClean: telemetry.singleTabClean,
        feedbackResponse: previewOutcome,
      }),
    [telemetry, previewOutcome]
  );

  const displayZone = previewOutcome
    ? previewScore.outcomeZone
    : telemetry.zone;

  if (!session.taskText) {
    return null;
  }

  const handleFinish = (responseId, note) => {
    const finalScore = calculateRideScore({
      peakAltitude: telemetry.peakAltitude,
      checkpointsReached: telemetry.checkpointsReached,
      stopsCount: telemetry.stopsCount,
      overtimeSeconds: telemetry.overtimeSeconds,
      singleTabClean: telemetry.singleTabClean,
      feedbackResponse: responseId,
    });

    const updatedTelemetry = {
      ...telemetry,
      zone: finalScore.outcomeZone,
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
        className="bg-white border-2 border-navy rounded-3xl p-5 xs:p-6 sm:p-8 shadow-[0_6px_0_#2D3436] space-y-6"
      >
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-navy-light bg-cream border border-navy/15 rounded-full px-3 py-1 mb-3">
            Stage 4 · Quick check-in &amp; Final Ride Outcome
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-navy tracking-tight">
            How did that go?
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-navy-light">
            Pick your outcome to lock in your summit finish or downhill descent and earn your session points.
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
                altitude={telemetry.altitude}
                zone={displayZone}
                stopsCount={telemetry.stopsCount}
                checkpointsReached={telemetry.checkpointsReached}
                points={previewScore.totalPoints}
                graphSamples={telemetry.graphSamples}
                flowSeconds={telemetry.overtimeSeconds}
                compact
              />
              <div className="bg-cream border border-navy/15 rounded-xl px-4 py-2.5 text-xs text-navy-light flex flex-wrap items-center justify-between gap-2">
                <span>
                  {displayZone === 'saturated'
                    ? 'Summit Saturated! (+100 completion bonus)'
                    : displayZone === 'downhill'
                    ? 'Rolling downhill from distraction (+15 honest check-in)'
                    : 'Holding altitude on the ridge (+50 progress bonus)'}
                </span>
                <span className="font-black text-navy">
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
