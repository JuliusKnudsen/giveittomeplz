"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ShoppingEntry } from "@/lib/shopping";

/** Dragging this close to the top or bottom of the screen scrolls the page. */
const EDGE_PX = 90;

/** The category under the finger, "" for "no category", or null when there is nothing to drop on. */
const zoneAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]")?.dataset.drop ?? null;

/**
 * Drags an item by its handle and drops it on anything marked with `data-drop={categoryId}`. Built on pointer events,
 * because the browser's own drag and drop does not work with a finger.
 */
export function useDragItem(onDrop: (id: string, categoryId: string | null) => void) {
  const [item, setItem] = useState<ShoppingEntry | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const start = useCallback(
    (event: React.PointerEvent, entry: ShoppingEntry) => {
      if (event.button !== 0 || !event.isPrimary) return;
      event.preventDefault();
      stop.current();
      const { pointerId } = event;
      let x = event.clientX;
      let y = event.clientY;
      let frame = 0;
      let last = performance.now();

      const tick = (now: number) => {
        const seconds = Math.min(0.1, Math.max(0, now - last) / 1000);
        last = now;
        const speed = y < EDGE_PX ? y - EDGE_PX : Math.max(0, y - (window.innerHeight - EDGE_PX));
        if (speed) window.scrollBy({ top: speed * 10 * seconds, behavior: "instant" });
        if (ghost.current) ghost.current.style.transform = `translate(${x}px, ${y}px)`;
        setOver(zoneAt(x, y));
        frame = requestAnimationFrame(tick);
      };
      const onMove = (e: PointerEvent) => {
        if (e.pointerId === pointerId) [x, y] = [e.clientX, e.clientY];
      };
      const onUp = (e: PointerEvent) => {
        if (e.pointerId !== pointerId) return;
        const zone = zoneAt(e.clientX, e.clientY);
        stop.current();
        if (zone !== null && zone !== (entry.categoryId ?? "")) onDrop(entry.id, zone || null);
      };
      const onCancel = (e: PointerEvent) => {
        if (e.pointerId === pointerId) stop.current();
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") stop.current();
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onKey);
      stop.current = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("keydown", onKey);
        stop.current = () => {};
        setItem(null);
        setOver(null);
      };
      setItem(entry);
      frame = requestAnimationFrame(tick);
    },
    [onDrop],
  );

  return { item, over, ghost, start };
}
