import type { Result } from "./results";

export const BATCH_SIZE = 500; // the most the server takes at once

// the same limits the server checks, one row it refuses would block every other row sent with it
function isUploadable(r: Result): boolean {
  return (
    Number.isInteger(r.at) &&
    r.at > 0 &&
    /^[a-z]{1,20}$/.test(r.mode) &&
    r.wpm >= 0 &&
    r.wpm <= 400 &&
    r.accuracy >= 0 &&
    r.accuracy <= 1 &&
    Number.isInteger(r.ms) &&
    r.ms >= 0
  );
}

// what the account doesnt have yet, cut into batches
export function uploadBatches(local: readonly Result[], onServer: ReadonlySet<number>): Result[][] {
  const missing = local.filter((r) => !onServer.has(r.at) && isUploadable(r));
  const batches: Result[][] = [];
  for (let i = 0; i < missing.length; i += BATCH_SIZE) batches.push(missing.slice(i, i + BATCH_SIZE));
  return batches;
}
