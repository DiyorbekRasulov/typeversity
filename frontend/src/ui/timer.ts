// simple countdown timer, duration is in seconds
// onTick fires every second with the remaining time, onComplete fires once at zero
export interface Timer {
  start: () => void;
  stop: () => void;
}

export function createTimer(duration: number, onTick: (remaining: number) => void, onComplete: () => void): Timer {
  let remaining = duration;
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
      remaining -= 1;
      onTick(remaining);
      if (remaining <= 0) {
        stop();
        onComplete();
      }
    }, 1000);
  }

  return { start, stop };
}
