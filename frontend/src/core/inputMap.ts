import type { InputEvent } from "./session";

// the parts of a browser beforeinput event we care about, kept as plain data so its testable
export interface RawBeforeInput {
  inputType: string;
  data: string | null;
  isComposing: boolean;
}

// what the ui should do with a beforeinput event
// apply means block the browser and send the event to the engine
// compose means let the browser show the ime preview, the result arrives on compositionend
// block means swallow it, things like undo or delete forward make no sense in a typing test
export type InputAction = { type: "apply"; event: InputEvent } | { type: "compose" } | { type: "block" };

export function mapBeforeInput(raw: RawBeforeInput, t: number, repeat: boolean): InputAction {
  if (raw.isComposing || raw.inputType === "insertCompositionText") return { type: "compose" };

  switch (raw.inputType) {
    case "insertText":
      if (!raw.data) return { type: "block" };
      return { type: "apply", event: { kind: "insert", text: raw.data, t, source: "key", repeat } };
    case "insertFromPaste":
    case "insertFromDrop":
    case "insertReplacementText": // autocorrect swaps a word for you, thats not typing either
      return { type: "apply", event: { kind: "insert", text: raw.data ?? "", t, source: "paste" } };
    case "deleteContentBackward":
      return { type: "apply", event: { kind: "backspace", t } };
    case "deleteWordBackward":
    case "deleteSoftLineBackward":
      return { type: "apply", event: { kind: "backspace", t, word: true } };
    default:
      return { type: "block" };
  }
}

// compositionend gives the final committed text from the ime
export function mapCompositionEnd(data: string, t: number): InputEvent | null {
  if (data === "") return null;
  return { kind: "insert", text: data, t, source: "ime" };
}
