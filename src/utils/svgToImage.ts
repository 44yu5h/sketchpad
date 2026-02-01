import type { SVGElement } from '../types/drawing';

/**
 * Converts SVG elements to a data URL image for vision model analysis
 */
export async function svgElementsToDataUrl(
  elements: SVGElement[],
  width: number = 800,
  height: number = 600
): Promise<string> {
  // Create SVG string from elements
  const svgString = createSvgString(elements, width, height);

  // Convert SVG to data URL
  const svgBlob = new Blob([svgString], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(svgBlob);

  // Create canvas and draw SVG
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }

      // Draw white background
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, width, height);

      // Draw SVG
      ctx.drawImage(img, 0, 0);

      // Convert to data URL
      const dataUrl = canvas.toDataURL('image/png');
      URL.revokeObjectURL(url);
      resolve(dataUrl);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load SVG image'));
    };

    img.src = url;
  });
}

function createSvgString(
  elements: SVGElement[],
  width: number,
  height: number
): string {
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  svg += `<rect width="${width}" height="${height}" fill="white"/>`;

  for (const element of elements) {
    svg += elementToSvgString(element, width, height);
  }

  svg += '</svg>';
  return svg;
}

function elementToSvgString(
  element: SVGElement,
  width: number,
  height: number
): string {
  const { type, attrs } = element;

  // Convert percentage-based coordinates to pixels
  const processedAttrs: Record<string, string | number> = {};

  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'text-content') continue;

    if (
      [
        'x',
        'y',
        'x1',
        'y1',
        'x2',
        'y2',
        'cx',
        'cy',
        'width',
        'height',
        'r',
        'rx',
        'ry',
      ].includes(key)
    ) {
      const numValue = Number(value);
      if (key.includes('x') || key === 'width' || key === 'cx') {
        processedAttrs[key] = (numValue / 100) * width;
      } else if (key.includes('y') || key === 'height' || key === 'cy') {
        processedAttrs[key] = (numValue / 100) * height;
      } else {
        processedAttrs[key] = (numValue / 100) * Math.min(width, height);
      }
    } else if (key === 'font-size') {
      processedAttrs['font-size'] =
        (Number(value) / 100) * Math.min(width, height) * 2.5;
    } else {
      processedAttrs[key] = value;
    }
  }

  const attrString = Object.entries(processedAttrs)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');

  if (type === 'text') {
    const textContent = attrs['text-content'] || '';
    return `<text ${attrString}>${textContent}</text>`;
  }

  return `<${type} ${attrString} />`;
}
