// Exports Dadi, Aara and Aarav exactly as the app draws them, for print (posters, standee, deck).
//   npx tsx scripts/export-characters.tsx
// Writes poster-art/<character>-<expression>.svg (vector, any size) and .png (transparent, 5000 px tall),
// plus family.svg / family.png with all three side by side. Animation is switched off, so each is at rest.
import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import sharp from 'sharp';
import { Character } from '../components/characters/Character';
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

async function save(name: string, svg: string, height: number) {
  writeFileSync(`${folder}/${name}.svg`, svg);
  await sharp(Buffer.from(svg), { density: 72 * height / 410 * 1.05 }).resize({ height }).png().toFile(`${folder}/${name}.png`);
  console.log(`✔ ${name}`);
}

async function main() {
  mkdirSync(folder, { recursive: true });
  for (const character of characters) for (const expression of expressions) {
    const art = draw(character, expression).replace('<svg ', '<svg x="0" y="0" width="250" height="410" ');
    await save(`${character}-${expression}`, svgFile(art, 250, 410), 5000);
  }
  // The family: Dadi full height, the children at the size the story stage gives them (92%).
  const place = (character: CharacterId, x: number, scale: number) =>
    draw(character, 'happy').replace('<svg ', `<svg x="${x}" y="${410 * (1 - scale)}" width="${250 * scale}" height="${410 * scale}" `);
  await save('family', svgFile(place('dadi', 0, 1) + place('aara', 235, 0.92) + place('aarav', 455, 0.92), 690, 410), 4000);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
