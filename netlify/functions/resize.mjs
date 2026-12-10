import sharp from 'sharp';
import { json } from '../lib/http.mjs';

const MAX_SIDE = 4000;
const FORMATS = new Set(['jpeg', 'png', 'webp']);

export default async (request) => {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'multipart/form-data required' }, 400);
  }

  const file = form.get('image');
  if (!file || typeof file === 'string' || !file.size) {
    return json({ error: 'image is required' }, 400);
  }

  const width = Math.min(MAX_SIDE, Math.max(1, Number(form.get('width')) || 800));
  const heightValue = Number(form.get('height')) || 0;
  const height = heightValue > 0 ? Math.min(MAX_SIDE, Math.max(1, heightValue)) : null;
  const requested = String(form.get('format') || 'jpeg').toLowerCase();
  const format = FORMATS.has(requested) ? requested : 'jpeg';

  try {
    const input = Buffer.from(await file.arrayBuffer());
    let pipeline = sharp(input).rotate().resize({
      width,
      height: height || undefined,
      fit: 'inside',
      withoutEnlargement: true,
    });

    pipeline = format === 'jpeg'
      ? pipeline.jpeg({ quality: 86, mozjpeg: true })
      : format === 'png'
        ? pipeline.png({ compressionLevel: 8 })
        : pipeline.webp({ quality: 86 });

    const output = await pipeline.toBuffer();
    return new Response(output, {
      status: 200,
      headers: {
        'content-type': format === 'jpeg' ? 'image/jpeg' : `image/${format}`,
        'cache-control': 'no-store',
        'content-disposition': `inline; filename="resized.${format === 'jpeg' ? 'jpg' : format}"`,
      },
    });
  } catch (error) {
    console.error('[resize]', error);
    return json({ error: 'image_processing_failed' }, 422);
  }
};
