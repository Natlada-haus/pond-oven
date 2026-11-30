// ── v5c store placeholders (DEMO: no real payments, no payment SDK) ──
// TODO(StoreKit): replace with the localized price from SKProduct / StoreKit 2 Product.displayPrice.
export function getStorePrice(productId) {
  const DEMO = { full_unlock: "฿199", tip_small: "฿29", tip_medium: "฿99", tip_party: "฿199" };
  return DEMO[productId] || "";
}
// TODO(StoreKit): AppStore.sync() / restoreCompletedTransactions(); demo only shows a note.
export function restorePurchases() { return Promise.resolve({ demo: true, restored: [] }); }
// TODO(parental gate): before ANY real purchase (Kids category / Apple 1.3 + 5.6) show a parental gate here
// (e.g. a grown-up question). In the demo every purchase button only shows a "coming soon" note.
export function parentalGate() { return Promise.resolve(true); }
export const TIPS = [
  { id: "tip_small", th: "พิซซ่าชิ้นเล็ก", en: "A small slice" },
  { id: "tip_medium", th: "พิซซ่าถาดกลาง", en: "A medium pizza" },
  { id: "tip_party", th: "งานเลี้ยงพิซซ่า", en: "A pizza party" },
];
