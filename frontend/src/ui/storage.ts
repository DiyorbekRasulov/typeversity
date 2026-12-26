import { parseExperiment, type Experiment } from "../core/experiment";
import { parseHistory, type SavedSession } from "../core/history";
import { mergeResults, parseResults, toResult, type Result } from "../core/results";
import { parseSettings, type Settings } from "../core/settings";

const HISTORY_KEY = "typeversity.history.v1";
const RESULTS_KEY = "typeversity.results.v1";
const EXPERIMENT_KEY = "typeversity.experiment.v1";
const SETTINGS_KEY = "typeversity.settings.v1";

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
// history is mixed in so tests from before results existed still count
export const loadResults = (h: readonly SavedSession[]): Result[] => mergeResults(parseResults(read(RESULTS_KEY)), h.map(toResult));
export const saveResults = (r: readonly Result[]): void => write(RESULTS_KEY, r);
export const loadExperiment = (): Experiment => parseExperiment(read(EXPERIMENT_KEY));
export const saveExperiment = (e: Experiment): void => write(EXPERIMENT_KEY, e);
export const loadSettings = (): Settings => parseSettings(read(SETTINGS_KEY));
export const saveSettings = (s: Settings): void => write(SETTINGS_KEY, s);

// downloads everything as one json file, this is what the analyze script reads
export function downloadExport(history: readonly SavedSession[], results: readonly Result[], experiment: Experiment): void {
  const blob = new Blob([JSON.stringify({ history, results, experiment }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `typeversity-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
