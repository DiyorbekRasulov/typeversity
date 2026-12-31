import { anniversary, badgeFor, earnedBadges, type Badge } from "../core/badges";
import type { Account } from "./storage";

const longDay = (d: Date): string => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toLowerCase();

// a six sided coin with the year on it, and one dot along the bottom for each year up to ten
function renderBadge(badge: Badge, size: number, locked = false): string {
  const label = `${badge.name} badge, ${badge.year === 0 ? "joined" : `${badge.year} year${badge.year === 1 ? "" : "s"}`}${locked ? ", not earned yet" : ""}`;
  const id = `coin${badge.year}${size}`;
  const dots = Math.min(badge.year, 10);
  const pips = Array.from({ length: dots }, (_, i) => `<circle cx="${50 + (i - (dots - 1) / 2) * 5}" cy="74" r="1.8" fill="#1a1a1a" />`).join("");
  return `
    <svg class="badge${locked ? " locked" : ""}" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${label}">
      <title>${label}</title>
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${badge.light}" /><stop offset="1" stop-color="${badge.dark}" /></linearGradient></defs>
      <polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="${badge.dark}" />
      <polygon points="50,11 84,30.5 84,69.5 50,89 16,69.5 16,30.5" fill="url(#${id})" stroke="${badge.light}" stroke-width="1.5" />
      <text x="50" y="${dots > 0 ? 62 : 64}" text-anchor="middle" font-size="${badge.year > 9 ? 34 : 40}" font-weight="700" font-family="system-ui, sans-serif" fill="#1a1a1a">${badge.year === 0 ? "›_" : badge.year}</text>
      ${pips}
    </svg>`;
}

function renderProfile(account: Account, now: Date): string {
  const joined = new Date(account.createdAt);
  const [current, ...older] = earnedBadges(joined, now);
  if (!current) return "";
  const next = badgeFor(current.year + 1);
  return `
    <h2>${account.username}</h2>
    <div id="profile">
      ${renderBadge(current, 88)}
      <div>
        <p>${current.name}, member since ${longDay(joined)}</p>
        <p>next badge: ${next.name} on ${longDay(anniversary(joined, next.year))}</p>
        <div id="badgeRow">${older.map((b) => renderBadge(b, 40)).join("")}${renderBadge(next, 40, true)}</div>
      </div>
    </div>
    <div class="actions">
      <button class="linkBtn" data-action="logout">log out</button>
      <button class="linkBtn" data-action="delete-account">delete account</button>
    </div>`;
}

const LOGIN_FORM = `
  <h2>account</h2>
  <p>optional. it keeps your totals on every computer and earns a badge every year.</p>
  <form id="loginForm">
    <label>username <input name="username" required minlength="3" maxlength="16" pattern="[a-zA-Z0-9_]+" title="letters, numbers and underscores" autocomplete="username" autocapitalize="off" spellcheck="false" /></label>
    <label>password <input name="password" type="password" required minlength="8" maxlength="72" autocomplete="current-password" /></label>
    <div class="actions">
      <button class="linkBtn" value="login">log in</button>
      <button class="linkBtn" value="register">sign up</button>
    </div>
  </form>`;

export function renderAccount(account: Account | null, now: Date): string {
  return `${account ? renderProfile(account, now) : LOGIN_FORM}<p id="accountNote" role="status"></p>`;
}
