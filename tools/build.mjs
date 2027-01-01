/*
 * สร้างหน้าเว็บจากไฟล์ .md:  node tools/build.mjs
 * ได้ index.html, sitemap.xml และ robots.txt
 */
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://www.droidcup.org";
const SHARE_IMAGE = { url: `${SITE}/img/share-preview.jpg`, width: 1200, height: 630 };
const FONT_URL = "https://fonts.googleapis.com/css2?family=Ubuntu+Sans:wght@400;500;600&display=swap";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { esc, parse, renderPage } = createRequire(import.meta.url)("./render.js");

const read = (path) => readFile(join(ROOT, "content", path), "utf8");

/* ตัดช่องว่างท้ายบรรทัดและบรรทัดว่างก่อนบันทึก */
const write = (path, text) =>
  writeFile(join(ROOT, path), `${text.replace(/[ \t]+$/gm, "").replace(/\n{2,}/g, "\n").trim()}\n`);

/* ข้อมูลสำหรับ Google และ AI อ่านจาก site.md และ sections/contact.md */
async function structuredData({ site, description }) {
  const contact = parse(await read("sections/contact.md")).body;
  const ownerId = `${SITE}/#owner`;
  const graph = [
    {
      "@type": "Organization",
      "@id": ownerId,
      name: site.owner,
      alternateName: site.owner_short,
      url: site.owner_url,
      email: contact.match(/\(mailto:(.+?)\)/)?.[1],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      url: `${SITE}/`,
      name: site.name,
      description,
      inLanguage: "en",
      publisher: { "@id": ownerId },
    },
  ];
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

const view = await renderPage(read);

await write(
  "index.html",
  `<!DOCTYPE html>
<!-- Generated from content/ by node tools/build.mjs. Edit the .md files instead. -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(view.title)}</title>
  <meta name="description" content="${esc(view.description)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <meta name="author" content="${esc(view.site.owner)}">
  <meta name="theme-color" content="#ffffff">
  <link rel="canonical" href="${SITE}/">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(view.site.name)}">
  <meta property="og:title" content="${esc(view.title)}">
  <meta property="og:description" content="${esc(view.description)}">
  <meta property="og:url" content="${SITE}/">
  <meta property="og:image" content="${SHARE_IMAGE.url}">
  <meta property="og:image:width" content="${SHARE_IMAGE.width}">
  <meta property="og:image:height" content="${SHARE_IMAGE.height}">
  <meta property="og:locale" content="en_US">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="img/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="${esc(FONT_URL)}">
  <link rel="stylesheet" href="css/style.css">
  <script type="application/ld+json">${await structuredData(view)}</script>
</head>
<body>
  <header class="top"><div class="bar">${view.header}  </div></header>
  <main>${view.main}  </main>
  <footer>${view.footer}</footer>
  <script src="js/app.js"></script>
</body>
</html>`,
);

await write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE}/</loc>
  </url>
</urlset>`,
);

await writeFile(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`สร้างหน้าเว็บแล้ว สำหรับ ${SITE}`);
