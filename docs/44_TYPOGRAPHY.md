# 44: Global typography preferences

Open Workspace Settings > Typography to change how text appears. Six family choices (SmartSpend default, System UI, Arial, Verdana, Georgia, Monospace); four scales (95%, 100%, 115%, 125%); four weight profiles (lighter, standard, medium, bolder). Default preserves the previous interface, including Sandstone's editorial heading style. Explicit family overrides theme heading font. The size setting scales existing type tokens and responsive clamps rather than zooming the page. Relative numeric weight adjustments preserve hierarchy; installed font weights determine the rendered face.

The preview is explicitly sample data. Changes apply to the site's interface including all ten workspace routes, forms, menu, report text and authentication. Source PDF and exported files are not restyled. Font stacks are device-local with fallbacks: no font download, new dependency, external request or paid license. Existing preference version uses validated allowlists and backward-compatible defaults; changes are persisted per browser and synchronized across tabs. Typography-only reset leaves other preferences intact.

## Verification

TypeScript passed; 117/117 unit tests and 92/92 isolated Chrome regression checks passed. Dedicated checks cover each family, scale and weight using computed styles; persistence on reload; all ten routes at 320, 390 and 1440px with Verdana/125%/bolder; sign-in font and containment; cross-tab sync and independent reset. Historical tests retain light/dark, palettes, profile, data workbench and original document recovery.

No production financial writes or real provider authentication in browser fixtures. Rendering can differ by device and installed fonts; all 96 combinations and full accessibility conformance were not independently tested. Native cloud deployment is verified separately.
