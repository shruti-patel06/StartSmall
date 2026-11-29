import { useState, useEffect, useRef, useCallback } from 'react';
import { FOCUS_DURATION_SECONDS } from '../constants/experimentEvents';

/**
 * Focus timer using absolute timestamps to prevent drift in background tabs.
 * When allowFlowOvertime is true, hitting 00:00 seamlessly flips into
 * an open-ended Flow Overtime count-up timer instead of abruptly stopping.
 */
export function useFocusTimer({
  durationSeconds = FOCUS_DURATION_SECONDS,
  allowFlowOvertime = false,
  onStart,
  onComplete,
  onEnterFlow,
} = {}) {
  // 'idle' | 'running' | 'paused' | 'flow' | 'flow_paused' | 'completed'
  const [status, setStatus] = useState('idle');
  const [remainingSeconds, setRemainingSeconds] = useState(durationSeconds);
  const [overtimeSeconds, setOvertimeSeconds] = useState(0);

  const endTimestampRef = useRef(null);
  const pausedRemainingMsRef = useRef(durationSeconds * 1000);
  const flowStartTimestampRef = useRef(null);
  const pausedFlowElapsedMsRef = useRef(0);
  const hasStartedOnceRef = useRef(false);
  const hasCompletedRef = useRef(false);

  const onStartRef = useRef(onStart);
  const onCompleteRef = useRef(onComplete);
  const onEnterFlowRef = useRef(onEnterFlow);
  const allowFlowRef = useRef(allowFlowOvertime);
  onStartRef.current = onStart;
  onCompleteRef.current = onComplete;
  onEnterFlowRef.current = onEnterFlow;
  allowFlowRef.current = allowFlowOvertime;

  const syncTimer = useCallback(() => {
    if (endTimestampRef.current) {
      const msLeft = Math.max(0, endTimestampRef.current - Date.now());
      const secsLeft = Math.ceil(msLeft / 1000);
      setRemainingSeconds(secsLeft);

      if (msLeft <= 0 && !hasCompletedRef.current) {
        hasCompletedRef.current = true;
        const completedAt = endTimestampRef.current;
        endTimestampRef.current = null;
        setRemainingSeconds(0);

        if (allowFlowRef.current) {
          flowStartTimestampRef.current = completedAt;
          const initialOvertime = Math.max(0, Math.floor((Date.now() - completedAt) / 1000));
          setOvertimeSeconds(initialOvertime);
          setStatus('flow');
          if (onCompleteRef.current) onCompleteRef.current({ enteringFlow: true });
          if (onEnterFlowRef.current) onEnterFlowRef.current();
        } else {
          setStatus('completed');
          if (onCompleteRef.current) onCompleteRef.current({ enteringFlow: false });
        }
      }
      return;
    }

    if (flowStartTimestampRef.current) {
      const elapsedFlowSecs = Math.max(0, Math.floor((Date.now() - flowStartTimestampRef.current) / 1000));
      setOvertimeSeconds(elapsedFlowSecs);
    }
  }, []);

  useEffect(() => {
    if (status !== 'running' && status !== 'flow') return;

    const intervalId = setInterval(syncTimer, 250);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncTimer();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', syncTimer);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', syncTimer);
    };
  }, [status, syncTimer]);

  const start = useCallback(() => {
    if (status === 'completed') return;

    if (status === 'flow_paused') {
      flowStartTimestampRef.current = Date.now() - pausedFlowElapsedMsRef.current;
      setStatus('flow');
      return;
    }

    const msToRun =
      status === 'paused'
        ? pausedRemainingMsRef.current
        : durationSeconds * 1000;

    endTimestampRef.current = Date.now() + msToRun;
    setStatus('running');

    if (!hasStartedOnceRef.current) {
      hasStartedOnceRef.current = true;
      if (onStartRef.current) {
        onStartRef.current();
      }
    }
  }, [status, durationSeconds]);

  const pause = useCallback(() => {
    if (status === 'running' && endTimestampRef.current) {
      const msLeft = Math.max(0, endTimestampRef.current - Date.now());
      pausedRemainingMsRef.current = msLeft;
      endTimestampRef.current = null;
      setRemainingSeconds(Math.ceil(msLeft / 1000));
      setStatus('paused');
      return;
    }

    if (status === 'flow' && flowStartTimestampRef.current) {
      const elapsedMs = Math.max(0, Date.now() - flowStartTimestampRef.current);
      pausedFlowElapsedMsRef.current = elapsedMs;
      flowStartTimestampRef.current = null;
      setOvertimeSeconds(Math.floor(elapsedMs / 1000));
      setStatus('flow_paused');
    }
  }, [status]);

  const finishFlow = useCallback(() => {
    let finalOvertime = overtimeSeconds;
    if (flowStartTimestampRef.current) {
      finalOvertime = Math.max(0, Math.floor((Date.now() - flowStartTimestampRef.current) / 1000));
    } else if (status === 'flow_paused') {
      finalOvertime = Math.floor(pausedFlowElapsedMsRef.current / 1000);
    }
    flowStartTimestampRef.current = null;
    endTimestampRef.current = null;
    setOvertimeSeconds(finalOvertime);
    setStatus('completed');
    return durationSeconds + finalOvertime;
  }, [overtimeSeconds, status, durationSeconds]);

  const reset = useCallback(() => {
    endTimestampRef.current = null;
    flowStartTimestampRef.current = null;
    pausedRemainingMsRef.current = durationSeconds * 1000;
    pausedFlowElapsedMsRef.current = 0;
    hasCompletedRef.current = false;
    hasStartedOnceRef.current = false;
    setRemainingSeconds(durationSeconds);
    setOvertimeSeconds(0);
    setStatus('idle');
  }, [durationSeconds]);

  const inFlowPhase =
    status === 'flow' ||
    status === 'flow_paused' ||
    (status === 'completed' && overtimeSeconds > 0);

  const elapsedSeconds = inFlowPhase
    ? durationSeconds + overtimeSeconds
    : durationSeconds - remainingSeconds;

  const progressPercent = inFlowPhase
    ? 100
    : Math.min(100, Math.max(0, ((durationSeconds - remainingSeconds) / durationSeconds) * 100));

  return {
    status,
    remainingSeconds,
    overtimeSeconds,
    elapsedSeconds,
    progressPercent,
    isInFlow: status === 'flow' || status === 'flow_paused',
    start,
    pause,
    reset,
    finishFlow,
  };
}
