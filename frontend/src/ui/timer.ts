// one second ticker for the test
// with a duration it counts down and calls onComplete at zero, with null it just counts up
export interface Timer {
  start: () => void;
  stop: () => void;
}

export function createTimer(duration: number | null, onTick: (shown: number) => void, onComplete: () => void): Timer {
  let elapsed = 0;
  let intervalId: ReturnType<typeof setInterval> | null = null;

  function stop(): void {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function start(): void {
    if (intervalId !== null) return;
    intervalId = setInterval(() => {
      elapsed += 1;
      onTick(duration === null ? elapsed : duration - elapsed);
      if (duration !== null && elapsed >= duration) {
        stop();
        onComplete();
      }
    }, 1000);
  }

  return { start, stop };
}
