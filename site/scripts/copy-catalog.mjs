// Android uygulamasının ders kataloğunu web uygulamasına kopyalar (site/public/app/catalog.json → docs/app/catalog.json).
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, "../../app/src/main/assets/catalog.json");
const dst = resolve(here, "../public/app/catalog.json");
mkdirSync(dirname(dst), { recursive: true });
copyFileSync(src, dst);
console.log("katalog kopyalandı:", dst);
