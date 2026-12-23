import { useEffect, useRef, type RefObject } from "react";

const EDGE_PX = 100;
const STEP_PX = 9;

/**
 * While active, holding the pointer near the top or bottom of the screen scrolls the page,
 * but only while more of the drag area is hidden in that direction.
 */
export function useEdgeAutoScroll(
  active: boolean,
  pointerY: RefObject<number>,
  areaRef: RefObject<HTMLElement | null>,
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
      const area = areaRef.current?.getBoundingClientRect();
      const bottomEdge = window.innerHeight - EDGE_PX;
      let step = 0;
      if (area && y < EDGE_PX && area.top < EDGE_PX) step = -STEP_PX;
      else if (area && y > bottomEdge && area.bottom > bottomEdge) step = STEP_PX;
      if (step !== 0) {
        window.scrollBy({ top: step, behavior: "instant" });
        onScrollRef.current(window.scrollY);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, pointerY, areaRef]);
}
