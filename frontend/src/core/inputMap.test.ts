import { describe, expect, it } from 'vitest';
import { mapBeforeInput, mapCompositionEnd } from './inputMap';

const raw = (inputType: string, data: string | null = null, isComposing = false) => ({ inputType, data, isComposing });

describe('mapBeforeInput', () => {
  it('turns a normal keypress into a key insert', () => {
    expect(mapBeforeInput(raw('insertText', 'a'), 10, false)).toEqual({
      type: 'apply',
      event: { kind: 'insert', text: 'a', t: 10, source: 'key', repeat: false },
    });
  });

  it('passes the held key flag through', () => {
    const a = mapBeforeInput(raw('insertText', 'a'), 10, true);
    expect(a.type === 'apply' && a.event.kind === 'insert' && a.event.repeat).toBe(true);
  });

  it('lets the browser handle composition until it commits', () => {
    expect(mapBeforeInput(raw('insertCompositionText', 'に'), 0, false)).toEqual({ type: 'compose' });
    expect(mapBeforeInput(raw('insertText', 'x', true), 0, false)).toEqual({ type: 'compose' });
  });

  it('tags paste, drop and autocorrect as paste', () => {
    for (const type of ['insertFromPaste', 'insertFromDrop', 'insertReplacementText']) {
      const a = mapBeforeInput(raw(type, 'hello'), 0, false);
      expect(a.type === 'apply' && a.event.kind === 'insert' && a.event.source).toBe('paste');
    }
  });

  it('maps backspace and ctrl backspace', () => {
    expect(mapBeforeInput(raw('deleteContentBackward'), 5, false)).toEqual({ type: 'apply', event: { kind: 'backspace', t: 5 } });
    expect(mapBeforeInput(raw('deleteWordBackward'), 5, false)).toEqual({
      type: 'apply',
      event: { kind: 'backspace', t: 5, word: true },
    });
  });

  it('blocks things that make no sense in a typing test', () => {
    for (const type of ['historyUndo', 'deleteContentForward', 'insertLineBreak', 'formatBold']) {
      expect(mapBeforeInput(raw(type), 0, false)).toEqual({ type: 'block' });
    }
    expect(mapBeforeInput(raw('insertText', null), 0, false)).toEqual({ type: 'block' });
  });
});

describe('mapCompositionEnd', () => {
  it('commits ime text', () => {
    expect(mapCompositionEnd('日本', 7)).toEqual({ kind: 'insert', text: '日本', t: 7, source: 'ime' });
  });
  it('ignores a cancelled composition', () => {
    expect(mapCompositionEnd('', 7)).toBeNull();
  });
});
