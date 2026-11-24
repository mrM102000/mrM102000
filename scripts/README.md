# Profile artwork

Every picture in `assets/` is generated. Edit `build.mjs`, then run:

```
node scripts/build.mjs
```

Node 20+ and no packages. Each SVG embeds its own fonts, pictures and icons and animates with CSS/SMIL only, because GitHub shows README images as `<img>` (no scripts, no outside requests). Motion stops for viewers who ask for reduced motion.

- `fonts/`: Bodoni Moda and Inter Tight subsets from Google Fonts (SIL Open Font License). `fetch-fonts.mjs` downloads them again.
- `icons/`: brand marks from Simple Icons (CC0) and Bootstrap Icons (MIT): OpenAI, LinkedIn, globe, arrow.
- `src/`: portrait and screenshots, copied from moinuddeen.netlify.app.

`assets/activity.svg` is different: `activity.mjs` rebuilds it from the public contributions calendar, and `.github/workflows/activity.yml` runs it every day and commits the result. Run it by hand with `node scripts/activity.mjs`.
