import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useFlags } from '@flagsmith/flagsmith/react';
import { useSession } from '../context/SessionContext';
import { FLAGS } from '../flagsmith/flags';
import { FEEDBACK_OPTIONS } from '../constants/categories';
import { FOCUS_DURATION_SECONDS } from '../constants/experimentEvents';
import { getSessionStats } from '../services/memoryService';
import { Layout } from '../components/Layout';
import { Button } from '../components/Button';
import { FlagIcon, StarIcon } from '../components/QuestIcons';
import { MomentumTrailCard, NewTileCelebration } from '../components/MomentumTrail';
import { MountainRideGraph } from '../components/MountainRideGraph';

export function CompletionPage() {
  const navigate = useNavigate();
  const { session, resetForNewTask } = useSession();
  const featureFlags = useFlags([FLAGS.MOMENTUM_TRAIL]);
  const trailFlag = featureFlags[FLAGS.MOMENTUM_TRAIL];
  const trailEnabled = !trailFlag?.id ? true : Boolean(trailFlag?.enabled);

  useEffect(() => {
    if (!session.taskText) {
      navigate('/', { replace: true });
    }
  }, [session.taskText, navigate]);

  if (!session.taskText) {
    return null;
  }

  const feedbackLabel =
    FEEDBACK_OPTIONS.find((o) => o.id === session.feedbackResponse)?.label ||
    'Session recorded';

  const totalSecs = session.timeSpentSeconds || FOCUS_DURATION_SECONDS;
  const mins = Math.max(1, Math.round(totalSecs / 60));
  const flowBonusMins =
    totalSecs > FOCUS_DURATION_SECONDS + 30
      ? Math.round((totalSecs - FOCUS_DURATION_SECONDS) / 60)
      : 0;
  const { total, completed, streak } = getSessionStats();

  const ride = session.rideTelemetry;
  const scoreBreakdown = ride?.scoreBreakdown;

  const handleAnother = () => {
    resetForNewTask();
    navigate('/task');
  };

  const handleHome = () => {
    resetForNewTask();
    navigate('/');
  };

  return (
    <Layout showStep={5} maxWidthClass={trailEnabled && ride ? 'max-w-5xl' : 'max-w-3xl'}>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="bg-white border-2 border-black rounded-2xl p-5 xs:p-6 sm:p-8 space-y-6"
      >
        <div className="text-center space-y-2">
          <div className="flex justify-center pb-1">
            <motion.div
              initial={{ scale: 0.7, rotate: -8 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="w-14 h-14 rounded-full bg-[#1D4ED8] border-2 border-black flex items-center justify-center"
            >
              <FlagIcon className="w-8 h-8" />
            </motion.div>
          </div>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-black tracking-tight">
            {ride?.zone === 'rollback'
              ? 'Honest ride logged. Reset & climb again.'
              : "You showed up. That's progress."}
          </h1>
          <p className="text-sm sm:text-base italic text-black/80">
            {ride?.zone === 'rollback'
              ? 'Sliding back tracks real friction without erasing your effort — every retry gets lighter.'
              : ride?.zone === 'momentum_coast'
              ? 'You cleared the summit and rode effortless downhill momentum in deep flow.'
              : 'Starting is the hardest part, and you just cleared it.'}
          </p>
          {total > 0 && (
            <div className="pt-1 flex justify-center">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider bg-[#FACC15] border-2 border-black text-black px-4 py-1 rounded-full">
                <span>Session {total}</span>
                <span aria-hidden="true">·</span>
                <span>{streak}-day streak</span>
                {completed > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{completed} finished</span>
                  </>
                )}
              </span>
            </div>
          )}
        </div>

        {/* Main 2-column summary: Left summary + score breakdown | Right final Mountain Ride Graph */}
        <div className={trailEnabled && ride ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : 'space-y-4'}>
          <div className={trailEnabled && ride ? 'lg:col-span-5 space-y-4' : 'space-y-4'}>
            {/* Session summary card */}
            <div className="bg-[#F8F8F8] border-2 border-black rounded-2xl p-4 sm:p-5 text-left space-y-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#E63946]">
                  Original task
                </div>
                <div className="font-serif font-bold text-black break-words">
                  {session.taskText}
                </div>
              </div>

              {session.selectedMicroStep && (
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                    First action
                  </div>
                  <div className="font-semibold text-black text-sm">
                    {session.selectedMicroStep}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-black/75">
                    Time spent
                  </div>
                  <div className="font-bold text-black text-sm">
                    {mins} min
                    {flowBonusMins > 0 && (
                      <span className="ml-1.5 inline-block text-[11px] font-bold bg-[#1D4ED8] border border-black text-white px-2 py-0.5 rounded-full">
                        +{flowBonusMins}m Flow
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-black/75">
                    Check-in
                  </div>
                  <div className="font-bold text-black text-sm">{feedbackLabel}</div>
                </div>
              </div>
            </div>

            {/* Session Score Breakdown */}
            {trailEnabled && scoreBreakdown && (
              <div className="bg-[#FACC15] border-2 border-black rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-serif font-bold text-black text-base">🏆 Points Earned</span>
                  <span className="font-serif font-bold text-black text-lg">
                    +{scoreBreakdown.totalPoints} pts
                  </span>
                </div>
                <div className="space-y-1 text-black font-semibold">
                  <div className="flex justify-between">
                    <span>Climb elevation ({ride.peakAltitude}%)</span>
                    <span className="font-bold">+{scoreBreakdown.climbPts}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Checkpoints ({ride.checkpointsReached}/4 flags)</span>
                    <span className="font-bold">+{scoreBreakdown.checkpointPts}</span>
                  </div>
                  {scoreBreakdown.flowPts > 0 && (
                    <div className="flex justify-between">
                      <span>Flow overtime bonus</span>
                      <span className="font-bold">+{scoreBreakdown.flowPts}</span>
                    </div>
                  )}
                  {scoreBreakdown.singleTabPts > 0 && (
                    <div className="flex justify-between">
                      <span>Single-tab focus bonus</span>
                      <span className="font-bold">+{scoreBreakdown.singleTabPts}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>
                      Outcome ({scoreBreakdown.outcomeZone === 'momentum_coast'
                        ? 'Momentum Coast'
                        : scoreBreakdown.outcomeZone === 'saturated'
                        ? 'Summit Saturated'
                        : scoreBreakdown.outcomeZone === 'rollback'
                        ? 'Slid Back'
                        : 'Progress'})
                    </span>
                    <span className="font-bold">+{scoreBreakdown.outcomePts}</span>
                  </div>
                  {scoreBreakdown.stopPenalty > 0 && (
                    <div className="flex justify-between text-[#DC2626] font-bold">
                      <span>Stops drag ({ride.stopsCount} stops)</span>
                      <span>-{scoreBreakdown.stopPenalty}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {trailEnabled && session.earnedTileResult && (
              <NewTileCelebration
                tile={session.earnedTileResult.tile}
                newCamp={session.earnedTileResult.newCamp}
                campName={session.earnedTileResult.campName}
                trailLength={session.earnedTileResult.trailLength}
              />
            )}
          </div>

          {trailEnabled && ride && (
            <div className="lg:col-span-7 space-y-4">
              <MountainRideGraph
                altitude={ride.altitude}
                peakAltitude={ride.peakAltitude}
                zone={ride.zone}
                stopsCount={ride.stopsCount}
                checkpointsReached={ride.checkpointsReached}
                points={scoreBreakdown?.totalPoints ?? 0}
                stopMarkers={ride.stopMarkers || []}
                flowSeconds={ride.overtimeSeconds}
              />
              <MomentumTrailCard showMountainMap={false} />
            </div>
          )}

          {trailEnabled && !ride && (
            <MomentumTrailCard showMountainMap={false} />
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Button
            variant="primary"
            size="lg"
            onClick={handleAnother}
            className="flex-1 inline-flex items-center justify-center gap-2"
          >
            <StarIcon className="w-5 h-5" />
            <span>Start another small task</span>
          </Button>
          <Button
            variant="secondary"
            size="lg"
            onClick={handleHome}
            className="flex-1"
          >
            Back to home
          </Button>
        </div>
      </motion.div>
    </Layout>
  );
}
