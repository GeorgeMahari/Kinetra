import { usePreventRemove } from 'expo-router';
import { useCallback } from 'react';

/**
 * For a screen made of steps: while `active`, Back (the header arrow, Android's back button or the
 * swipe) goes to the previous step instead of closing the whole screen. Any other way of leaving
 * (finishing the flow, going home) still works, and `leave(fn)` leaves on purpose with a Back action.
 *
 * A blocked navigation is continued with `repeat()`, which turns the prevention off first: dispatching
 * it again while prevention is on would be blocked again, in an endless loop.
 */
export function useStepBack(active: boolean, back: () => void): { leave: (fn: () => void) => void } {
  const disablePrevention = usePreventRemove(active, ({ data, repeat }) => {
    if (data.action.type === 'GO_BACK' || data.action.type === 'POP') back();
    else repeat();
  });
  const leave = useCallback(
    (fn: () => void) => {
      disablePrevention();
      fn();
    },
    [disablePrevention],
  );
  return { leave };
}
