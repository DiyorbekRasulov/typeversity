import { parseExperiment, type Experiment } from "../core/experiment";
import { parseHistory, type SavedSession } from "../core/history";

const HISTORY_KEY = "typeversity.history.v1";
const EXPERIMENT_KEY = "typeversity.experiment.v1";

// localStorage can throw in private browsing or when full, the app should keep working either way
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // nothing useful to do, the test still works, it just wont be remembered
  }
}

export const loadHistory = (): SavedSession[] => parseHistory(read(HISTORY_KEY));
export const saveHistory = (h: readonly SavedSession[]): void => write(HISTORY_KEY, h);
export const loadExperiment = (): Experiment => parseExperiment(read(EXPERIMENT_KEY));
export const saveExperiment = (e: Experiment): void => write(EXPERIMENT_KEY, e);

// downloads everything as one json file, this is what the analyze script reads
export function downloadExport(history: readonly SavedSession[], experiment: Experiment): void {
  const blob = new Blob([JSON.stringify({ history, experiment }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `typeversity-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
