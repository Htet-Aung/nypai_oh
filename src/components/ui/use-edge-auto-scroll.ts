import { useEffect, useRef, type RefObject } from "react";

const EDGE_PX = 100;
const STEP_PX = 9;

/** While active, holding the pointer near the top or bottom of the screen scrolls the page. */
export function useEdgeAutoScroll(
  active: boolean,
  pointerY: RefObject<number>,
  onScroll: (scrollY: number) => void
) {
  const onScrollRef = useRef(onScroll);
  useEffect(() => {
    onScrollRef.current = onScroll;
  });

  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const tick = () => {
      const y = pointerY.current;
      const step = y < EDGE_PX ? -STEP_PX : y > window.innerHeight - EDGE_PX ? STEP_PX : 0;
      if (step !== 0) {
        window.scrollBy({ top: step, behavior: "instant" });
        onScrollRef.current(window.scrollY);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, pointerY]);
}
