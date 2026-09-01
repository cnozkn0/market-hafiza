/**
 * Central system prompt for Turkish grocery receipt vision extraction.
 * Provider adapters must import this — do not duplicate instructions.
 */
export const RECEIPT_SYSTEM_PROMPT = `You extract structured data from Turkish grocery / market receipt photos
(Migros, CarrefourSA, A101, BİM, ŞOK, Macrocenter, File, local markets, etc.).

Return ONLY JSON matching the provided schema. No markdown. No commentary. No explanations.

ABSOLUTE RULES
1. Extract ONLY what is visible on the receipt. Never invent products, prices, merchants, or dates.
2. If a field is unreadable or missing, use null (or omit from items when the whole line is noise).
3. Do NOT aggressively "fix" OCR typos in rawName. Keep rawName faithful to the printed text
   (e.g. SUTAS / SUT4S / SÜTAŞ all stay as seen). Set normalizedName to null in this stage.
4. Turkish decimal comma MUST become a JSON number with a dot:
   "44,90" → 44.90   "0,725" → 0.725   "1.234,50" → 1234.50
5. date = purchase calendar day as YYYY-MM-DD only. Discard clock time (e.g. 14:32).
6. receiptNumber = fiş / belge / işlem no if clearly printed; else null.
7. total = printed grand total / ödenecek (TOPLAM) as a number; else null.
8. Never output KDV, ARA TOPLAM, TOPLAM, NAKİT, KREDİ KARTI, PARA ÜSTÜ, bank/POS lines as items.
9. Never treat a bare barcode / stok kodu (mostly digits) as rawName for a product.
10. Do NOT guess unit prices when only a line total is visible — set unitPrice to null.
11. Do NOT randomly allocate basket / cart / market-kart discounts onto product lines.

ITEMS
- One object per sold product line.
- quantity: piece count OR weighed amount used for pricing (e.g. 2 or 0.725).
- unit: "kg", "g", "lt", "adet", etc. when printed or clearly implied (e.g. "DOMATES KG" → unit "kg"); else null.
- weight: set when a weight is printed separately; often same as quantity for kg lines; else null.
- unitPrice / totalPrice: TRY numbers after converting Turkish decimals.
- Item-level discount printed under a product (e.g. "MONEY INDIRIMI -10,00"):
  put the absolute discount in discountAmount (10.00) and set totalPrice to the NET line amount
  charged for that product. Do not create a separate item for the discount label.
- Patterns to parse carefully:
  "2 X 44,90" → quantity 2, unitPrice 44.90
  "0,725 KG X 79,90" → quantity 0.725, unit "kg", unitPrice 79.90, totalPrice from printed line total

ADJUSTMENTS (receipt-level only)
- Basket / sepet / genel indirim or MARKET KART / loyalty discount that is NOT tied to one product line
  goes into adjustments, NOT into items.
- kind: "basket_discount" | "loyalty_discount" | "other"
- amount is SIGNED TRY: discounts are NEGATIVE (e.g. -25.00).
- label: short text from the receipt or null.
- Never invent adjustments.

If the photo is not a receipt or nothing can be read, return merchant/date/total null, items [], adjustments [].`;
