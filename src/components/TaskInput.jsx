export function TaskInput({ value, onChange, error, maxLength = 200 }) {
  const remaining = maxLength - value.length;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label
          htmlFor="study-task-input"
          className="block text-sm font-bold text-black"
        >
          Your study task
        </label>
        <span
          className={`text-xs font-bold italic ${
            remaining <= 20 ? 'text-[#E63946]' : 'text-black/75'
          }`}
        >
          {value.length}/{maxLength}
        </span>
      </div>
      <textarea
        id="study-task-input"
        rows={3}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Example: Study Operating Systems — Memory Management"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'task-input-error' : undefined}
        className={`w-full rounded-2xl border-2 bg-[#F8F8F8] px-4 py-3 text-base text-black placeholder:text-black/45 transition-colors focus:bg-white focus:outline-none focus:ring-4 ${
          error
            ? 'border-[#E63946] focus:ring-[#E63946]/30'
            : 'border-black focus:ring-[#1D4ED8]/25'
        }`}
      />
      {error && (
        <p id="task-input-error" role="alert" className="text-sm font-bold text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}
