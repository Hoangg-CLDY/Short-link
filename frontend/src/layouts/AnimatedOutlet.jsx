import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocation, useOutlet } from 'react-router-dom';
import { pageTransition } from '../lib/motion';

// Giữ nguyên nội dung trang cũ trong lúc nó đang chạy hiệu ứng thoát
function Frozen({ children, className }) {
  const [frozen] = useState(children);
  return (
    <motion.div {...pageTransition} className={className}>
      {frozen}
    </motion.div>
  );
}

export default function AnimatedOutlet({ className }) {
  const location = useLocation();
  const outlet = useOutlet();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Frozen key={location.pathname} className={className}>
        {outlet}
      </Frozen>
    </AnimatePresence>
  );
}
