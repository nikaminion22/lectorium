import { readdir } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const root = path.resolve(import.meta.dirname);
const screenshotsDir = path.join(root, "screenshots");

const groups = [
  {
    output: "00-contact-sheet-desktop.jpg",
    title: "Лекторий - основные desktop-экраны",
    match: (name) => {
      const number = Number(name.slice(0, 2));
      return (number <= 26 && ![8, 9, 10, 13, 14, 15, 17, 21, 23].includes(number)) || number === 42;
    },
  },
  {
    output: "00-contact-sheet-dialogs.jpg",
    title: "Лекторий - диалоги и состояния действий",
    match: (name) => [8, 9, 10, 13, 14, 15, 17, 21, 23].includes(Number(name.slice(0, 2))),
  },
  {
    output: "00-contact-sheet-mobile.jpg",
    title: "Лекторий - мобильные экраны 390 x 844",
    match: (name) => {
      const number = Number(name.slice(0, 2));
      return number >= 27 && number <= 41;
    },
  },
  {
    output: "00-contact-sheet-quiz.jpg",
    title: "Лекторий - вопросы, результат и история теста",
    match: (name) => Number(name.slice(0, 2)) >= 43,
  },
];

const escapeXml = (value) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

async function buildSheet(group, files) {
  const columns = 3;
  const cellWidth = 440;
  const cellHeight = 330;
  const headerHeight = 70;
  const rows = Math.ceil(files.length / columns);
  const canvasWidth = columns * cellWidth;
  const canvasHeight = headerHeight + rows * cellHeight;
  const composites = [];

  for (const [index, file] of files.entries()) {
    const x = (index % columns) * cellWidth;
    const y = headerHeight + Math.floor(index / columns) * cellHeight;
    const thumbnail = await sharp(path.join(screenshotsDir, file))
      .resize(408, 260, { fit: "contain", background: "#f8f8f6" })
      .jpeg({ quality: 82 })
      .toBuffer();
    composites.push({ input: thumbnail, left: x + 16, top: y + 44 });
    composites.push({
      input: Buffer.from(
        `<svg width="408" height="36"><text x="4" y="24" font-family="Arial, sans-serif" font-size="17" fill="#18191d">${escapeXml(file)}</text></svg>`,
      ),
      left: x + 16,
      top: y + 5,
    });
  }

  composites.push({
    input: Buffer.from(
      `<svg width="${canvasWidth}" height="${headerHeight}"><rect width="100%" height="100%" fill="#ffffff"/><text x="24" y="44" font-family="Arial, sans-serif" font-size="28" font-weight="700" fill="#18191d">${escapeXml(group.title)}</text></svg>`,
    ),
    left: 0,
    top: 0,
  });

  await sharp({
    create: { width: canvasWidth, height: canvasHeight, channels: 3, background: "#f1f1ef" },
  })
    .composite(composites)
    .jpeg({ quality: 88 })
    .toFile(path.join(root, group.output));
}

const allFiles = (await readdir(screenshotsDir))
  .filter((name) => /^\d{2}-.*\.jpg$/i.test(name))
  .sort();

for (const group of groups) {
  await buildSheet(group, allFiles.filter(group.match));
}
