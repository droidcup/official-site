/*
 * ดูตัวอย่างสดบนเครื่อง ไม่มีผลกับเว็บจริง
 * บน localhost จะอ่าน .md ล่าสุดมาแสดงแทน จึงเห็นผลทันทีหลังแก้ไขโดยไม่ต้องสร้างหน้าใหม่
 * เติม ?static ท้ายที่อยู่เพื่อดู HTML ที่สร้างไว้จริง
 */
(() => {
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (!isLocal || location.search.includes("static")) return;

  const loadScript = (src) =>
    new Promise((resolve, reject) => {
      const script = Object.assign(document.createElement("script"), { src, onload: resolve, onerror: reject });
      document.head.append(script);
    });

  async function read(path) {
    const response = await fetch(`content/${path}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`เปิดไฟล์ content/${path} ไม่ได้`);
    return response.text();
  }

  async function previewLatest() {
    await loadScript("tools/marked.umd.js");
    await loadScript("tools/render.js");
    const view = await DroidcupRender.renderPage(read);
    document.title = view.title;
    document.querySelector(".bar").innerHTML = view.header;
    document.querySelector("main").innerHTML = view.main;
    document.querySelector("footer").innerHTML = view.footer;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }

  previewLatest().catch((error) => console.error("ดูตัวอย่างสดไม่ได้ จึงแสดงหน้าที่สร้างไว้ล่าสุด", error));
})();
