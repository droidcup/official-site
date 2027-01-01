/*
 * แปลงไฟล์ content/*.md เป็น HTML
 * ใช้ร่วมกันสองที่: tools/build.mjs (สร้างหน้าเว็บจริง) และ js/app.js (ดูตัวอย่างสดบน localhost)
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./marked.umd.js"));
  else root.DroidcupRender = factory(root.marked);
})(globalThis, (marked) => {
  const EMBED = /^!\[\[(.+?)\]\]\s*$/;
  const PHOTO = /^!\[(.*?)\]\((.+?)\)\s*$/gm;

  const esc = (text = "") =>
    text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const nameOf = (path) => path.split("/").pop().replace(/\.md$/, "");
  const markdown = (text) => marked.parse(text).trim();

  /* แยกส่วนตั้งค่า (ระหว่าง ---) ออกจากเนื้อหา และตัดคอมเมนต์ทิ้ง */
  function parse(source) {
    const text = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
    const match = text.match(/^---\n([\s\S]*?)\n---\n?/);
    const meta = {};
    for (const line of match ? match[1].split("\n") : []) {
      const colon = line.indexOf(":");
      if (colon > 0) meta[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
    }
    const body = (match ? text.slice(match[0].length) : text).replace(/<!--[\s\S]*?-->/g, "").trim();
    return { meta, body };
  }

  /* read(path) คืนข้อความของ content/<path> */
  async function renderPage(read) {
    /* ส่วนทั่วไป: หัวข้อ ข้อความ และรูปด้านข้าง (ถ้ามี)
       รูปเดียวใช้ image: หลายรูปเขียน ![คำอธิบาย](img/...) บรรทัดละรูปในเนื้อหา */
    async function text(path, meta, body) {
      const photos = [...body.matchAll(PHOTO)]
        .map(([, alt, src]) => `<img src="${encodeURI(src)}" alt="${esc(alt)}" loading="lazy">`)
        .join("\n        ");
      const content = `<h2>${esc(meta.title)}</h2>
        ${await flow(body.replace(PHOTO, ""))}`;
      if (!meta.image && !photos) {
        return `
    <section class="part" id="${nameOf(path)}">
        ${content}
    </section>`;
      }
      const ratio = meta.image_ratio ? ` style="aspect-ratio: ${esc(meta.image_ratio)}"` : "";
      const picture = photos
        ? `<div class="photos">
        ${photos}
      </div>`
        : `<img class="picture"${ratio} src="${encodeURI(meta.image)}" alt="${esc(meta.image_alt)}" loading="lazy">`;
      return `
    <section class="part two" id="${nameOf(path)}">
      <div>
        ${content}
      </div>
      ${picture}
    </section>`;
    }

    /* การแข่งขันแต่ละปี: แต่ละบรรทัด "- หัวข้อ: ข้อมูล" เป็นหนึ่งแถว */
    function edition(path, meta, body) {
      const facts = [...body.matchAll(/^- (.+?):\s*(.+)$/gm)]
        .map(([, label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`)
        .join("\n            ");
      return `
      <a class="edition" id="edition-${nameOf(path)}" href="${esc(meta.link)}">
        <span class="year">${esc(meta.year)}</span>
        <div>
          <h3>${esc(meta.title)}</h3>
          <dl>
            ${facts}
          </dl>
        </div>
        <span class="go">${esc(meta.link_label)}</span>
      </a>`;
    }

    /* ประกาศ: ลิงก์ถาวรคือ #announcement-ชื่อไฟล์ */
    function announcement(path, meta, body) {
      const date = new Date(`${meta.date}T00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      return `
      <article class="notice" id="announcement-${nameOf(path)}">
        <time datetime="${esc(meta.date)}">${date}</time>
        <div>
          <h3>${esc(meta.title)}</h3>
          ${markdown(body)}
        </div>
      </article>`;
    }

    const contact = (path, meta, body) => `
    <section class="part" id="${nameOf(path)}">
      <h2>${esc(meta.title)}</h2>
      <div class="contact-list">${markdown(body)}</div>
    </section>`;

    /* เพิ่มรูปแบบใหม่: เขียนฟังก์ชันแล้วใส่ชื่อที่นี่ จากนั้นใช้ layout: ชื่อนั้น ใน .md */
    const layouts = { text, edition, announcement, contact };

    /* เนื้อหาที่มีบรรทัด ![[ไฟล์.md]] แทรกอยู่ */
    async function flow(body) {
      const out = [];
      let lines = [];
      const flush = () => {
        if (lines.join("").trim()) out.push(markdown(lines.join("\n")));
        lines = [];
      };
      for (const line of body.split("\n")) {
        const embed = line.match(EMBED);
        if (!embed) {
          lines.push(line);
          continue;
        }
        flush();
        const part = parse(await read(embed[1]));
        const layout = layouts[part.meta.layout || "text"];
        if (!layout) throw new Error(`ไม่รู้จัก layout: ${part.meta.layout} ใน ${embed[1]}`);
        out.push(await layout(embed[1], part.meta, part.body));
      }
      flush();
      return out.join("\n");
    }

    const { meta: site, body: siteBody } = parse(await read("site.md"));
    const { meta: home, body } = parse(await read("home.md"));

    /* site.md: หัวข้อ ## แรกคือเมนู หัวข้อที่สองคือท้ายเว็บ */
    const [menu, foot] = siteBody.split(/^## .*$/m).slice(1);

    return {
      site,
      title: `${site.name} | ${home.title}`,
      description: home.description,
      header: `
    <a class="logo" href="./"><img src="${encodeURI(home.logo)}" alt="${esc(site.name)}"></a>
    <nav aria-label="${esc(site.menu_label)}">
      ${marked.parseInline(menu.trim()).replace(/\n/g, "\n      ")}
    </nav>
`,
      main: `
    <section class="open">
      <img src="${encodeURI(home.image)}" alt="${esc(home.image_alt)}">
      <h1>${esc(home.title)}</h1>
    </section>
${await flow(body)}
`,
      footer: markdown(foot),
    };
  }

  return { esc, parse, renderPage };
});
