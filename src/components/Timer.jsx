import { motion } from 'framer-motion';
import { Button } from './Button';

function formatMMSS(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function Timer({
  status,
  remainingSeconds,
  overtimeSeconds = 0,
  progressPercent,
  ctaLabel = 'Start timer',
  onStart,
  onPause,
  onReset,
  onFinishFlow,
}) {
  const radius = 94;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (progressPercent / 100) * circumference;

  const isFlow = status === 'flow' || status === 'flow_paused';
  const strokeColor =
    isFlow || status === 'completed' ? '#1D4ED8' : '#E63946';

  return (
    <div className="flex flex-col items-center space-y-6">
      {/* Circular countdown / flow ring */}
      <div className="relative flex items-center justify-center w-44 h-44 xs:w-52 xs:h-52 sm:w-64 sm:h-64">
        <svg
          className="w-full h-full -rotate-90"
          viewBox="0 0 220 220"
          aria-hidden="true"
        >
          {/* Bauhaus corner primary dots around the dial */}
          <circle cx="18" cy="18" r="7" fill="#E63946" />
          <circle cx="202" cy="18" r="7" fill="#1D4ED8" />
          <circle cx="202" cy="202" r="7" fill="#FACC15" stroke="#000000" strokeWidth="1.5" />
          <circle cx="18" cy="202" r="5" fill="#000000" />
          {/* Track */}
          <circle
            cx="110"
            cy="110"
            r={radius}
            fill="#FFFFFF"
            stroke="#F8F8F8"
            strokeWidth="16"
          />
          <circle
            cx="110"
            cy="110"
            r={radius + 8}
            fill="none"
            stroke="#000000"
            strokeWidth="2"
          />
          {/* Progress */}
          <motion.circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={circumference}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.3, ease: 'linear' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-serif text-4xl xs:text-5xl sm:text-6xl font-bold tracking-tight tabular-nums text-black"
            aria-live="off"
          >
            {isFlow ? `+${formatMMSS(overtimeSeconds)}` : formatMMSS(remainingSeconds)}
          </span>
          <span
            className={`mt-1.5 text-xs font-bold italic uppercase tracking-widest ${
              status === 'flow' ? 'text-[#1D4ED8]' : 'text-black/75'
            }`}
          >
            {status === 'idle' && 'Ready'}
            {status === 'running' && 'Focusing'}
            {status === 'paused' && 'Paused'}
            {status === 'flow' && 'In Flow'}
            {status === 'flow_paused' && 'Flow Paused'}
            {status === 'completed' && 'Done!'}
          </span>
        </div>
      </div>

      {/* Flow milestone badge */}
      {isFlow && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 bg-[#FCD34D] border-2 border-black rounded-full px-4 py-1.5 text-xs font-bold text-black text-center"
        >
          <span>🔥 5 min cleared — riding flow (stop anytime)</span>
        </motion.div>
      )}

      {/* Screen-reader friendly milestone announcements */}
      <div className="sr-only" aria-live="polite">
        {status === 'running' && 'Focus timer started.'}
        {status === 'paused' && 'Focus timer paused.'}
        {status === 'flow' && 'First five minutes completed. Continuing in flow overtime.'}
        {status === 'completed' && 'Focus session completed.'}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {(status === 'idle' || status === 'paused') && (
          <Button variant="primary" size="lg" onClick={onStart}>
            {status === 'paused' ? 'Resume' : ctaLabel}
          </Button>
        )}

        {status === 'running' && (
          <Button variant="gold" size="lg" onClick={onPause}>
            Pause
          </Button>
        )}

        {status !== 'idle' && status !== 'completed' && !isFlow && (
          <Button variant="secondary" size="lg" onClick={onReset}>
            Reset
          </Button>
        )}

        {status === 'flow' && (
          <>
            <Button variant="mint" size="lg" onClick={onFinishFlow}>
              Finish &amp; check in
            </Button>
            <Button variant="secondary" size="lg" onClick={onPause}>
              Pause
            </Button>
          </>
        )}

        {status === 'flow_paused' && (
          <>
            <Button variant="mint" size="lg" onClick={onStart}>
              Resume flow
            </Button>
            <Button variant="secondary" size="lg" onClick={onFinishFlow}>
              Finish &amp; check in
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
