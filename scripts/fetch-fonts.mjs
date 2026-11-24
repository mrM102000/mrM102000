// Downloads subset woff2 files from Google Fonts (OFL) into scripts/fonts.
import { writeFile } from "node:fs/promises";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const latin = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\]^_`abcdefghijklmnopqrstuvwxyz{|}~·—–’‘“”…→↗•";
const want = [
  ["bodoni-500", "Bodoni+Moda:opsz,wght@96,500"],
  ["bodoni-italic-400", "Bodoni+Moda:ital,opsz,wght@1,96,400"],
  ["inter-300", "Inter+Tight:wght@300"],
  ["inter-400", "Inter+Tight:wght@400"],
  ["inter-500", "Inter+Tight:wght@500"],
  ["inter-600", "Inter+Tight:wght@600"],
];
for (const [name, fam] of want) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${fam}&text=${encodeURIComponent(latin)}&display=block`, { headers: { "User-Agent": UA } })).text();
  const url = css.match(/url\((https:[^)]+)\)/)?.[1];
  if (!url) throw new Error(`no font url for ${name}: ${css.slice(0, 200)}`);
  const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
  await writeFile(`scripts/fonts/${name}.woff2`, buf);
  console.log(name, buf.length, "bytes");
}
