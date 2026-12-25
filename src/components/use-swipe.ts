import { type TouchEvent, useRef } from "react";

const MIN_DISTANCE = 56;

/** Calls back with 1 for a swipe to the left (forward) and -1 for a swipe to the right (back). */
export function useSwipe(onSwipe: (direction: 1 | -1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchStart(event: TouchEvent) {
      const touch = event.touches.length === 1 ? event.touches[0] : undefined;
      start.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchEnd(event: TouchEvent) {
      const touch = event.changedTouches[0];
      if (!start.current || !touch) return;
      const distanceX = touch.clientX - start.current.x;
      const distanceY = touch.clientY - start.current.y;
      start.current = null;
      if (Math.abs(distanceX) >= MIN_DISTANCE && Math.abs(distanceX) > Math.abs(distanceY)) {
        onSwipe(distanceX < 0 ? 1 : -1);
      }
    },
  };
}
