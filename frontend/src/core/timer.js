// simple countdown timer
// duration is in seconds
// onTick fires every second with the remaining time
// onComplete fires once when time hits zero
export function createTimer(duration, onTick, onComplete) {
  let remaining = duration;
  let intervalId = null;

  function start() {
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

  function stop() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function reset() {
    stop();
    remaining = duration;
  }

  return { start, stop, reset };
}