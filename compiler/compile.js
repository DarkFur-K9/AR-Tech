import fs from 'node:fs';
import path from 'node:path';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { CompilerBase } from 'mind-ar/src/image-target/compiler-base.js';
import { buildTrackingImageList } from 'mind-ar/src/image-target/image-list.js';
import { extractTrackingFeatures } from 'mind-ar/src/image-target/tracker/extract-utils.js';
import 'mind-ar/src/image-target/detector/kernels/cpu/index.js';

/**
 * Pure-JS Canvas shim so MindAR's CompilerBase works without native node-canvas.
 */
class PureJSCanvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this._data = new Uint8ClampedArray(width * height * 4);
  }

  getContext() {
    const self = this;
    return {
      drawImage(img, dx = 0, dy = 0, dWidth = img.width, dHeight = img.height) {
        if (dWidth === img.width && dHeight === img.height && dx === 0 && dy === 0) {
          self._data.set(img.data);
          return;
        }
        // Nearest-neighbor fallback if resized
        for (let y = 0; y < dHeight; y++) {
          const sy = Math.min(img.height - 1, Math.floor((y * img.height) / dHeight));
          for (let x = 0; x < dWidth; x++) {
            const sx = Math.min(img.width - 1, Math.floor((x * img.width) / dWidth));
            const sIdx = (sy * img.width + sx) * 4;
            const dIdx = ((dy + y) * self.width + (dx + x)) * 4;
            self._data[dIdx] = img.data[sIdx];
            self._data[dIdx + 1] = img.data[sIdx + 1];
            self._data[dIdx + 2] = img.data[sIdx + 2];
            self._data[dIdx + 3] = img.data[sIdx + 3];
          }
        }
      },
      getImageData(sx, sy, sw, sh) {
        if (sx === 0 && sy === 0 && sw === self.width && sh === self.height) {
          return { width: sw, height: sh, data: self._data };
        }
        const out = new Uint8ClampedArray(sw * sh * 4);
        for (let y = 0; y < sh; y++) {
          const srcStart = ((sy + y) * self.width + sx) * 4;
          out.set(self._data.subarray(srcStart, srcStart + sw * 4), y * sw * 4);
        }
        return { width: sw, height: sh, data: out };
      },
    };
  }
}

class PureJSCompiler extends CompilerBase {
  createProcessCanvas(img) {
    return new PureJSCanvas(img.width, img.height);
  }

  compileTrack({ progressCallback, targetImages, basePercent }) {
    return new Promise((resolve) => {
      const percentPerImage = (100 - basePercent) / targetImages.length;
      let percent = 0;
      const list = [];
      for (let i = 0; i < targetImages.length; i++) {
        const imageList = buildTrackingImageList(targetImages[i]);
        const percentPerAction = percentPerImage / imageList.length;
        const trackingData = extractTrackingFeatures(imageList, () => {
          percent += percentPerAction;
          progressCallback(basePercent + percent);
        });
        list.push(trackingData);
      }
      resolve(list);
    });
  }
}

function loadImage(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') {
    const png = PNG.sync.read(buf);
    return { width: png.width, height: png.height, data: new Uint8ClampedArray(png.data) };
  }
  const decoded = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true });
  return {
    width: decoded.width,
    height: decoded.height,
    data: new Uint8ClampedArray(decoded.data),
  };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('Usage: node compile.js <output.mind> <image1> [image2 ...]');
    process.exit(1);
  }

  const [outputPath, ...imagePaths] = args;
  const images = imagePaths.map(loadImage);

  const compiler = new PureJSCompiler();
  await compiler.compileImageTargets(images, (progress) => {
    process.stdout.write(`progress:${Math.round(progress)}\n`);
  });

  const exported = compiler.exportData();
  fs.mkdirSync(path.dirname(path.resolve(outputPath)), { recursive: true });
  fs.writeFileSync(outputPath, Buffer.from(exported));
  console.log(`compiled:${outputPath}:${images.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
