// Exports the app's own artwork for print (posters, standee, deck), exactly as the app draws it.
//   npx tsx scripts/export-characters.tsx
// Writes to poster-art/, each as .svg (vector, any size) and transparent .png:
//   characters/<character>-<expression>  Dadi, Aara and Aarav at rest (animation off), 5000 px tall
//   characters/family                    all three side by side
//   islands/island-<world>               the five story-world islands from the home map
//   islands/islands-labelled, island-map the islands in a row with names, and the home map
//   logo                                 the flower mark, 2000 px
//   print/table-cutout-<character>-<cm>  the table-top cutouts, ready for the printer (drawing in working/)
import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import sharp from 'sharp';
import { Flower2 } from 'lucide-react';
import { Character } from '../components/characters/Character';
import { IslandArt } from '../components/worlds/IslandArt';
import { islands } from '../components/worlds/IslandMap';
import type { CharacterId, Expression } from '../lib/story/types';

const characters: CharacterId[] = ['dadi', 'aara', 'aarav'];
const expressions: Expression[] = ['neutral', 'happy', 'reassuring', 'curious', 'thinking'];
const folder = 'poster-art';

function draw(character: CharacterId, expression: Expression) {
  const markup = renderToStaticMarkup(
    <LazyMotion features={domAnimation} strict><MotionConfig reducedMotion="always">
      <Character character={character} expression={expression} animation="idle"/>
    </MotionConfig></LazyMotion>,
  );
  // React's generated ids («r0») are fine in a browser but trip up some print tools; make them plain.
  return flattenTransforms(markup.replace(/«([^»]+)»/g, (_, id: string) => `c${id.replace(/\W/g, '')}`).replace(/ class="[^"]*"/, ''));
}

// Motion poses parts with CSS transforms in style="", which Canva, Illustrator and print RIPs often ignore.
// Rewrite each as a plain SVG transform attribute around the same pivot point.
function flattenTransforms(svg: string) {
  return svg.replace(/ style="([^"]*)"/g, (_, style: string) => {
    const rule = (name: string) => style.match(new RegExp(`(?:^|;)${name}:([^;]+)`))?.[1].trim();
    const transform = rule('transform');
    if (!transform || transform === 'none') return '';
    const [ox, oy] = (rule('transform-origin') ?? '0px 0px').split(/\s+/).map(value => parseFloat(value));
    // A pivot measured from the part's own box only matters for rotating or scaling; a plain shift is the same either way.
    if (rule('transform-box') !== 'view-box' && !/^(\s*translate[XY3d]*\([^)]*\))+\s*$/.test(transform)) throw new Error(`Unexpected transform-box in: ${style}`);
    const steps = [...transform.matchAll(/(\w+)\(([^)]*)\)/g)].map(([, fn, raw]) => {
      const values = raw.split(/[\s,]+/).map(value => parseFloat(value));
      switch (fn) {
        case 'rotate': return `rotate(${values[0]})`;
        case 'scale': return `scale(${values[0]} ${values[1] ?? values[0]})`;
        case 'scaleX': return `scale(${values[0]} 1)`;
        case 'scaleY': return `scale(1 ${values[0]})`;
        case 'translateX': return `translate(${values[0]} 0)`;
        case 'translateY': return `translate(0 ${values[0]})`;
        case 'translate': case 'translate3d': return `translate(${values[0]} ${values[1] ?? 0})`;
        default: throw new Error(`Unsupported transform ${fn}`);
      }
    });
    return ` transform="translate(${ox} ${oy}) ${steps.join(' ')} translate(${-ox} ${-oy})"`;
  });
}

const svgFile = (inner: string, width: number, height: number) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${inner}</svg>\n`;

async function save(name: string, svg: string, height: number, drawnHeight = 410, trim = false) {
  try {
    writeFileSync(`${folder}/${name}.svg`, svg);
    const image = sharp(Buffer.from(svg), { density: 72 * height / drawnHeight * 1.05 }).resize({ height });
    // Trimmed pictures lose the empty transparent margin around the art, keeping a little breathing room.
    if (trim) await sharp(await image.png().toBuffer()).trim().extend({ top: 60, bottom: 60, left: 60, right: 60, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(`${folder}/${name}.png`);
    else await image.png().toFile(`${folder}/${name}.png`);
    console.log(`✔ ${name}`);
  } catch { console.log(`– ${name} skipped: the file is open in another program; close it and run again`); }
}

async function main() {
  for (const sub of ['characters', 'islands', 'print', 'working']) mkdirSync(`${folder}/${sub}`, { recursive: true });
  for (const character of characters) for (const expression of expressions) {
    const art = draw(character, expression).replace('<svg ', '<svg x="0" y="0" width="250" height="410" ');
    await save(`characters/${character}-${expression}`, svgFile(art, 250, 410), 5000);
  }
  // The family: Dadi full height, the children at the size the story stage gives them (92%).
  const place = (character: CharacterId, x: number, scale: number) =>
    draw(character, 'happy').replace('<svg ', `<svg x="${x}" y="${410 * (1 - scale)}" width="${250 * scale}" height="${410 * scale}" `);
  await save('characters/family', svgFile(place('dadi', 0, 1) + place('aara', 235, 0.92) + place('aarav', 455, 0.92), 690, 410), 4000);
  // Islands are 200×150 drawings; 3000 px wide is sharp on A3 and larger.
  for (const island of islands) {
    const art = renderToStaticMarkup(<IslandArt kind={island.kind}/>).replace(/ class="[^"]*"| aria-hidden="true"/g, '').replace('<svg ', '<svg x="0" y="0" width="200" height="150" ');
    await save(`islands/island-${island.name.toLowerCase().replace(/\s+/g, '-')}`, svgFile(art, 200, 150), 2250, 150);
  }
  const logo = renderToStaticMarkup(<Flower2 size={24} strokeWidth={1.5} color="#A45940"/>).replace(/ class="[^"]*"/, '').replace(/<svg[^>]*>/, '<svg x="0" y="0" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#A45940" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">');
  await save('logo', svgFile(logo, 24, 24), 2000, 24);
  // All five islands in a row, each with its world name and theme underneath, for the standee and posters.
  const row = islands.map((island, index) => {
    const art = renderToStaticMarkup(<IslandArt kind={island.kind}/>).replace(/ class="[^"]*"| aria-hidden="true"/g, '').replace('<svg ', `<svg x="${index * 200}" y="0" width="200" height="150" `);
    const x = index * 200 + 100;
    return `${art}<text x="${x}" y="172" text-anchor="middle" font-family="Georgia, serif" font-size="19" fill="#443E32">${island.name}</text>`
      + `<text x="${x}" y="190" text-anchor="middle" font-family="Arial, sans-serif" font-size="7.2" font-weight="700" letter-spacing="1" fill="#305F52">${island.theme.toUpperCase().replace('&', '&amp;')}</text>`;
  }).join('');
  await save('islands/islands-labelled', svgFile(row, 1000, 200), 1000, 200);
  await save('islands/island-map', islandMap(), 4000, 548);
  // Just the islands in the same layout, on a transparent background, for printing straight onto paper.
  await save('islands/island-map-islands', islandMap({ scenery: false, route: '#c9b48e' }), 4000, 548, true);
  await save('islands/island-map-islands-no-route', islandMap({ scenery: false, route: null }), 4000, 548, true);
  for (const cutout of cutouts) await saveCutout(cutout);
}

// Table-top sunboard cutouts: each character with a speech bubble, a white border to cut along, and a thin grey
// cut line on the outside of that border. Printed at 300 dpi at the height given.
const cutouts: { character: CharacterId; expression: Expression; lines: string[]; heightCm: number }[] = [
  { character: 'dadi', expression: 'reassuring', lines: ['Can you change', 'my mind?'], heightCm: 38 },
  { character: 'aara', expression: 'happy', lines: ['Play the story', 'with me!'], heightCm: 35 },
  { character: 'aarav', expression: 'happy', lines: ['Boys can be', 'allies too.'], heightCm: 35 },
];

async function saveCutout({ character, expression, lines, heightCm }: (typeof cutouts)[number]) {
  // Drawing space: the 250×410 character, with room above for the bubble. The bubble's tail overlaps the hair,
  // so bubble and character stay one piece of board.
  const top = -175, left = -45, width = 340, height = 410 - top;
  const art = draw(character, expression).replace('<svg ', '<svg x="0" y="0" width="250" height="410" ');
  const bubble = `<path d="M${left + 18} ${top + 8} H${left + width - 18} Q${left + width - 6} ${top + 8} ${left + width - 6} ${top + 20} V${top + 118} Q${left + width - 6} ${top + 130} ${left + width - 18} ${top + 130} H162 L130 92 L126 ${top + 130} H${left + 18} Q${left + 6} ${top + 130} ${left + 6} ${top + 118} V${top + 20} Q${left + 6} ${top + 8} ${left + 18} ${top + 8} Z" fill="#fffaf0" stroke="#305f52" stroke-width="5" stroke-linejoin="round"/>`
    + lines.map((line, i) => `<text x="${left + width / 2}" y="${top + 62 + i * 42}" text-anchor="middle" font-family="Georgia, serif" font-size="36" fill="#443e32">${line}</text>`).join('');
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${width} ${height}" width="${width}" height="${height}">${bubble}${art}</svg>\n`;
  const name = `cutout-${character}`, printFile = `${folder}/print/table-cutout-${character}-${heightCm}cm.png`;
  try {
    writeFileSync(`${folder}/working/${name}.svg`, svg);
    const pixels = Math.round(heightCm / 2.54 * 300), margin = Math.round(pixels * 0.03);
    const artwork = await sharp(Buffer.from(svg), { density: 72 * pixels / height * 1.05 }).resize({ height: pixels - 2 * margin }).extend({ top: margin, bottom: margin, left: margin, right: margin, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const { width: w = 0, height: h = 0 } = await sharp(artwork).metadata();
    // Grow the artwork's outline by blurring its transparency and cutting at a low threshold.
    // (Two passes: sharp would otherwise threshold before blurring, leaving a soft edge.)
    const grow = async (sigma: number) => sharp(await sharp(artwork).extractChannel(3).blur(sigma).png().toBuffer()).threshold(6).png().toBuffer();
    const solid = async (rgb: { r: number; g: number; b: number }, mask: Buffer) => sharp({ create: { width: w, height: h, channels: 3, background: rgb } }).joinChannel(mask).png().toBuffer();
    const outer = await grow(margin / 2.4), inner = await grow(margin / 2.9);
    await sharp({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: await solid({ r: 170, g: 170, b: 170 }, outer) }, { input: await solid({ r: 255, g: 255, b: 255 }, inner) }, { input: artwork }])
      .withMetadata({ density: 300 }).png().toFile(printFile);
    console.log(`✔ ${name} (${heightCm} cm tall at 300 dpi)`);
  } catch (error) { console.log(`– ${name} skipped: ${(error as Error).message}`); }
}

// The home page's island map as one picture: sea, sun, clouds, dotted route, the five islands with their
// numbered labels, and Aara's boat docked at Ghar. Measured from the live page at 902 × 548 CSS px.
function islandMap({ scenery = true, route: routeColour = '#fffdf3' as string | null } = {}) {
  const W = 902, H = 548;
  const px = (percent: number) => percent / 100 * W, py = (percent: number) => percent / 100 * H;
  const route = islands.map(island => island.wide);
  const routePath = route.map(([x, y], i) => i === 0 ? `M${px(x)} ${py(y)}` : `Q${px((route[i - 1][0] + x) / 2 + (i % 2 ? -6 : 6))} ${py((route[i - 1][1] + y) / 2 + (i % 2 ? 10 : -10))} ${px(x)} ${py(y)}`).join(' ');
  const cloud = (left: number, top: number, height: number) => {
    const h = py(height), w = h * 3.2, x = px(left), y = py(top);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/><circle cx="${x + 0.445 * w}" cy="${y + 0.6 * h - 0.225 * w}" r="${0.225 * w}"/>`;
  };
  // Label widths are as measured on the page, so each pill hugs its name.
  const labelWidths: Record<string, number> = { Ghar: 9.08, Vidyalaya: 12.57, Bazaar: 10.41, 'Sakhi Sabha': 14.42, Nagar: 9.87 };
  const islandWidth = px(18.97), artHeight = islandWidth * 0.75, labelHeight = 35.6;
  const stops = islands.map((island, index) => {
    const [x, y] = island.wide;
    const left = px(x) - islandWidth / 2, top = py(y) - py(28.03) / 2;
    const art = renderToStaticMarkup(<IslandArt kind={island.kind}/>).replace(/ class="[^"]*"| aria-hidden="true"/g, '').replace('<svg ', `<svg x="${left}" y="${top}" width="${islandWidth}" height="${artHeight}" `);
    const labelWidth = px(labelWidths[island.name]), labelLeft = px(x) - labelWidth / 2, labelTop = top + artHeight * 0.921;
    return `${art}<g><rect x="${labelLeft}" y="${labelTop}" width="${labelWidth}" height="${labelHeight}" rx="${labelHeight / 2}" fill="#fffaf0" fill-opacity="0.95" stroke="#e3d5b8" stroke-width="0.8"/>`
      + `<circle cx="${labelLeft + 6 + 11}" cy="${labelTop + labelHeight / 2}" r="11" fill="#305f52"/>`
      + `<text x="${labelLeft + 17}" y="${labelTop + labelHeight / 2 + 4.2}" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#fff9ec">${index + 1}</text>`
      + `<text x="${labelLeft + 6 + 22 + 7}" y="${labelTop + labelHeight / 2 + 5}" font-family="Georgia, serif" font-size="15" fill="#443e32">${island.name}</text></g>`;
  }).join('');
  // Aara in the boat, showing her head and shoulders over the hull as on the page. On the page the boat docks
  // over Ghar's label; for print it sits a little lower in open water so the label stays readable.
  const lower = 15;
  const rider = { x: px(4.11), y: py(62.86 + lower), w: px(5.89), h: py(9.99) };
  const aara = draw('aara', 'neutral').replace('<svg ', `<svg x="${rider.x}" y="${rider.y}" width="${rider.w}" height="${rider.w * 410 / 250}" `);
  const hull = { x: px(2.43), y: py(70.31 + lower), w: px(9.39) };
  const boat = `<clipPath id="rider"><rect x="${rider.x}" y="${rider.y}" width="${rider.w}" height="${rider.h}"/></clipPath><g clip-path="url(#rider)">${aara}</g>`
    + `<svg x="${hull.x}" y="${hull.y}" width="${hull.w}" height="${hull.w * 50 / 120}" viewBox="0 0 120 50"><path d="M6 18H114L100 42Q60 50 20 42Z" fill="#c4653f" stroke="#8f4528" stroke-width="2"/><path d="M12 24H108" stroke="#f3dcab" stroke-width="4"/><path d="M22 34H98" stroke="#a9512f" stroke-width="2" opacity=".6"/></svg>`;
  const inner = `<defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6e1"/><stop offset="0.55" stop-color="#93d0c9"/><stop offset="1" stop-color="#7fc3bd"/></linearGradient>`
    + `<pattern id="waves" width="120" height="46" patternUnits="userSpaceOnUse"><ellipse cx="60" cy="23" rx="13.2" ry="2.4" fill="#ffffff" fill-opacity="0.33"/></pattern>`
    + `<clipPath id="frame"><rect width="${W}" height="${H}" rx="28"/></clipPath></defs>`
    + (scenery ? `<g clip-path="url(#frame)"><rect width="${W}" height="${H}" fill="url(#sea)"/><rect width="${W}" height="${H}" fill="url(#waves)"/>`
    + `<g fill="#fbe3a4"><circle cx="${W * 0.895}" cy="${py(8) + W * 0.045}" r="${W * 0.045 + 30}" fill-opacity="0.1"/><circle cx="${W * 0.895}" cy="${py(8) + W * 0.045}" r="${W * 0.045 + 14}" fill-opacity="0.2"/><circle cx="${W * 0.895}" cy="${py(8) + W * 0.045}" r="${W * 0.045}"/></g>`
    + `<g fill="#ffffff" fill-opacity="0.85">${cloud(8, 6, 9)}${cloud(46, 13, 7)}${cloud(72, 4, 6)}</g>` : '')
    + (routeColour ? `<path d="${routePath}" fill="none" stroke="${routeColour}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" opacity="0.85"/>` : '')
    + (scenery ? `${stops}${boat}</g><rect x="0.4" y="0.4" width="${W - 0.8}" height="${H - 0.8}" rx="28" fill="none" stroke="#b9ddd6" stroke-width="0.8"/>` : stops);
  return svgFile(inner, W, H);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
