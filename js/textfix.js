// polish-1202: app-wide text pass (runs on every DOM change)
// 1) Thai words that the browser's dictionary splits badly («อ / อเดอร์», «ปลด / ล็อก») are glued with WORD JOINER (U+2060)
// 2) English sub-lines are dropped everywhere except the title screen (Thai-only UI; the title keeps a ≥13px English line)
const WJ = "\u2060";
const GLUE = ["ออเดอร์", "ดาวใหม่", "สูตรใหม่", "ด่านแรก", "ไว้แต่งสวย", "วงซอส", "ทุกด่าน", "เกณฑ์ดาว", "เวลาโบนัส", "หิมะโปรยในร้าน", "ง่ายขึ้น", "เร็วขึ้น", "กว้างขึ้น", "นานขึ้น", "ช่วงอบพอดี", "สูตรพิเศษ", "อุ่นใจหน้าหนาว", "จ่ายครั้งเดียว", "หรือเหรียญ", "ของเพื่อน", "ช่วยเล่นนิดหน่อย", "สูตรของหน้านั้น", "รวมสูงสุด", "เหรียญจากออเดอร์", "ชิ้นเล็ก", "ถาดกลาง", "ปราสาทราชาเป็ด", "ของราชา", "ยกโทษ", "ทีมทำเกม", "ราชาเป็ด", "ปลดล็อก", "ท็อปปิ้ง", "พิซซ่า", "เหรียญ", "ราชโองการ", "มาการิต้า", "เปปเปอโรนี", "โหระพา", "มะเขือเทศ", "เห็ด", "ชีส", "ซอส", "แป้ง",
  "บันทึก", "รายการโปรด", "ของแต่งร้าน", "เครื่องมือ", "ตั้งค่า", "สนับสนุน", "ลูกค้า", "ดาว", "ด่าน", "คะแนน", "เชฟ", "ร้าน", "ใส่อยู่", "โบนัส", "เล็กน้อย",
  "อัปเกรด", "สูงสุด", "เลื่อนดู", "เพิ่มเติม", "ทั้งหมด", "ประจำวัน", "หมู่บ้าน", "ตำรา", "เล่ม", "บทสอน", "เข้าใจแล้ว", "ข้ามบทสอน", "เสร็จแล้ว", "ลองใหม่",
  "เมนู", "สูตร", "ใบเสจ", "หมวก", "จาน", "มุมพิเศษ", "เทศกาล", "ไม่ต้อง", "เงินจริง", "เลือก", "ทรงผม", "รองเท้า", "กางเกง", "เสื้อ", "ของถือ", "สีผิว",
  "เป็ด", "ชิ้น", "ครั้ง", "วินาที", "เตาอบ", "หั่น", "เสิร์ฟ", "กรอบ", "ไหม้", "สุก", "พอดี", "ใหญ่", "เกินไป", "นิดหน่อย", "ล็อก", "ตำแหน่ง", "รากบัว", "ครั้งเดียว", "ตัวติดตาม", "กว้างขึ้น", "หน้าหนาว", "ป่าเห็ด", "บึงบัว", "วันนี้", "ทั้งครัว", "รากบัว"];
const GS = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("th", { granularity: "grapheme" }) : null;
const graphemes = (w) => (GS ? [...GS.segment(w)].map((x) => x.segment) : w.match(/.[\u0E31\u0E33-\u0E3A\u0E47-\u0E4E]*/gu));
const glued = GLUE.map((w) => [w, graphemes(w).join(WJ)]).sort((a, b) => b[0].length - a[0].length);
const RX = new RegExp(glued.map(([w]) => w).join("|"), "g");
const MAP = Object.fromEntries(glued);
const THAI = /[\u0E00-\u0E7F]/, LATIN = /[A-Za-z]{2}/;
const ZW = "\u200B"; // explicit break opportunity around a glued word, so the dictionary never re-splits its neighbour («เหรียญจา / กออเดอร์»)
const STRIP = new RegExp(`[${WJ}${ZW}]`, "g");
export const unglue = (s) => String(s).replace(STRIP, "");
function fixText(tn) {
  const s = tn.nodeValue; if (!s || !THAI.test(s)) return;
  const p = tn.parentElement; if (!p || p.closest("script,style,textarea,input,[data-noglue]")) return;
  const raw = s.replace(STRIP, ""), TH = /[\u0E01-\u0E4E]/;
  const out = raw.replace(RX, (m, i) => { const a = raw[i - 1], b = raw[i + m.length]; return (a && TH.test(a) && !/[\u0E40-\u0E44]/.test(a) ? ZW : "") + MAP[m] + (b && TH.test(b) && !/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0E30\u0E32\u0E33\u0E45]/.test(b) ? ZW : ""); });
  const o2 = out.replace(/\u200B+/g, ZW).replace(/ · /g, "\u00A0· ").replace(/ ๆ/g, "\u00A0ๆ").replace(/(\d[%°]?) (?=[\u0E01-\u0E4E])/g, "$1\u00A0").replace(/([\u0E01-\u0E4E]) (?=[+−-]?\d)/g, "$1\u00A0").replace(/(\d)([–-])(?=\d)/g, "$1\u2060$2\u2060"); // a «·» separator never starts a line
  if (o2 !== s) tn.nodeValue = o2;
}
const EN_SEL = "small, .i-en, .tut-en, #say-en, #b-line-en, #rc-en, #r-rib-en, #toast-en, #share-go-en, #demo-en, [id$='-en']";
function fixEn(el) {
  if (el.closest("#title-ui")) return;
  const t = el.textContent || "";
  const en = LATIN.test(t) && !THAI.test(t);
  el.classList.toggle("en-x", en);
}
function sweep(root) {
  if (root.nodeType === 3) { fixText(root); const p = root.parentElement; if (p && p.matches(EN_SEL)) fixEn(p); return; }
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) fixText(n);
  if (root.matches?.(EN_SEL)) fixEn(root);
  root.querySelectorAll?.(EN_SEL).forEach(fixEn);
  let p = root.parentElement; while (p) { if (p.matches(EN_SEL)) { fixEn(p); break; } p = p.parentElement; }
}
export function startTextFix() {
  sweep(document.body);
  let busy = false;
  const mo = new MutationObserver((list) => { if (busy) return; busy = true; try { for (const m of list) { if (m.type === "characterData") sweep(m.target); else m.addedNodes.forEach(sweep); if (m.type === "childList" && m.target.nodeType === 1) sweep(m.target); } } finally { mo.takeRecords(); busy = false; } });
  mo.observe(document.body, { subtree: true, childList: true, characterData: true });
}
