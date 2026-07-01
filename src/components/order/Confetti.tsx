import { useEffect, useState } from "react";
import { motion } from "framer-motion";

/**
 * Lightweight CSS-based confetti burst — no dependencies.
 * Renders ~40 particles that fall and fade over 2.5s.
 */
const COLORS = [
  "hsl(0 85% 55%)",
  "hsl(0 100% 65%)",
  "hsl(45 100% 60%)",
  "hsl(120 60% 55%)",
  "hsl(200 90% 60%)",
];

const Confetti = ({ count = 40 }: { count?: number }) => {
  const [pieces, setPieces] = useState<any[]>([]);

  useEffect(() => {
    setPieces(
      Array.from({ length: count }).map((_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.4,
        duration: 2 + Math.random() * 1.5,
        rotate: Math.random() * 360,
        color: COLORS[i % COLORS.length],
        size: 6 + Math.random() * 6,
      }))
    );
  }, [count]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ y: -40, opacity: 1, rotate: 0 }}
          animate={{ y: "110vh", opacity: 0, rotate: p.rotate + 720 }}
          transition={{ duration: p.duration, delay: p.delay, ease: "easeIn" }}
          style={{
            position: "absolute",
            left: `${p.left}%`,
            top: 0,
            width: p.size,
            height: p.size,
            background: p.color,
            borderRadius: 2,
            boxShadow: `0 0 6px ${p.color}`,
          }}
        />
      ))}
    </div>
  );
};

export default Confetti;
