import { describe, expect, it } from 'vitest';
import { replay, type InputEvent } from './session';
import { errorRate, keyStats, meanLatency, sessionStats, wpmFrom, type KeyStat, type StatTable } from './stats';

// fails the test loudly instead of passing undefined along
function must(table: StatTable, key: string): KeyStat {
  const stat = table.get(key);
  if (!stat) throw new Error(`no stat for ${key}`);
  return stat;
}

const typeAt = (text: string, gap: number, start = 0): InputEvent[] =>
  Array.from(text, (c, i) => ({ kind: 'insert', text: c, t: start + i * gap }));

describe('wpm', () => {
  it('is five chars per word per minute', () => {
    expect(wpmFrom(50, 60000)).toBe(10);
  });
  it('is zero with no elapsed time', () => {
    expect(wpmFrom(10, 0)).toBe(0);
  });
});

describe('sessionStats', () => {
  it('computes wpm from correct chars only', () => {
    // 10 chars over 9 gaps of 100ms
    const s = replay('abcdefghij', typeAt('abcdefghiX', 100));
    const st = sessionStats(s, 900);
    expect(st.correctChars).toBe(9);
    expect(st.elapsedMs).toBe(900);
    expect(st.wpm).toBeCloseTo(9 / 5 / (900 / 60000));
    expect(st.rawWpm).toBeCloseTo(10 / 5 / (900 / 60000));
  });

  it('keeps fixed mistakes in accuracy', () => {
    const s = replay('ab', [
      { kind: 'insert', text: 'x', t: 0 },
      { kind: 'backspace', t: 1 },
      { kind: 'insert', text: 'a', t: 2 },
      { kind: 'insert', text: 'b', t: 3 },
    ]);
    const st = sessionStats(s);
    expect(st.accuracy).toBeCloseTo(2 / 3);
    expect(st.correctChars).toBe(2);
  });

  it('is perfect and zero before anything is typed', () => {
    const st = sessionStats(replay('abc', []), 1000);
    expect(st).toMatchObject({ wpm: 0, accuracy: 1, elapsedMs: 0 });
  });

  it('does not count pasted text', () => {
    const s = replay('abc', [{ kind: 'insert', text: 'abc', t: 0, source: 'paste' }]);
    expect(sessionStats(s, 1000).correctChars).toBe(0);
  });
});

describe('keyStats', () => {
  it('records per key latency between clean keystrokes', () => {
    const s = replay('abc', typeAt('abc', 120));
    const { keys, bigrams } = keyStats([s]);
    expect(meanLatency(must(keys, 'b'))).toBe(120);
    expect(meanLatency(must(keys, 'a'))).toBeNull(); // first key has no gap
    expect(bigrams.get('bc')?.attempts).toBe(1);
  });

  it('attributes errors to the expected key and bigram', () => {
    const s = replay('the', typeAt('thr', 100));
    const { keys, bigrams } = keyStats([s]);
    expect(errorRate(must(keys, 'e'))).toBe(1);
    expect(errorRate(must(bigrams, 'he'))).toBe(1);
  });

  it('skips latency right after a mistake and for long pauses', () => {
    const s = replay('abcd', [
      { kind: 'insert', text: 'x', t: 0 },
      { kind: 'backspace', t: 50 },
      { kind: 'insert', text: 'a', t: 100 },
      { kind: 'insert', text: 'b', t: 200 },
      { kind: 'insert', text: 'c', t: 5000 },
      { kind: 'insert', text: 'd', t: 5100 },
    ]);
    const { keys } = keyStats([s]);
    expect(meanLatency(must(keys, 'b'))).toBe(100);
    expect(meanLatency(must(keys, 'c'))).toBeNull();
    expect(meanLatency(must(keys, 'd'))).toBe(100);
  });

  it('merges stats across sessions', () => {
    const a = replay('ab', typeAt('ab', 100));
    const b = replay('ab', typeAt('ab', 300));
    expect(meanLatency(must(keyStats([a, b]).keys, 'b'))).toBe(200);
  });
});
