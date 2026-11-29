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
  const flagMusicVariant =
    (session.studyMusicType && session.studyMusicType !== MUSIC_VARIANTS.OFF
      ? session.studyMusicType
      : null) ||
    featureFlags[FLAGS.STUDY_MUSIC]?.value ||
    MUSIC_VARIANTS.OFF;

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
  const [stopsCount, setStopsCount] = useState(0);
  const [dipOffset, setDipOffset] = useState(0);
  const [peakAltitude, setPeakAltitude] = useState(0);
  const [checkpointsReached, setCheckpointsReached] = useState(0);
  const [graphSamples, setGraphSamples] = useState(() => [
    { u: 0, y: sampleMountainY(0), kind: 'climb' },
  ]);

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

  // Compute live altitude, mountain zone, and telemetry curve
  const remainingFrac = Math.max(0, (100 - progressPercent) / 100);
  const effectiveDip = dipOffset * remainingFrac;
  const currentAltitude =
    isInFlow || status === 'completed'
      ? 100
      : status === 'idle'
      ? 0
      : Math.max(0, Math.min(100, progressPercent - effectiveDip));

  const currentZone =
    status === 'idle'
      ? 'ready'
      : status === 'paused' || status === 'flow_paused'
      ? 'paused_dip'
      : isInFlow || status === 'completed'
      ? 'saturated'
      : 'climbing';

  // Record peak altitude & checkpoint flags passed
  useEffect(() => {
    if (currentAltitude > peakAltitude) {
      setPeakAltitude(currentAltitude);
    }
    const passed = CHECKPOINT_SPECS.filter(
      (cp) => Math.max(currentAltitude, peakAltitude) >= cp.thresholdAlt
    ).length;
    if (passed > checkpointsReached) {
      setCheckpointsReached(passed);
    }
  }, [currentAltitude, peakAltitude, checkpointsReached]);

  // Append telemetry sample whenever rider progresses noticeably
  useEffect(() => {
    if (status !== 'running' && status !== 'flow' && status !== 'completed') return;
    const riderU =
      currentZone === 'saturated'
        ? Math.min(0.76, 0.58 + (overtimeSeconds / 180) * 0.18)
        : (currentAltitude / 100) * 0.56;
    const riderY = sampleMountainY(riderU);

    setGraphSamples((prev) => {
      const last = prev[prev.length - 1];
      if (!last || Math.abs(riderU - last.u) >= 0.045) {
        return [...prev, { u: riderU, y: riderY, kind: currentZone === 'saturated' ? 'saturated' : 'climb' }];
      }
      return prev;
    });
  }, [currentAltitude, currentZone, overtimeSeconds, status]);

  // Detect user clicking Pause -> record Stop marker + subtle dip
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;
    if ((prev === 'running' || prev === 'flow') && (status === 'paused' || status === 'flow_paused')) {
      setStopsCount((c) => c + 1);
      setDipOffset((d) => Math.min(15, d + 4));
      const u = isInFlow ? 0.58 : (currentAltitude / 100) * 0.56;
      setGraphSamples((samples) => [
        ...samples,
        { u, y: sampleMountainY(u), kind: 'stop' },
      ]);
    }
  }, [status, isInFlow, currentAltitude]);

  // ── Shame-free tab-drift detector (logs Stop marker + dips slightly) ──────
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
        if (awaySeconds >= 8) {
          setDriftNotice({ awaySeconds });
          setSingleTabClean(false);
          setStopsCount((c) => c + 1);
          setDipOffset((d) => Math.min(15, d + 5));
          const u = isInFlow ? 0.58 : (currentAltitude / 100) * 0.56;
          setGraphSamples((samples) => [
            ...samples,
            { u, y: sampleMountainY(u), kind: 'stop' },
          ]);
          updateSession({ singleTabClean: false });
          trackEvent(EXPERIMENT_EVENTS.TAB_DRIFT_RECOVERED);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [status, driftRecoveryEnabled, isInFlow, currentAltitude, trackEvent, updateSession]);

  const liveScore = useMemo(
    () =>
      calculateRideScore({
        peakAltitude: Math.max(peakAltitude, currentAltitude),
        checkpointsReached,
        stopsCount,
        overtimeSeconds,
        singleTabClean,
        feedbackResponse:
          currentZone === 'saturated' ? 'completed_small_task' : '',
      }),
    [
      peakAltitude,
      currentAltitude,
      checkpointsReached,
      stopsCount,
      overtimeSeconds,
      singleTabClean,
      currentZone,
    ]
  );

  const buildTelemetrySnapshot = useCallback(
    (overrideZone = null) => ({
      altitude: Math.round(currentAltitude),
      peakAltitude: Math.round(Math.max(peakAltitude, currentAltitude)),
      stopsCount,
      checkpointsReached,
      overtimeSeconds,
      singleTabClean,
      graphSamples,
      zone: overrideZone || currentZone,
    }),
    [
      currentAltitude,
      peakAltitude,
      stopsCount,
      checkpointsReached,
      overtimeSeconds,
      singleTabClean,
      graphSamples,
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
    const totalSeconds = finishFlow();
    updateSession({
      timeSpentSeconds: totalSeconds,
      rideTelemetry: buildTelemetrySnapshot('saturated'),
    });
    music.stop();
    exitFullscreen();
    navigate('/feedback');
  }, [finishFlow, updateSession, buildTelemetrySnapshot, music, exitFullscreen, navigate]);

  const handleCompletedProceed = useCallback(() => {
    updateSession({
      timeSpentSeconds: FOCUS_DURATION_SECONDS,
      rideTelemetry: buildTelemetrySnapshot('saturated'),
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
    setDriftNotice(null);
    setSingleTabClean(true);
    setStopsCount(0);
    setDipOffset(0);
    setPeakAltitude(0);
    setCheckpointsReached(0);
    setGraphSamples([{ u: 0, y: sampleMountainY(0), kind: 'climb' }]);
    updateSession({ singleTabClean: true, rescueUsed: false, rideTelemetry: null });
    reset();
  }, [music, exitFullscreen, reset, updateSession]);

  const handleEndEarly = useCallback(() => {
    const elapsedSeconds =
      status === 'idle' ? 0 : Math.max(1, FOCUS_DURATION_SECONDS - remainingSeconds);
    const snapshot = buildTelemetrySnapshot(
      elapsedSeconds < FOCUS_DURATION_SECONDS ? 'downhill' : 'saturated'
    );
    updateSession({
      timeSpentSeconds: elapsedSeconds,
      rideTelemetry: snapshot,
    });
    music.stop();
    exitFullscreen();
    navigate('/feedback');
  }, [status, remainingSeconds, buildTelemetrySnapshot, updateSession, music, exitFullscreen, navigate]);

  if (!session.taskText) return null;

  return (
    <div ref={elementRef} className="min-h-screen bg-quest-grid flex flex-col">
      <Layout showStep={3} maxWidthClass={trailEnabled ? 'max-w-5xl' : 'max-w-3xl'}>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="bg-white border-2 border-navy rounded-3xl p-5 xs:p-6 sm:p-7 shadow-[0_6px_0_#2D3436] space-y-5"
        >
          {/* Compact Top Task + Controls Strip */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-navy/10">
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-widest text-coral-500">
                {isInFlow
                  ? 'Summit Saturated — Ride your flow state'
                  : status === 'running'
                  ? 'Keep pedaling past the first 60 seconds'
                  : 'Just focus on this one thing'}
              </p>
              <h1 className="text-lg sm:text-xl font-black text-navy break-words">
                {session.taskText}
              </h1>
              {activeStep && (
                <div className="inline-flex flex-wrap items-center gap-1.5 mt-1 bg-gold-light border border-navy/25 rounded-xl px-3 py-1 text-xs font-bold text-navy">
                  <span>
                    {rescueCount > 0 ? '⚡ 15s rescue:' : 'First step:'} {activeStep}
                  </span>
                  {rescueSource === 'ai' && (
                    <span className="text-[10px] font-bold uppercase bg-white border border-navy/20 rounded-full px-1.5 py-0.5">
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
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-navy bg-cream hover:bg-gold-light border border-navy/25 rounded-full px-3 py-1.5 transition-all disabled:opacity-60"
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
                <div className="flex items-center gap-1.5 bg-cream border border-navy/15 rounded-full px-2.5 py-1">
                  <span
                    className={`inline-block w-2 h-2 rounded-full ${
                      music.isPlaying ? 'bg-mint animate-pulse-soft' : 'bg-navy-muted'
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
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full transition-all ${
                        activeMusicType === mode.id
                          ? 'bg-gold-light border border-navy text-navy'
                          : 'text-navy-light hover:text-navy'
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
                className="bg-sky-light border-2 border-sky-400/50 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="text-xs sm:text-sm text-navy">
                  <span className="font-black">
                    Welcome back ({driftNotice.awaySeconds}s away) — Stop #{stopsCount} logged.
                  </span>{' '}
                  Pedal back uphill from here:{' '}
                  <span className="font-bold underline decoration-sky-400">
                    {activeStep || session.taskText}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDriftNotice(null)}
                  className="text-xs font-bold text-navy-light hover:text-navy shrink-0 px-2 py-1 rounded-lg hover:bg-white/60"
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
                  className="w-full bg-mint-light border-2 border-navy rounded-2xl p-4 text-center space-y-2.5"
                >
                  <div className="inline-flex items-center gap-2 font-black text-navy text-base">
                    <FlagIcon className="w-5 h-5" />
                    <span>Summit Saturated!</span>
                  </div>
                  <p className="text-xs text-navy-light">
                    Checkpoint reached. Lock in your points on check-in.
                  </p>
                  <Button variant="mint" size="md" onClick={handleCompletedProceed}>
                    Continue to check-in
                  </Button>
                </motion.div>
              ) : !isInFlow ? (
                <button
                  type="button"
                  onClick={handleEndEarly}
                  className="text-xs font-semibold text-navy-light hover:text-navy underline underline-offset-4"
                >
                  End early and check in
                </button>
              ) : null}
            </div>

            {/* RIGHT PANEL — 2D Mountain Cycling Game Graph */}
            {trailEnabled && (
              <div className="lg:col-span-7">
                <MountainRideGraph
                  altitude={currentAltitude}
                  zone={currentZone}
                  stopsCount={stopsCount}
                  checkpointsReached={checkpointsReached}
                  points={liveScore.totalPoints}
                  graphSamples={graphSamples}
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
