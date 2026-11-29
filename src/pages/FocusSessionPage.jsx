import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useFlags } from '@flagsmith/flagsmith/react';
import { useSession } from '../context/SessionContext';
import { FLAGS, MUSIC_VARIANTS, MOMENTUM_MODES } from '../flagsmith/flags';
import { EXPERIMENT_EVENTS, FOCUS_DURATION_SECONDS } from '../constants/experimentEvents';
import { useFocusTimer } from '../hooks/useFocusTimer';
import { useStudyMusic } from '../hooks/useStudyMusic';
import { useFullscreen } from '../hooks/useFullscreen';
import { MUSIC_LABELS, playGentleFlowChime } from '../services/musicService';
import { generateMicroRescue } from '../services/aiService';
import { calculateRideScore } from '../services/trailService';
import { motivationalFramingTemplate } from '../prompts/templates';
import { Layout } from '../components/Layout';
import { Timer } from '../components/Timer';
import { Button } from '../components/Button';
import { FlagIcon } from '../components/QuestIcons';
import {
  MountainRideGraph,
  CHECKPOINT_SPECS,
  sampleMountainY,
} from '../components/MountainRideGraph';

export function FocusSessionPage() {
  const navigate = useNavigate();
  const { session, updateSession, trackEvent } = useSession();
  const startedRef = useRef(false);
  const flowTrackedRef = useRef(false);
  const hiddenAtRef = useRef(null);
  const prevStatusRef = useRef('idle');

  useEffect(() => {
    if (!session.taskText) navigate('/task', { replace: true });
  }, [session.taskText, navigate]);

  // ── Feature flags ─────────────────────────────────────────────────────────
  const featureFlags = useFlags([
    FLAGS.FULLSCREEN_FOCUS,
    FLAGS.STUDY_MUSIC,
    FLAGS.ADAPTIVE_MOMENTUM,
    FLAGS.MOMENTUM_TRAIL,
  ]);
  const fullscreenEnabled = featureFlags[FLAGS.FULLSCREEN_FOCUS]?.enabled ?? false;
  const trailFlag = featureFlags[FLAGS.MOMENTUM_TRAIL];
  const trailEnabled = !trailFlag?.id ? true : Boolean(trailFlag?.enabled);
  const musicFlag = featureFlags[FLAGS.STUDY_MUSIC];
  const musicFlagValue = musicFlag?.enabled ? (musicFlag.value || MUSIC_VARIANTS.OFF) : MUSIC_VARIANTS.OFF;
  const flagMusicVariant =
    musicFlagValue === MUSIC_VARIANTS.OFF
      ? MUSIC_VARIANTS.OFF                       // flag disabled → force off, ignore session
      : (session.studyMusicType && session.studyMusicType !== MUSIC_VARIANTS.OFF
          ? session.studyMusicType
          : musicFlagValue);

  const momentumFlag = featureFlags[FLAGS.ADAPTIVE_MOMENTUM];
  const momentumDefined = Boolean(momentumFlag?.id);
  const momentumMode = !momentumDefined
    ? MOMENTUM_MODES.FULL
    : !momentumFlag?.enabled
    ? MOMENTUM_MODES.OFF
    : momentumFlag?.value || MOMENTUM_MODES.FULL;

  const flowOvertimeEnabled =
    momentumMode === MOMENTUM_MODES.FULL || momentumMode === MOMENTUM_MODES.FLOW_ONLY;
  const midRescueEnabled =
    momentumMode === MOMENTUM_MODES.FULL || momentumMode === MOMENTUM_MODES.RESCUE_ONLY;
  const driftRecoveryEnabled = momentumMode !== MOMENTUM_MODES.OFF;

  const [activeMusicType, setActiveMusicType] = useState(flagMusicVariant);
  const [activeStep, setActiveStep] = useState(session.selectedMicroStep || '');
  const [rescueCount, setRescueCount] = useState(0);
  const [rescueLoading, setRescueLoading] = useState(false);
  const [rescueSource, setRescueSource] = useState(null);
  const [driftNotice, setDriftNotice] = useState(null);
  const [singleTabClean, setSingleTabClean] = useState(true);

  // ── Bike Ride Graph Telemetry ─────────────────────────────────────────────
  const [riderAltitude, setRiderAltitude] = useState(0);
  const [stopsCount, setStopsCount] = useState(0);
  const [peakAltitude, setPeakAltitude] = useState(0);
  const [stopMarkers, setStopMarkers] = useState([]);
  const [pointsDelta, setPointsDelta] = useState(0);
  const prevPointsRef = useRef(0);

  useEffect(() => {
    if (flagMusicVariant && flagMusicVariant !== MUSIC_VARIANTS.OFF) {
      setActiveMusicType((prev) =>
        prev === MUSIC_VARIANTS.OFF ? flagMusicVariant : prev
      );
    }
  }, [flagMusicVariant]);

  useEffect(() => {
    if (session.selectedMicroStep && !activeStep) {
      setActiveStep(session.selectedMicroStep);
    }
  }, [session.selectedMicroStep, activeStep]);

  // ── Hooks ─────────────────────────────────────────────────────────────────
  const { elementRef, enterFullscreen, exitFullscreen } = useFullscreen();
  const music = useStudyMusic({ musicType: activeMusicType, autoStart: false });

  const framing = motivationalFramingTemplate({
    variant: 'neutral',
    taskText: session.taskText || '',
    category: session.taskCategory || '',
  });

  const handleTimerStart = useCallback(async () => {
    if (startedRef.current) return;
    startedRef.current = true;

    trackEvent(EXPERIMENT_EVENTS.FOCUS_SESSION_STARTED);

    if (fullscreenEnabled) {
      await enterFullscreen();
    }

    if (activeMusicType !== MUSIC_VARIANTS.OFF) {
      music.play(activeMusicType);
    }
  }, [trackEvent, fullscreenEnabled, enterFullscreen, activeMusicType, music]);

  const handleTimerComplete = useCallback(
    ({ enteringFlow } = {}) => {
      trackEvent(EXPERIMENT_EVENTS.FOCUS_SESSION_COMPLETED);
      updateSession({ timeSpentSeconds: FOCUS_DURATION_SECONDS });

      if (enteringFlow) {
        playGentleFlowChime(music.isMuted ? 0.25 : music.volume);
      } else {
        music.stop();
        exitFullscreen();
      }
    },
    [trackEvent, updateSession, music, exitFullscreen]
  );

  const handleEnterFlow = useCallback(() => {
    if (!flowTrackedRef.current) {
      flowTrackedRef.current = true;
      trackEvent(EXPERIMENT_EVENTS.FLOW_OVERTIME_ENTERED);
    }
  }, [trackEvent]);

  const {
    status,
    remainingSeconds,
    overtimeSeconds,
    progressPercent,
    isInFlow,
    start,
    pause,
    reset,
    finishFlow,
  } = useFocusTimer({
    durationSeconds: FOCUS_DURATION_SECONDS,
    allowFlowOvertime: flowOvertimeEnabled,
    onStart: handleTimerStart,
    onComplete: handleTimerComplete,
    onEnterFlow: handleEnterFlow,
  });

  const remainingSecondsRef = useRef(remainingSeconds);
  remainingSecondsRef.current = remainingSeconds;

  const riderAltitudeRef = useRef(riderAltitude);
  riderAltitudeRef.current = riderAltitude;

  // Real-time 200ms climb (running) vs smooth same-side gravity rollback (paused)
  useEffect(() => {
    if (status === 'idle') {
      setRiderAltitude(0);
      return;
    }
    if (status === 'flow' || status === 'completed') {
      setRiderAltitude(100);
      return;
    }
    if (status === 'flow_paused') {
      return;
    }

    const id = setInterval(() => {
      if (status === 'running') {
        setRiderAltitude((prev) => {
          const rem = Math.max(1, remainingSecondsRef.current);
          const stepPerSec = (100 - prev) / rem;
          return Math.min(100, prev + Math.max(0.06, stepPerSec * 0.2));
        });
      } else if (status === 'paused') {
        // Gravity pulls cyclist BACKWARD down the SAME climb slope while paused
        setRiderAltitude((prev) => Math.max(0, prev - 0.55));
      }
    }, 200);

    return () => clearInterval(id);
  }, [status]);

  // Track peak altitude (draws dashed scar on uphill road if rolled back)
  useEffect(() => {
    if (riderAltitude > peakAltitude) {
      setPeakAltitude(riderAltitude);
    }
  }, [riderAltitude, peakAltitude]);

  // Checkpoints currently held at riderAltitude (slips back if you roll below a flag)
  const checkpointsReached = useMemo(
    () =>
      riderAltitude >= 100
        ? CHECKPOINT_SPECS.length
        : CHECKPOINT_SPECS.filter((cp) => riderAltitude >= cp.thresholdAlt).length,
    [riderAltitude]
  );

  const currentZone =
    status === 'idle'
      ? 'ready'
      : status === 'paused'
      ? 'paused_dip'
      : (status === 'flow' || status === 'flow_paused') && overtimeSeconds >= 60
      ? 'momentum_coast'
      : isInFlow || status === 'completed'
      ? 'saturated'
      : 'climbing';

  // Detect Pause -> record Stop marker on the exact climb point
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;
    if ((prev === 'running' || prev === 'flow') && (status === 'paused' || status === 'flow_paused')) {
      setStopsCount((c) => c + 1);
      const u = isInFlow ? 0.56 : (riderAltitudeRef.current / 100) * 0.56;
      setStopMarkers((markers) => [
        ...markers,
        { u, y: sampleMountainY(u) },
      ]);
    }
  }, [status, isInFlow]);

  // ── Tab-drift detector: same-side rollback for time spent away ────────────
  useEffect(() => {
    if (!driftRecoveryEnabled) return;
    if (status !== 'running' && status !== 'flow') {
      hiddenAtRef.current = null;
      return;
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAtRef.current) {
        const awaySeconds = Math.round((Date.now() - hiddenAtRef.current) / 1000);
        hiddenAtRef.current = null;
        if (awaySeconds >= 5) {
          setSingleTabClean(false);
          setStopsCount((c) => c + 1);

          let slippedPercent = 0;
          if (!isInFlow) {
            const altBefore = riderAltitudeRef.current;
            const altAfter = Math.max(0, altBefore - awaySeconds * 1.1);
            slippedPercent = Math.max(0, Math.round(altBefore - altAfter));
            const u = (altBefore / 100) * 0.56;
            setStopMarkers((markers) => [...markers, { u, y: sampleMountainY(u) }]);
            setRiderAltitude(altAfter);
          }

          setDriftNotice({ awaySeconds, slippedPercent });
          updateSession({ singleTabClean: false });
          trackEvent(EXPERIMENT_EVENTS.TAB_DRIFT_RECOVERED);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [status, driftRecoveryEnabled, isInFlow, trackEvent, updateSession]);

  const liveScore = useMemo(
    () =>
      calculateRideScore({
        altitude: riderAltitude,
        checkpointsReached,
        stopsCount,
        overtimeSeconds,
        singleTabClean,
        feedbackResponse:
          currentZone === 'saturated' || currentZone === 'momentum_coast'
            ? 'completed_small_task'
            : '',
      }),
    [
      riderAltitude,
      checkpointsReached,
      stopsCount,
      overtimeSeconds,
      singleTabClean,
      currentZone,
    ]
  );

  // Track tick-to-tick point delta so user sees live +pts / -pts
  useEffect(() => {
    const diff = liveScore.totalPoints - prevPointsRef.current;
    prevPointsRef.current = liveScore.totalPoints;
    if (liveScore.totalPoints === 0 && status === 'paused') {
      setPointsDelta(0);
    } else if (diff !== 0) {
      setPointsDelta(diff);
    } else if (status !== 'paused') {
      setPointsDelta(0);
    }
  }, [liveScore.totalPoints, status]);

  const buildTelemetrySnapshot = useCallback(
    (overrideZone = null, overrideAltitude = null) => {
      const alt = overrideAltitude !== null ? overrideAltitude : Math.round(riderAltitude);
      const cp =
        alt >= 100
          ? CHECKPOINT_SPECS.length
          : CHECKPOINT_SPECS.filter((c) => alt >= c.thresholdAlt).length;
      return {
        altitude: alt,
        peakAltitude: Math.round(Math.max(peakAltitude, alt)),
        stopsCount,
        checkpointsReached: cp,
        overtimeSeconds,
        singleTabClean,
        stopMarkers,
        zone: overrideZone || currentZone,
      };
    },
    [
      riderAltitude,
      peakAltitude,
      stopsCount,
      overtimeSeconds,
      singleTabClean,
      stopMarkers,
      currentZone,
    ]
  );

  const handleMusicModeChange = useCallback(
    (nextMode) => {
      setActiveMusicType(nextMode);
      updateSession({ studyMusicType: nextMode });
      music.switchMode(nextMode);
    },
    [updateSession, music]
  );

  const handleRescueStep = useCallback(async () => {
    if (rescueLoading) return;
    setRescueLoading(true);
    try {
      const { step, source } = await generateMicroRescue({
        taskText: session.taskText,
        category: session.taskCategory,
        currentStep: activeStep || session.taskText,
        rescueCount,
      });
      setActiveStep(step);
      setRescueSource(source);
      setRescueCount((c) => c + 1);
      updateSession({ selectedMicroStep: step, rescueUsed: true });
      trackEvent(EXPERIMENT_EVENTS.RESCUE_STEP_TRIGGERED);
    } finally {
      setRescueLoading(false);
    }
  }, [
    rescueLoading,
    session.taskText,
    session.taskCategory,
    activeStep,
    rescueCount,
    updateSession,
    trackEvent,
  ]);

  const handleFinishFlow = useCallback(() => {
    const finalOvertime = overtimeSeconds;
    const totalSeconds = finishFlow();
    const finalZone = finalOvertime >= 60 ? 'momentum_coast' : 'saturated';
    updateSession({
      timeSpentSeconds: totalSeconds,
      rideTelemetry: buildTelemetrySnapshot(finalZone, 100),
    });
    music.stop();
    exitFullscreen();
    navigate('/feedback');
  }, [overtimeSeconds, finishFlow, updateSession, buildTelemetrySnapshot, music, exitFullscreen, navigate]);

  const handleCompletedProceed = useCallback(() => {
    updateSession({
      timeSpentSeconds: FOCUS_DURATION_SECONDS,
      rideTelemetry: buildTelemetrySnapshot('saturated', 100),
    });
    navigate('/feedback');
  }, [updateSession, buildTelemetrySnapshot, navigate]);

  const handleReset = useCallback(() => {
    music.stop();
    exitFullscreen();
    startedRef.current = false;
    flowTrackedRef.current = false;
    hiddenAtRef.current = null;
    prevStatusRef.current = 'idle';
    prevPointsRef.current = 0;
    setDriftNotice(null);
    setSingleTabClean(true);
    setRiderAltitude(0);
    setStopsCount(0);
    setPeakAltitude(0);
    setStopMarkers([]);
    setPointsDelta(0);
    updateSession({ singleTabClean: true, rescueUsed: false, rideTelemetry: null });
    reset();
  }, [music, exitFullscreen, reset, updateSession]);

  const handleEndEarly = useCallback(() => {
    const elapsedSeconds =
      status === 'idle' ? 0 : Math.max(1, FOCUS_DURATION_SECONDS - remainingSeconds);
    const rolledAlt = elapsedSeconds < FOCUS_DURATION_SECONDS
      ? Math.max(0, Math.round(riderAltitude - 12))
      : 100;
    const snapshot = buildTelemetrySnapshot(
      elapsedSeconds < FOCUS_DURATION_SECONDS ? 'rollback' : 'saturated',
      rolledAlt
    );
    updateSession({
      timeSpentSeconds: elapsedSeconds,
      rideTelemetry: snapshot,
    });
    music.stop();
    exitFullscreen();
    navigate('/feedback');
  }, [status, remainingSeconds, riderAltitude, buildTelemetrySnapshot, updateSession, music, exitFullscreen, navigate]);

  if (!session.taskText) return null;

  return (
    <div ref={elementRef} className="min-h-screen bg-quest-grid flex flex-col">
      <Layout showStep={3} maxWidthClass={trailEnabled ? 'max-w-5xl' : 'max-w-3xl'}>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="bg-white border-2 border-black rounded-2xl p-5 xs:p-6 sm:p-7 space-y-5"
        >
          {/* Compact Top Task + Controls Strip */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b-2 border-black/15">
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#E63946]">
                {isInFlow
                  ? 'Summit Saturated — Ride your flow state'
                  : status === 'running'
                  ? 'Keep pedaling past the first 60 seconds'
                  : 'Just focus on this one thing'}
              </p>
              <h1 className="font-serif text-lg sm:text-xl font-bold text-black break-words">
                {session.taskText}
              </h1>
              {activeStep && (
                <div className="inline-flex flex-wrap items-center gap-1.5 mt-1 bg-[#FACC15] border-2 border-black rounded-full px-3.5 py-1 text-xs font-bold text-black">
                  <span>
                    {rescueCount > 0 ? '⚡ 15s rescue:' : 'First step:'} {activeStep}
                  </span>
                  {rescueSource === 'ai' && (
                    <span className="text-[10px] font-bold uppercase bg-white border border-black rounded-full px-1.5 py-0.5">
                      ✦ AI
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {midRescueEnabled && (status === 'running' || status === 'paused') && (
                <button
                  type="button"
                  onClick={handleRescueStep}
                  disabled={rescueLoading}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-black bg-[#F8F8F8] hover:bg-[#FACC15] border-2 border-black rounded-full px-3.5 py-1.5 transition-colors disabled:opacity-60"
                >
                  <span>🛟</span>
                  <span>
                    {rescueLoading
                      ? 'Shrinking...'
                      : rescueCount === 0
                      ? 'Frozen? 15s rescue'
                      : 'Shrink once more'}
                  </span>
                </button>
              )}

              {/* Compact music bar */}
              {flagMusicVariant !== MUSIC_VARIANTS.OFF && (
                <div className="flex items-center gap-1.5 bg-[#F8F8F8] border-2 border-black rounded-full px-2.5 py-1">
                  <span
                    className={`inline-block w-2.5 h-2.5 rounded-full ${
                      music.isPlaying ? 'bg-[#1D4ED8] animate-pulse-soft' : 'bg-[#E63946]'
                    }`}
                  />
                  {[
                    { id: MUSIC_VARIANTS.BROWN_NOISE, label: 'Brown' },
                    { id: MUSIC_VARIANTS.LOFI, label: 'Lo-Fi' },
                    { id: MUSIC_VARIANTS.BINAURAL, label: '40Hz' },
                    { id: MUSIC_VARIANTS.OFF, label: 'Off' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => handleMusicModeChange(mode.id)}
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full transition-colors ${
                        activeMusicType === mode.id
                          ? 'bg-[#FACC15] border border-black text-black'
                          : 'text-black/75 hover:text-black'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={music.toggleMute}
                    className="text-xs pl-1"
                    aria-label={music.isMuted ? 'Unmute' : 'Mute'}
                    title={MUSIC_LABELS[activeMusicType]}
                  >
                    {music.isMuted ? '🔇' : '🔊'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Shame-free tab-drift banner */}
          <AnimatePresence>
            {driftNotice && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-[#1D4ED8] border-2 border-black rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 text-white"
              >
                <div className="text-xs sm:text-sm">
                  <span className="font-black text-[#FACC15]">
                    Welcome back ({driftNotice.awaySeconds}s away
                    {driftNotice.slippedPercent > 0 ? ` · slid -${driftNotice.slippedPercent}% down climb` : ''}) — Stop #{stopsCount}.
                  </span>{' '}
                  Pedal back uphill from here:{' '}
                  <span className="font-bold underline decoration-[#FACC15]">
                    {activeStep || session.taskText}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDriftNotice(null)}
                  className="text-xs font-bold text-black bg-[#FACC15] hover:bg-[#FCD34D] border-2 border-black shrink-0 px-3 py-1 rounded-full"
                >
                  Got it
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main Side-by-Side Workspace: Timer LEFT | 2D Mountain Cycling Graph RIGHT */}
          <div
            className={
              trailEnabled
                ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-center'
                : 'max-w-md mx-auto'
            }
          >
            {/* LEFT PANEL — Timer & Controls */}
            <div className={`${trailEnabled ? 'lg:col-span-5' : ''} flex flex-col items-center space-y-4`}>
              <Timer
                status={status}
                remainingSeconds={remainingSeconds}
                overtimeSeconds={overtimeSeconds}
                progressPercent={progressPercent}
                ctaLabel={framing.cta}
                onStart={start}
                onPause={pause}
                onReset={handleReset}
                onFinishFlow={handleFinishFlow}
              />

              {status === 'completed' ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="w-full bg-[#1D4ED8] border-2 border-black rounded-2xl p-4 text-center space-y-2.5 text-white"
                >
                  <div className="inline-flex items-center gap-2 font-serif font-bold text-base">
                    <FlagIcon className="w-5 h-5" />
                    <span>Summit Saturated!</span>
                  </div>
                  <p className="text-xs italic text-white/90">
                    Checkpoint reached. Lock in your points on check-in.
                  </p>
                  <Button variant="primary" size="md" onClick={handleCompletedProceed}>
                    Continue to check-in
                  </Button>
                </motion.div>
              ) : !isInFlow ? (
                <button
                  type="button"
                  onClick={handleEndEarly}
                  className="text-xs font-bold italic text-black/80 hover:text-black underline underline-offset-4"
                >
                  End early and check in
                </button>
              ) : null}
            </div>

            {/* RIGHT PANEL — 2D Mountain Cycling Game Graph */}
            {trailEnabled && (
              <div className="lg:col-span-7">
                <MountainRideGraph
                  altitude={riderAltitude}
                  peakAltitude={peakAltitude}
                  zone={currentZone}
                  stopsCount={stopsCount}
                  checkpointsReached={checkpointsReached}
                  points={liveScore.totalPoints}
                  pointsDelta={pointsDelta}
                  stopMarkers={stopMarkers}
                  flowSeconds={overtimeSeconds}
                />
              </div>
            )}
          </div>
        </motion.div>
      </Layout>
    </div>
  );
}
