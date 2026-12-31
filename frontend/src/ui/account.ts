import { ApiError, deleteAccount, fetchResults, login, register, uploadResults } from "../api";
import { mergeResults, type Result } from "../core/results";
import { uploadBatches } from "../core/sync";
import { renderAccount } from "./accountView";
import { loadAccount, loadOwner, saveAccount, saveOwner, type Account } from "./storage";

// what the account code needs from the rest of the page
interface Page {
  panel: HTMLElement;
  getResults: () => readonly Result[];
  setResults: (results: Result[]) => void;
  clearSaved: () => void;
  onChange: () => void; // logged in or out
}

export interface AccountControls {
  current: () => Account | null;
  render: () => void;
  sync: () => void;
}

export function setUpAccount(page: Page): AccountControls {
  let account = loadAccount();
  let onServer: Set<number> | null = null; // finish times the account already has, null until the first download
  let queue: Promise<void> = Promise.resolve();
  let note = "";

  function say(text: string): void {
    note = text;
    const el = page.panel.querySelector("#accountNote");
    if (el) el.textContent = text;
  }

  function render(): void {
    page.panel.innerHTML = renderAccount(account, new Date());
    say(note);
  }

  function setAccount(next: Account | null): void {
    account = next;
    onServer = null;
    saveAccount(next);
    page.onChange();
    render();
  }

  // downloads once, then only sends whats new
  // the server ignores repeats, so stopping halfway is fine and the next sync picks up the rest
  async function runSync(): Promise<void> {
    const mine = account;
    if (!mine) return;
    try {
      if (!onServer) {
        const rows = await fetchResults(mine.token);
        if (account !== mine) return; // logged out while waiting
        onServer = new Set(rows.map((r) => r.at));
        page.setResults(mergeResults(page.getResults(), rows));
      }
      for (const batch of uploadBatches(page.getResults(), onServer)) {
        await uploadResults(mine.token, batch);
        if (account !== mine) return;
        for (const r of batch) onServer.add(r.at);
      }
      say(`synced, ${onServer.size} ${onServer.size === 1 ? "test" : "tests"} in your account`);
    } catch (e) {
      if (account !== mine) return;
      if (e instanceof ApiError && e.status === 401) setAccount(null);
      say(e instanceof ApiError && e.status === 401 ? "you got logged out, log in again to sync" : messageOf(e));
    }
  }

  // one at a time, so two tests finished quickly cant upload the same rows twice
  function sync(): void {
    queue = queue.then(runSync);
  }

  const messageOf = (e: unknown): string => (e instanceof ApiError ? e.message : "something went wrong, try again");

  async function submit(form: HTMLFormElement, isNew: boolean): Promise<void> {
    const data = new FormData(form);
    const username = String(data.get("username"));
    const buttons = form.querySelectorAll("button");
    buttons.forEach((b) => (b.disabled = true));
    say("connecting...");
    try {
      const { token, account: info } = await (isNew ? register : login)(username, String(data.get("password")));
      // without this, the next person to log in here would get the last persons tests added to their account
      const owner = loadOwner();
      if (owner !== null && owner !== info.username && page.getResults().length > 0) {
        if (!window.confirm(`this browser has tests from ${owner}. remove them from this browser and continue as ${info.username}?`)) {
          say(`not logged in, this browser still has the tests from ${owner}`);
          return;
        }
        page.clearSaved();
      }
      saveOwner(info.username);
      say("syncing...");
      setAccount({ token, ...info });
      sync();
    } catch (e) {
      say(messageOf(e));
    } finally {
      buttons.forEach((b) => (b.disabled = false));
    }
  }

  async function remove(): Promise<void> {
    if (!account || !window.confirm("delete your account and every test saved in it? this cant be undone. tests in this browser stay.")) return;
    try {
      await deleteAccount(account.token);
      saveOwner(null);
      note = "your account is deleted";
      setAccount(null);
    } catch (e) {
      say(messageOf(e));
    }
  }

  page.panel.addEventListener("submit", (e) => {
    e.preventDefault();
    const clicked = e.submitter instanceof HTMLButtonElement ? e.submitter.value : "login";
    if (e.target instanceof HTMLFormElement) void submit(e.target, clicked === "register");
  });

  page.panel.addEventListener("click", (e) => {
    const action = e.target instanceof HTMLButtonElement ? e.target.dataset.action : undefined;
    if (action === "logout") {
      note = "logged out, your tests are still in this browser";
      setAccount(null);
    }
    if (action === "delete-account") void remove();
  });

  return { current: () => account, render, sync };
}
