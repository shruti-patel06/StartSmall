import { Link } from 'react-router-dom';
import { CoinIcon } from './QuestIcons';

export function Layout({
  children,
  showStep,
  totalSteps = 5,
  maxWidthClass = 'max-w-3xl',
}) {
  return (
    <div className="min-h-screen bg-quest-grid flex flex-col">
      {/* Minimal header */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-serif font-bold text-xl tracking-tight text-black hover:opacity-80 transition-opacity"
        >
          <CoinIcon className="w-7 h-7" />
          <span>StartSmall</span>
        </Link>

        {showStep && (
          <div className="flex items-center gap-1.5 text-xs font-bold text-black bg-white border-2 border-black rounded-full px-3.5 py-1">
            <span>Stage {showStep}</span>
            <span className="text-[#E63946]">/</span>
            <span>{totalSteps}</span>
          </div>
        )}
      </header>

      <main className={`flex-1 flex flex-col justify-center w-full ${maxWidthClass} mx-auto px-4 sm:px-6 py-4 sm:py-8`}>
        {children}
      </main>
    </div>
  );
}
