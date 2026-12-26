import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const resDir = path.join(process.cwd(), 'android', 'app', 'src', 'main', 'res');
const bgColor = { r: 11, g: 11, b: 11, alpha: 1 }; // #0B0B0B
const iconSrc = path.join(process.cwd(), 'public', 'icons', 'icon-512.png');
const maskableSrc = path.join(process.cwd(), 'public', 'icons', 'maskable-icon-512.png');

const mipmaps = {
  'mipmap-mdpi': { launcher: 48, fg: 108 },
  'mipmap-hdpi': { launcher: 72, fg: 162 },
  'mipmap-xhdpi': { launcher: 96, fg: 216 },
  'mipmap-xxhdpi': { launcher: 144, fg: 324 },
  'mipmap-xxxhdpi': { launcher: 192, fg: 432 },
};

const splashes = [
  ['drawable', 480, 480],
  ['drawable-port-mdpi', 320, 480],
  ['drawable-port-hdpi', 480, 800],
  ['drawable-port-xhdpi', 720, 1280],
  ['drawable-port-xxhdpi', 960, 1600],
  ['drawable-port-xxxhdpi', 1280, 1920],
  ['drawable-land-mdpi', 480, 320],
  ['drawable-land-hdpi', 800, 480],
  ['drawable-land-xhdpi', 1280, 720],
  ['drawable-land-xxhdpi', 1600, 960],
  ['drawable-land-xxxhdpi', 1920, 1280],
];

async function run() {
  for (const [folder, sizes] of Object.entries(mipmaps)) {
    const dir = path.join(resDir, folder);
    fs.mkdirSync(dir, { recursive: true });

    await sharp(maskableSrc)
      .resize(sizes.launcher, sizes.launcher, { fit: 'cover' })
      .flatten({ background: bgColor })
      .png()
      .toFile(path.join(dir, 'ic_launcher.png'));

    const r = sizes.launcher / 2;
    const circleMask = Buffer.from(
      `<svg width="${sizes.launcher}" height="${sizes.launcher}" xmlns="http://www.w3.org/2000/svg"><circle cx="${r}" cy="${r}" r="${r}" fill="#fff"/></svg>`
    );
    await sharp(maskableSrc)
      .resize(sizes.launcher, sizes.launcher, { fit: 'cover' })
      .flatten({ background: bgColor })
      .composite([{ input: circleMask, blend: 'dest-in' }])
      .png()
      .toFile(path.join(dir, 'ic_launcher_round.png'));

    // Keep foreground inside Android adaptive icon 66% safe zone
    const inner = Math.round(sizes.fg * 0.62);
    const pad = Math.floor((sizes.fg - inner) / 2);
    const fgIcon = await sharp(iconSrc)
      .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer();

    await sharp({
      create: {
        width: sizes.fg,
        height: sizes.fg,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: fgIcon, left: pad, top: pad }])
      .png()
      .toFile(path.join(dir, 'ic_launcher_foreground.png'));
  }

  for (const [folder, w, h] of splashes) {
    const dir = path.join(resDir, folder);
    fs.mkdirSync(dir, { recursive: true });
    const logoSize = Math.round(Math.min(w, h) * 0.32);
    const logoBuf = await sharp(iconSrc)
      .resize(logoSize, logoSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer();

    await sharp({
      create: { width: w, height: h, channels: 4, background: bgColor },
    })
      .composite([
        {
          input: logoBuf,
          left: Math.round((w - logoSize) / 2),
          top: Math.round((h - logoSize) / 2),
        },
      ])
      .png()
      .toFile(path.join(dir, 'splash.png'));
  }

  console.log('Generated PayTrail Android launcher icons and splash screens.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
