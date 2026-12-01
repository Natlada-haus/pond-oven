// fix1201 r2: LOCAL-ONLY play log. Events are appended to localStorage on this device (ring buffer, newest 500).
// No network calls, no trackers, no device / user IDs: only a random id for this app session (new on every load),
// so the log can tell one sitting from the next. Settings → «ข้อมูลการเล่น (ในเครื่องนี้)» copies / downloads it; «ลบ» clears it.
// Events: level_start, level_complete, order_result, quit_step, coins_earned, coins_spent, unlock_view, purchase_tap, tip_tap, share_tap.
const KEY = "dkp.events.v1", MAX = 500;
const SID = Math.random().toString(36).slice(2, 10);
let buf = null;

function load() {
  if (buf) return buf;
  try { const a = JSON.parse(localStorage.getItem(KEY) || "[]"); buf = Array.isArray(a) ? a : []; } catch (e) { buf = []; }
  return buf;
}
/** append one event { t (ms), s (session), e (name), ...data } — never throws */
export function track(name, data = {}) {
  const a = load();
  a.push({ t: Date.now(), s: SID, e: name, ...data });
  if (a.length > MAX) a.splice(0, a.length - MAX);
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* storage full / private mode: keep in memory only */ }
}
export function events() { return load().slice(); }
export function exportJSON() {
  return JSON.stringify({ app: "Pond Oven", note: "local play log · stays on this device", session: SID, exported: new Date().toISOString(), events: load() }, null, 1);
}
export function clearEvents() { buf = []; try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
