import { motion } from 'framer-motion';
import { TASK_CATEGORIES } from '../constants/categories';
import { CategoryIcon } from './QuestIcons';

export function CategorySelector({ selected, onSelect, error }) {
  return (
    <div className="space-y-2.5">
      <span className="block text-sm font-bold text-black">
        Pick a category
      </span>
      <div
        role="radiogroup"
        aria-label="Task category"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        {TASK_CATEGORIES.map((cat) => {
          const isSelected = selected === cat.id;
          return (
            <motion.button
              key={cat.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelect(cat.id)}
              whileHover={{ y: -1 }}
              whileTap={{ y: 1 }}
              className={`flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition-colors ${
                isSelected
                  ? 'border-black bg-[#FACC15]'
                  : 'border-black bg-[#F8F8F8] hover:bg-white'
              }`}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-black ${
                  isSelected ? 'bg-white' : 'bg-[#2563EB]'
                }`}
              >
                <CategoryIcon name={cat.icon} className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-black text-sm sm:text-base">
                  {cat.label}
                </div>
                <div className="text-xs italic text-black/75 truncate">
                  {cat.shortDesc}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="text-sm font-bold text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}
