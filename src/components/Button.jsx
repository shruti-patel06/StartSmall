import { motion } from 'framer-motion';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  onClick,
  ...props
}) {
  const baseStyles =
    'btn-tactile inline-flex items-center justify-center font-bold rounded-full transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D4ED8] disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variants = {
    primary:
      'bg-[#FACC15] hover:bg-[#FCD34D] text-black border-2 border-black',
    secondary:
      'bg-white hover:bg-[#F8F8F8] text-black border-2 border-black',
    gold:
      'bg-[#FCD34D] hover:bg-[#FACC15] text-black border-2 border-black',
    mint:
      'bg-[#1D4ED8] hover:bg-[#2563EB] text-white border-2 border-black',
    ghost:
      'bg-transparent hover:bg-[#F8F8F8] text-black border-2 border-transparent hover:border-black',
  };

  const sizes = {
    sm: 'px-4 py-1.5 text-sm',
    md: 'px-6 py-2.5 text-sm sm:px-7 sm:py-3 sm:text-base',
    lg: 'px-6 py-3 text-base sm:px-9 sm:py-4 sm:text-lg',
  };

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { y: 1 }}
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}
