import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Rebuilds portable, offline reference artifacts. Does not read working user data.
const root = import.meta.dirname;
const readme = await readFile(path.join(root, "README.md"), "utf8");
const descriptions = new Map(
  [...readme.matchAll(/\| \[`([^`]+\.jpg)`\]\(screenshots\/[^)]+\) \| ([^|]+) \|/g)]
    .map((match) => [match[1], match[2].trim()]),
);
descriptions.set("42-tablet-note.jpg", "Конспект на планшетной ширине 1024 × 768");

const dialogNumbers = new Set([8, 9, 10, 13, 14, 15, 17, 21, 23]);
const records = [];
async function describe(file, title, tags, extra = {}) {
  const bytes = await readFile(path.join(root, file));
  const metadata = await sharp(bytes).metadata();
  if (metadata.format !== "jpeg" || !metadata.width || !metadata.height) {
    throw new Error(`Invalid reference image: ${file}`);
  }
  return {
    file, title, tags,
    width: metadata.width, height: metadata.height, bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    ...extra,
  };
}

records.push(await describe("source/topic-note-1440-original.jpg", "Исходный макет рабочего пространства", ["original"], {
  kind: "original-reference", capturedOn: null,
  note: "Старый визуальный референс; не утверждённый экран мобильного приложения.",
}));

const screenshots = (await readdir(path.join(root, "screenshots")))
  .filter((name) => /^\d{2}-.*\.jpg$/.test(name)).sort();
for (const name of screenshots) {
  const number = Number(name.slice(0, 2));
  const title = descriptions.get(name);
  if (!title) throw new Error(`Missing README description: ${name}`);
  const isMobile = name.includes("mobile");
  const tags = [isMobile ? "mobile" : number === 42 ? "tablet" : "desktop"];
  if (dialogNumbers.has(number) || [32, 34].includes(number)) tags.push("dialog");
  if (number >= 43 || [5, 22, 23, 33, 34, 37].includes(number)) tags.push("quiz");
  records.push(await describe(`screenshots/${name}`, title, tags, {
    kind: "site-screenshot", number,
    viewport: isMobile ? {width:390,height:844} : number === 42 ? {width:1024,height:768} : {width:1440,height:1024},
    capturedOn: number >= 43 ? "2026-10-04" : null,
    captureBatch: number >= 43 ? "isolated-quiz" : "previous-reference-pack",
    ...(number >= 43 ? {
      capturedUrl: "http://localhost:3000/topics/topic-photosynthesis?tab=note",
      visibleTab: "test",
      note: "Вкладка test выбрана в UI, но URL не обновлён сайтом. Запасной шрифт вместо Inter. Изолированные демоданные.",
    } : {}),
  }));
}

const manifest = {
  title: "Референсы сайта Лекторий",
  updatedOn: "2026-10-04",
  screenshotCount: screenshots.length,
  originalCount: 1,
  note: "capturedOn=null: точная дата снимка не подтверждается этим манифестом. width/height - размеры файла, viewport - настройки захвата. SHA-256 рассчитан по содержимому файлов.",
  images: records,
};
await writeFile(path.join(root, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

const escape = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const labels = {desktop:"Desktop", mobile:"Мобильный", tablet:"Планшет", dialog:"Диалог", quiz:"Тест", original:"Исходник"};
const cards = records.map((record) => `<article class="card" data-tags="${record.tags.join(" ")}" data-search="${escape(`${record.title} ${record.file}`.toLowerCase())}">
  <a class="preview" href="${record.file}" target="_blank" rel="noopener" aria-label="${escape(record.title)} - открыть изображение">
    <img src="${record.file}" alt="${escape(record.title)}" loading="lazy" width="${record.width}" height="${record.height}">
  </a>
  <div class="card-body"><div class="tags">${record.tags.map((tag) => `<span>${labels[tag]}</span>`).join("")}</div>
    <h2><a href="${record.file}" target="_blank" rel="noopener">${escape(record.title)}</a></h2>
    <p>${record.width} × ${record.height} px <span aria-hidden="true">·</span> ${record.number ? `№ ${String(record.number).padStart(2,"0")}` : "Визуальный референс"}</p>
    <code>${escape(path.basename(record.file))}</code>
  </div>
</article>`).join("\n");

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>Лекторий - галерея референсов сайта</title>
<style>
:root{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#222329;background:#f6f6f3;font-synthesis:none}
*{box-sizing:border-box}body{margin:0}a{color:inherit;text-underline-offset:3px}button,input{font:inherit}
.wrap{max-width:1480px;margin:auto;padding:36px 32px 64px}.eyebrow{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#625e76;font-weight:700}
h1{font-size:clamp(28px,4vw,48px);letter-spacing:-.04em;margin:10px 0 12px;line-height:1.1}header p{max-width:850px;color:#575964;line-height:1.6}
.links{display:flex;gap:12px 24px;flex-wrap:wrap;margin:22px 0}.links a{font-size:14px;padding:10px 0;color:#4338ca;min-height:44px}
.notice{background:#fff9e9;border:1px solid #e7dab7;border-radius:12px;padding:16px 20px;font-size:14px;line-height:1.6;margin:24px 0;color:#665126}
.controls{display:flex;gap:16px;align-items:end;flex-wrap:wrap;margin:26px 0 16px}label{display:grid;gap:7px;font-size:13px;color:#565965;flex:1;min-width:220px;max-width:420px}
input{width:100%;border:1px solid #d7d7db;border-radius:9px;background:white;padding:12px 14px;min-height:44px;color:#222329}
.filters{display:flex;gap:7px;flex-wrap:wrap}.filters button{border:1px solid #dcdce1;border-radius:24px;background:white;padding:10px 15px;min-height:44px;cursor:pointer;font-size:13px}
.filters button[aria-pressed=true]{background:#4f46e5;color:white;border-color:#4f46e5}:focus-visible{outline:3px solid #8f87ff;outline-offset:3px}
#count{color:#676975;font-size:13px;margin:18px 0}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}
.card{border:1px solid #dedee3;border-radius:14px;overflow:hidden;background:white;min-width:0}.card[hidden]{display:none}
.preview{display:flex;align-items:center;justify-content:center;height:280px;padding:12px;background:#efefed;border-bottom:1px solid #e5e5e7;overflow:hidden}
.preview img{display:block;width:100%;height:100%;object-fit:contain}.card-body{padding:18px}.tags{display:flex;gap:6px;flex-wrap:wrap}.tags span{font-size:11px;color:#63616f;background:#f0eff7;padding:4px 7px;border-radius:5px}
h2{font-size:16px;font-weight:600;line-height:1.45;margin:12px 0 8px}h2 a{text-decoration:none}h2 a:hover{text-decoration:underline}.card p{font-size:12px;color:#767680;margin:8px 0}
code{font-size:11px;overflow-wrap:anywhere;color:#777985}.empty{padding:32px;border:1px dashed #aaa;border-radius:12px}footer{font-size:13px;color:#656570;margin-top:36px;line-height:1.7}
@media(max-width:1050px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.wrap{padding:24px 18px 40px}.grid{grid-template-columns:1fr}.preview{height:300px}label{max-width:none}.notice{padding:14px}.links{gap:4px 18px}}
@media(prefers-reduced-motion:no-preference){.card{transition:border-color .15s}.card:hover{border-color:#a5a0df}}
</style>
</head>
<body><main class="wrap">
<header><div class="eyebrow">Сайт → приложение · материалы для передачи</div>
<h1>Референсы Лектория</h1>
<p>${screenshots.length} снимок интерфейса и исходный макет. Основные страницы, диалоги, мобильные состояния, вопросы теста, результат и история. Нажмите на карточку, чтобы открыть полный размер.</p>
<nav class="links" aria-label="Документы комплекта"><a href="README.md">Содержание</a><a href="VERIFIED_HANDOFF.md">Функции и API</a><a href="REVIEW_BACKLOG.md">Список правок</a><a href="APP_BINDING_NOTES.md">Заметки для приложения</a><a href="manifest.json">Размеры и контрольные суммы</a></nav>
</header>
<aside class="notice"><strong>Это снимки демоверсии, не утверждённый дизайн приложения.</strong> Новые экраны теста сняты 4 октября 2026 на отдельных данных. В них используется запасной шрифт вместо Inter; видимые ограничения интерфейса оставлены без ретуши. Старые документы в source сохраняют исходные требования, а не гарантируют готовность функций.</aside>
<div class="controls"><label>Найти экран<input id="search" type="search" placeholder="Например: конспект, результат, 49" autocomplete="off"></label>
<div class="filters" role="group" aria-label="Группы референсов">
${[["all","Все"],["desktop","Desktop"],["mobile","Мобильные"],["tablet","Планшет"],["dialog","Диалоги"],["quiz","Тестирование"],["original","Исходный макет"]].map(([id,label])=>`<button type="button" data-filter="${id}" aria-pressed="${id === "all"}">${label}</button>`).join("")}
</div></div>
<p id="count" role="status" aria-live="polite">Показано ${records.length} из ${records.length} изображений</p>
<section class="grid" aria-label="Изображения референсов">${cards}</section>
<p class="empty" id="empty" hidden>Ничего не найдено. Измените запрос или выберите группу «Все».</p>
<footer>Комплект работает локально без сервера, внешних шрифтов, библиотек и запросов. Файлы 01-42 сохранены из предыдущего набора; 43-51 добавлены 4 октября. Размеры viewport и размеры полного снимка могут различаться. Документы о коде содержат ссылки, действующие внутри исходного проекта.</footer>
</main>
<script>
const search=document.getElementById('search');
const cards=Array.from(document.querySelectorAll('.card'));
const buttons=Array.from(document.querySelectorAll('[data-filter]'));
let filter='all';
function update(){
  const query=search.value.trim().toLocaleLowerCase('ru');
  let count=0;
  for(const card of cards){
    const visible=(filter==='all'||card.dataset.tags.split(' ').includes(filter))&&card.dataset.search.includes(query);
    card.hidden=!visible;if(visible)count++;
  }
  document.getElementById('count').textContent='Показано '+count+' из '+cards.length+' изображений';
  document.getElementById('empty').hidden=count!==0;
}
for(const button of buttons)button.addEventListener('click',()=>{
  filter=button.dataset.filter;
  for(const other of buttons)other.setAttribute('aria-pressed',String(other===button));
  update();
});
search.addEventListener('input',update);
</script></body></html>
`;
await writeFile(path.join(root, "index.html"), html);
console.log(`Built gallery: ${screenshots.length} screenshots, ${records.length} images, all readable and hashed.`);
