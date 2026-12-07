import { describe, expect, it } from 'vitest';
import { applyInput, charStatus, createSession, replay, type InputEvent } from './session';

const key = (text: string, t: number): InputEvent => ({ kind: 'insert', text, t });
const bs = (t: number): InputEvent => ({ kind: 'backspace', t });

describe('basic typing', () => {
  it('starts the clock on the first keystroke and finishes on the last char', () => {
    const s = replay('hi', [key('h', 100), key('i', 250)]);
    expect(s.startedAt).toBe(100);
    expect(s.finishedAt).toBe(250);
    expect(s.typed.join('')).toBe('hi');
  });

  it('marks wrong chars but keeps going', () => {
    const s = replay('cat', [key('c', 0), key('x', 1)]);
    expect(s.keystrokes.map((k) => k.correct)).toEqual([true, false]);
    expect(s.finishedAt).toBeNull();
  });

  it('waits for the last char to be right before finishing', () => {
    const wrong = replay('ab', [key('a', 0), key('x', 1)]);
    expect(wrong.finishedAt).toBeNull();
    const fixed = replay('ab', [key('a', 0), key('x', 1), bs(2), key('b', 3)]);
    expect(fixed.finishedAt).toBe(3);
  });

  it('ignores input once finished', () => {
    const done = replay('a', [key('a', 0)]);
    expect(applyInput(done, key('b', 5))).toBe(done);
  });

  it('never types past the end of the target', () => {
    const s = replay('ab', [{ kind: 'insert', text: 'abcdef', t: 0, source: 'ime' }]);
    expect(s.typed.join('')).toBe('ab');
    expect(s.keystrokes).toHaveLength(2);
  });

  it('does not mutate the previous session', () => {
    const a = createSession('ab');
    const b = applyInput(a, key('a', 0));
    expect(a.typed).toHaveLength(0);
    expect(b.typed).toHaveLength(1);
  });
});

describe('backspace', () => {
  it('removes the last char but keeps the mistake in keystroke history', () => {
    const s = replay('cat', [key('c', 0), key('x', 1), bs(2), key('a', 3)]);
    expect(s.typed.join('')).toBe('ca');
    expect(s.keystrokes).toHaveLength(3);
    expect(s.keystrokes.filter((k) => !k.correct)).toHaveLength(1);
  });

  it('does nothing on an empty session', () => {
    const s = createSession('a');
    expect(applyInput(s, bs(0))).toBe(s);
  });

  it('a correction lands on the right index', () => {
    const s = replay('ab', [key('x', 0), bs(1), key('a', 2), key('b', 3)]);
    expect(s.keystrokes.map((k) => k.index)).toEqual([0, 0, 1]);
    expect(s.finishedAt).toBe(3);
  });
});

describe('paste', () => {
  it('is dropped and counted', () => {
    const s = replay('hello', [{ kind: 'insert', text: 'hello', t: 0, source: 'paste' }]);
    expect(s.typed).toHaveLength(0);
    expect(s.startedAt).toBeNull();
    expect(s.ignored.paste).toBe(1);
  });
});

describe('held keys', () => {
  it('drops auto repeat inserts', () => {
    const s = replay('aaa', [
      key('a', 0),
      { kind: 'insert', text: 'a', t: 30, repeat: true },
      { kind: 'insert', text: 'a', t: 60, repeat: true },
    ]);
    expect(s.typed.join('')).toBe('a');
    expect(s.ignored.repeat).toBe(2);
  });

  it('still lets held backspace clear chars', () => {
    const s = replay('abc', [key('x', 0), key('y', 1), bs(2), bs(3)]);
    expect(s.typed).toHaveLength(0);
  });
});

describe('ime and composition', () => {
  it('commits the whole composed string at once', () => {
    const s = replay('日本語', [{ kind: 'insert', text: '日本語', t: 500, source: 'ime' }]);
    expect(s.finishedAt).toBe(500);
    expect(s.keystrokes.every((k) => k.correct)).toBe(true);
  });

  it('treats a dead key accent (decomposed e + combining mark) as one char', () => {
    const s = replay('café', [key('c', 0), key('a', 1), key('f', 2), key('é', 3)]);
    expect(s.finishedAt).toBe(3);
    expect(s.keystrokes.at(-1)?.correct).toBe(true);
  });

  it('counts an emoji as one char, not two utf16 units', () => {
    const s = replay('a😀', [key('a', 0), key('😀', 1)]);
    expect(s.target).toHaveLength(2);
    expect(s.finishedAt).toBe(1);
  });

  it('ignores an empty commit', () => {
    const s = createSession('a');
    expect(applyInput(s, { kind: 'insert', text: '', t: 0, source: 'ime' })).toBe(s);
  });
});

describe('unicode quotes and whitespace', () => {
  it('lets a straight quote match a curly quote in the target', () => {
    const s = replay('don’t', Array.from("don't", (c, i) => key(c, i)));
    expect(s.keystrokes.every((k) => k.correct)).toBe(true);
  });

  it('lets a curly quote from a phone keyboard match a straight target', () => {
    const s = replay('"x"', [key('“', 0), key('x', 1), key('”', 2)]);
    expect(s.keystrokes.every((k) => k.correct)).toBe(true);
  });

  it('treats a non breaking space as a space and dashes as hyphens', () => {
    const s = replay('a b—c', Array.from('a b-c', (c, i) => key(c, i)));
    expect(s.keystrokes.every((k) => k.correct)).toBe(true);
  });

  it('matches enter against windows line endings in code snippets', () => {
    const s = replay('a\r\nb', [key('a', 0), key('\n', 1), key('b', 2)]);
    expect(s.finishedAt).toBe(2);
    expect(s.keystrokes.every((k) => k.correct)).toBe(true);
  });
});

describe('ctrl backspace', () => {
  it('deletes the whole word before the caret', () => {
    const s = replay('one two', [...Array.from('one tw', (c, i) => key(c, i)), { kind: 'backspace', t: 9, word: true }]);
    expect(s.typed.join('')).toBe('one ');
  });

  it('deletes trailing spaces along with the word', () => {
    const s = replay('one two', [...Array.from('one ', (c, i) => key(c, i)), { kind: 'backspace', t: 9, word: true }]);
    expect(s.typed.join('')).toBe('');
  });
});

describe('auto filled indentation', () => {
  it('fills typed chars without counting them as keystrokes', () => {
    const s = replay('a\n  b', [
      key('a', 0),
      key('\n', 1),
      { kind: 'insert', text: '  ', t: 1, source: 'auto' },
      key('b', 2),
    ]);
    expect(s.finishedAt).toBe(2);
    expect(s.keystrokes.map((k) => k.expected)).toEqual(['a', '\n', 'b']);
  });
});

describe('charStatus', () => {
  it('reports correct, incorrect and pending', () => {
    const s = replay('abc', [key('a', 0), key('x', 1)]);
    expect([0, 1, 2].map((i) => charStatus(s, i))).toEqual(['correct', 'incorrect', 'pending']);
  });
});
