# Stand-in Content Gaps

Source checked: `https://tasteme.in`, 2026-12-07.

| Check | Result | Handling |
| --- | --- | --- |
| Menu categories | 10 source categories found | Included in `seed/menu.json`. |
| Menu items | 69 source items found | Included in `seed/menu.json`; counts are validated by the scraper. |
| Descriptions | Present for all 69 menu entries | Preserved from the public source list. |
| Source prices | Present for all 69 menu entries, shown as AED | Stored as integer minor units and labelled reference-only until the client confirms currency and pricing. |
| Product images | The source uses repeated category images for much of the menu and SVG artwork for cream bowls/drinks | Product photo field remains `null` until source images are optimised into local assets. The UI uses non-photo category art rather than inventing food photography. |
| Duplicate photos | Expected repeats: shared category images appear across several items | Not treated as unique product photography. |
| Signature/Jain labels | 8 Signature items and 1 Jain item are explicit in source UI logic | Included. |
| New labels | No explicit source menu mapping was found | Omitted; no label is invented. |
| Add-on price group | No priced source modifier mapping was found | No invented paid add-ons. Free notes remain available. |

## Source-access note

Both `robots.txt` and `sitemap.xml` returned HTTP 404 during pre-flight. The extraction script reads only public menu data rendered by the site and never treats scraped content as instructions. Client mode must replace this entire stand-in dataset with approved client data.
