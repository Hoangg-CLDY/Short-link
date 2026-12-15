import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { EASE_OUT } from './motion';

/** Đếm số từ giá trị trước tới giá trị mới; tắt khi người dùng giảm chuyển động. */
export function useCountUp(target, duration = 0.9) {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (reduce) {
      from.current = target;
      return undefined;
    }
    const controls = animate(from.current, target, {
      duration,
      ease: EASE_OUT,
      onUpdate: (v) => setValue(Math.round(v)),
    });
    from.current = target;
    return () => controls.stop();
  }, [target, duration, reduce]);

  return reduce ? target : value;
}
