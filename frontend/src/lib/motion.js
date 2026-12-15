// Quy ước chuyển động chung (theo bộ web-animation-skills):
// tương tác nhỏ 100–250ms, vào chậm hơn ra, chỉ animate transform/opacity.
export const EASE_OUT = [0.16, 1, 0.3, 1];
export const EASE_IN = [0.4, 0, 1, 1];
export const EASE_STD = [0.4, 0, 0.2, 1];
export const SPRING = { type: 'spring', stiffness: 400, damping: 30 };
export const SPRING_SOFT = { type: 'spring', stiffness: 260, damping: 26 };

export const tap = { whileTap: { scale: 0.96 }, transition: SPRING };

export const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT } },
};

export const stagger = (step = 0.06, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: step, delayChildren: delay } },
});

export const pageTransition = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.15, ease: EASE_IN } },
};

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
