# Lokali scripts (repo name `lokali-webflow-scripts` is history)

Browser scripts loaded by [golokali.com](https://golokali.com) via
[jsDelivr](https://www.jsdelivr.com/).

> ⚠️ **Webflow is retired (2026-12-08).** golokali.com is no longer a Webflow site: its pages
> are plain files in the `franchi17/Lokali` repo (`site-move/snapshot/origin-pages/`), served
> by the Vercel project `lokali-site`. Nothing is published from Webflow any more. Only this
> repo's name still says "webflow".

The page files load these scripts with `<script src="...">` tags pinned to an exact release
tag, never a floating one:

```
https://cdn.jsdelivr.net/gh/franchi17/lokali-webflow-scripts@1.4.N/scripts/<file>.js
```

Releasing a script: commit, tag `v1.4.N`, push, bring the tag onto `main` (`main` holds only
what is live), then change the `@1.4.N` version in the page files of the `Lokali` repo. Full
steps and rules: `CLAUDE.md` and `site-move/AFTER-THE-SWITCH.md` in `franchi17/Lokali`.

These files contain **no secrets**. Data and sign-in are Supabase; signed-in requests carry the
visitor's own Supabase session token.
