import { useState, useEffect, useCallback, useRef } from 'react';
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
import { motivationalFramingTemplate } from '../prompts/templates';
import { Layout } from '../components/Layout';
import { Timer } from '../components/Timer';
import { Button } from '../components/Button';
import { FlagIcon } from '../components/QuestIcons';
import { TrailPreview } from '../components/MomentumTrail';

export function FocusSessionPage() {
  const navigate = useNavigate();
  const { session, updateSession, trackEvent } = useSession();
  const startedRef = useRef(false);
  const flowTrackedRef = useRef(false);
  const hiddenAtRef = useRef(null);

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

  // Respect adaptive_momentum when defined in Flagsmith; default to FULL if not yet created in project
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
        // Keep music & fullscreen running seamlessly so we never break focus flow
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

  // ── Shame-free tab-drift welcome-back detector ────────────────────────────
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
          updateSession({ singleTabClean: false });
          trackEvent(EXPERIMENT_EVENTS.TAB_DRIFT_RECOVERED);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [status, driftRecoveryEnabled, trackEvent, updateSession]);

  const handleMusicModeChange = useCallback(
    (nextMode) => {
      setActiveMusicType(nextMode);
      updateSession({ studyMusicType: nextMode });
      music.switchMode(nextMode);
    },
    [updateSession, music]
  );

  // Mid-sprint panic rescue: halves step into a 15-second action without stopping timer/music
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
    updateSession({ timeSpentSeconds: totalSeconds });
    music.stop();
    exitFullscreen();
    navigate('/feedback');
  }, [finishFlow, updateSession, music, exitFullscreen, navigate]);

  const handleReset = useCallback(() => {
    music.stop();
    exitFullscreen();
    startedRef.current = false;
    flowTrackedRef.current = false;
    hiddenAtRef.current = null;
    setDriftNotice(null);
    setSingleTabClean(true);
    updateSession({ singleTabClean: true, rescueUsed: false });
    reset();
  }, [music, exitFullscreen, reset, updateSession]);

  const handleEndEarly = useCallback(() => {
    const elapsedSeconds =
      status === 'idle' ? 0 : Math.max(1, FOCUS_DURATION_SECONDS - remainingSeconds);
    updateSession({ timeSpentSeconds: elapsedSeconds });
    music.stop();
    exitFullscreen();
    navigate('/feedback');
  }, [status, remainingSeconds, updateSession, music, exitFullscreen, navigate]);

  if (!session.taskText) return null;

  return (
    <div ref={elementRef} className="min-h-screen bg-quest-grid flex flex-col">
      <Layout showStep={3}>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="bg-white border-2 border-navy rounded-3xl p-5 xs:p-6 sm:p-8 shadow-[0_6px_0_#2D3436] space-y-6 sm:space-y-7"
        >
          {/* Header */}
          <div className="text-center space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-widest text-coral-500">
              {isInFlow
                ? 'You broke through — ride your flow state'
                : status === 'running'
                ? 'Survive the first 60 seconds. It gets easier.'
                : 'Just focus on this one thing'}
            </p>
            <h1 className="text-xl sm:text-2xl font-black text-navy break-words">
              {session.taskText}
            </h1>

            {activeStep && (
              <motion.div
                key={activeStep}
                initial={{ opacity: 0.6, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="inline-flex flex-col sm:flex-row items-center gap-1.5 mt-2 bg-gold-light border-2 border-navy rounded-2xl px-4 py-2 text-sm font-bold text-navy max-w-full"
              >
                <span>
                  {rescueCount > 0 ? '⚡ 15s rescue step:' : 'First step:'} {activeStep}
                </span>
                {rescueSource === 'ai' && (
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-white border border-navy/25 rounded-full px-2 py-0.5 shrink-0">
                    ✦ AI Shrunk
                  </span>
                )}
              </motion.div>
            )}

            {/* Mid-sprint panic rescue button — solves freezing mid-timer */}
            {midRescueEnabled && (status === 'running' || status === 'paused') && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleRescueStep}
                  disabled={rescueLoading}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-light hover:text-navy bg-cream hover:bg-gold-light/70 border border-navy/25 rounded-full px-3.5 py-1.5 transition-all disabled:opacity-60"
                >
                  <span>🛟</span>
                  <span>
                    {rescueLoading
                      ? 'Shrinking step...'
                      : rescueCount === 0
                      ? 'Still frozen? Shrink step to 15 seconds'
                      : 'Still too big? Shrink it once more'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Shame-free tab-drift welcome back banner */}
          <AnimatePresence>
            {driftNotice && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-sky-light border-2 border-sky-400/50 rounded-2xl px-4 py-3 flex items-start justify-between gap-3"
              >
                <div className="text-xs sm:text-sm text-navy leading-snug">
                  <span className="font-black">
                    Welcome back ({driftNotice.awaySeconds}s away) — zero guilt.
                  </span>{' '}
                  Your session stayed alive. Pick up right here:{' '}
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

          {/* Music mode switcher & volume controls */}
          <AnimatePresence>
            {flagMusicVariant !== MUSIC_VARIANTS.OFF && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-cream border border-navy/15 rounded-2xl px-4 py-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-navy">
                    <span
                      className={`inline-block w-2 h-2 rounded-full ${
                        music.isPlaying
                          ? 'bg-mint animate-pulse-soft'
                          : 'bg-navy-muted'
                      }`}
                    />
                    <span>{MUSIC_LABELS[activeMusicType]}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={music.isMuted ? 0 : music.volume}
                      onChange={(e) => music.changeVolume(Number(e.target.value))}
                      className="w-20 sm:w-28 accent-coral-400"
                      aria-label="Music volume"
                    />
                    <button
                      type="button"
                      onClick={music.toggleMute}
                      className="text-sm font-bold text-navy-light hover:text-navy"
                      aria-label={music.isMuted ? 'Unmute' : 'Mute'}
                    >
                      {music.isMuted ? '🔇' : '🔊'}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: MUSIC_VARIANTS.BROWN_NOISE, label: 'Brown noise' },
                    { id: MUSIC_VARIANTS.LOFI, label: 'Lo-fi chords' },
                    { id: MUSIC_VARIANTS.BINAURAL, label: '40Hz Binaural' },
                    { id: MUSIC_VARIANTS.OFF, label: 'Off' },
                  ].map((mode) => {
                    const active = activeMusicType === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => handleMusicModeChange(mode.id)}
                        className={`text-xs font-bold px-2.5 py-1 rounded-full border transition-all ${
                          active
                            ? 'border-navy bg-gold-light text-navy'
                            : 'border-navy/20 bg-white text-navy-light hover:border-navy'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Live Momentum Trail forge bar */}
          {trailEnabled && (
            <TrailPreview
              forgePercent={isInFlow || status === 'completed' ? 100 : progressPercent}
              singleTabClean={singleTabClean}
              isPausedByDrift={Boolean(driftNotice)}
              isActive={status === 'running' || status === 'flow'}
              isInFlow={isInFlow}
            />
          )}

          {/* Timer */}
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

          {/* Completion (when adaptive flow overtime is disabled) */}
          {status === 'completed' ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-mint-light border-2 border-navy rounded-2xl p-5 text-center space-y-3"
            >
              <div className="inline-flex items-center gap-2 font-black text-navy text-lg">
                <FlagIcon className="w-6 h-6" />
                <span>Checkpoint reached!</span>
              </div>
              <p className="text-sm text-navy-light">
                You started when you didn&apos;t feel like it. That&apos;s what discipline looks like.
              </p>
              <Button variant="mint" size="lg" onClick={() => navigate('/feedback')}>
                Continue to check-in
              </Button>
            </motion.div>
          ) : !isInFlow ? (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={handleEndEarly}
                className="text-xs font-semibold text-navy-light hover:text-navy underline underline-offset-4"
              >
                End early and check in
              </button>
            </div>
          ) : null}
        </motion.div>
      </Layout>
    </div>
  );
}
