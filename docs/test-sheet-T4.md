# T4 — Hand-calculated cart totals

All values below use stand-in AED reference prices stored as integer fils. Current stand-in branch VAT is **0% inclusive** until the client confirms the VAT rate and price mode at H1.

| Scenario | Calculation | Expected subtotal / VAT / total |
| --- | --- | --- |
| Orange Juice, 500 ml, note | AED 14.00 + AED 4.00 size option | AED 18.00 / AED 0.00 / AED 18.00 |
| Classic Mumbai Pav Bhaji plus a free note | AED 18.00 + AED 0.00 | AED 18.00 / AED 0.00 / AED 18.00 |
| Veg Manchurian, Gravy | AED 18.00 + AED 0.00 preparation option | AED 18.00 / AED 0.00 / AED 18.00 |
| Quantity three: Veg Hakka Noodles | 3 × AED 17.00 | AED 51.00 / AED 0.00 / AED 51.00 |
| Mixed four-item basket | Pav Bhaji AED 18.00 + Pani Puri AED 12.00 + Mango Milkshake AED 18.00 + Orange Juice 500 ml AED 18.00 | AED 66.00 / AED 0.00 / AED 66.00 |

The edge function recalculates each result from database prices and selected IDs. It ignores every client-provided total.
