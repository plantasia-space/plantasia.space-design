import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flower2, Snail, Sprout } from 'lucide-react';
import {
  Button,
  FourCornerCard,
  ImageCropper,
  KingdomSelector,
  Label,
} from 'plantasia.space-design/react';

// The shape picker's options. `source` aspect + a shape is the studio's config: crop any part of
// the image at its own proportions, or snap to a square and mask it to a circle/diamond/hexagon.
const SHAPES = ['square', 'circle', 'diamond', 'hexagon'];

// Source categories. Three today; the dropdown variant exists because this list grows.
export const KINGDOMS = [
  { value: 'plantae', label: 'Plantae', icon: Flower2, description: 'Plants and their kin' },
  { value: 'fungi', label: 'Fungi', icon: Sprout, description: 'Mushrooms, moulds, lichens' },
  { value: 'animalia', label: 'Animalia', icon: Snail, description: 'Animals of every scale' },
];

// The formats a clip can be released in — the reason the cropper locks an aspect at all.
const FORMATS = [
  { id: 'square', label: '1:1', width: 1080, height: 1080 },
  { id: 'portrait', label: '9:16', width: 1080, height: 1920 },
  { id: 'social', label: '4:5', width: 1080, height: 1350 },
  { id: 'wide', label: '16:9', width: 1920, height: 1080 },
];

const KINGDOM_HUES = { plantae: 110, fungi: 25, animalia: 265 };

/**
 * Draw a stand-in source image: a hued gradient with a coordinate grid, so a crop is visibly a crop
 * (you can see which part of the grid survived) without the playground shipping a binary asset.
 * Deliberately NOT the crop aspect — the point is adapting an arbitrary image to a fixed format.
 */
export function generateImage(kingdom, seed) {
  const w = 1400;
  const h = 900;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const hue = KINGDOM_HUES[kingdom] ?? 200;

  const gradient = ctx.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, `hsl(${hue} 60% 22%)`);
  gradient.addColorStop(0.5, `hsl(${(hue + 40) % 360} 55% 45%)`);
  gradient.addColorStop(1, `hsl(${(hue + 80) % 360} 65% 30%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= w; x += 100) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 100) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '600 44px system-ui, sans-serif';
  ctx.fillText(`${kingdom} · ${seed}`, 60, 90);
  ctx.font = '400 26px system-ui, sans-serif';
  ctx.fillText(`source ${w}×${h}`, 60, 132);

  return canvas.toDataURL('image/png');
}

export function ImageCropperDemo() {
  const [kingdom, setKingdom] = useState('plantae');
  const [format, setFormat] = useState(FORMATS[0]);
  const [variant, setVariant] = useState('dropdown');
  const [open, setOpen] = useState(false);
  const [useSourceAspect, setUseSourceAspect] = useState(false);
  const [shape, setShape] = useState('square');
  const [image, setImage] = useState('');
  const [result, setResult] = useState(null);
  const [resultSize, setResultSize] = useState(null);
  const seedRef = useRef(1);

  useEffect(() => {
    setImage(generateImage('plantae', 1));
  }, []);

  // The in-cropper picker hands its current selection here, so one handler serves both pickers.
  const handleRegenerate = useCallback(({ kingdom: pickedKingdom }) => {
    seedRef.current += 1;
    return generateImage(pickedKingdom || 'plantae', seedRef.current);
  }, []);

  const handleCropComplete = useCallback((dataUrl) => {
    setResult(dataUrl);
    setOpen(false);
    const probe = new Image();
    probe.onload = () => setResultSize({ width: probe.naturalWidth, height: probe.naturalHeight });
    probe.src = dataUrl;
  }, []);

  const aspect = useMemo(() => format.width / format.height, [format]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <FourCornerCard className="p-4">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 220 }}>
            <Label>Source category (outside the cropper)</Label>
            <KingdomSelector
              options={KINGDOMS}
              value={kingdom}
              onValueChange={(next) => {
                setKingdom(next);
                seedRef.current += 1;
                setImage(generateImage(next, seedRef.current));
              }}
              variant={variant}
              aria-label="Source category"
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Label>Selector variant</Label>
            <div style={{ display: 'flex', gap: 8 }}>
              {['dropdown', 'icons'].map((v) => (
                <Button
                  key={v}
                  size="sm"
                  variant={variant === v ? 'default' : 'outline'}
                  onClick={() => setVariant(v)}
                >
                  {v}
                </Button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Label>Output format</Label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {FORMATS.map((f) => (
                <Button
                  key={f.id}
                  size="sm"
                  variant={format.id === f.id ? 'default' : 'outline'}
                  onClick={() => setFormat(f)}
                >
                  {f.label}
                </Button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Label>Aspect</Label>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" variant={useSourceAspect ? 'outline' : 'default'} onClick={() => setUseSourceAspect(false)}>format</Button>
              <Button size="sm" variant={useSourceAspect ? 'default' : 'outline'} onClick={() => setUseSourceAspect(true)}>source</Button>
            </div>
          </div>

          <Button onClick={() => setOpen(true)} disabled={!image}>
            Crop image
          </Button>
        </div>
      </FourCornerCard>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
        <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <figcaption style={{ fontSize: 12, opacity: 0.7 }}>Source (1400×900, any aspect)</figcaption>
          {image ? (
            <img src={image} alt="" style={{ width: 320, borderRadius: 8, display: 'block' }} />
          ) : null}
        </figure>

        <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <figcaption style={{ fontSize: 12, opacity: 0.7 }}>
            Cropped result{' '}
            {resultSize ? (
              <strong>
                {resultSize.width}×{resultSize.height}
                {resultSize.width === format.width && resultSize.height === format.height
                  ? ' — matches the format exactly'
                  : ' — does NOT match the format'}
              </strong>
            ) : null}
          </figcaption>
          {result ? (
            <img
              src={result}
              alt=""
              style={{ width: 240, borderRadius: 8, display: 'block', background: '#000' }}
            />
          ) : (
            <div style={{ width: 240, height: 160, borderRadius: 8, border: '1px dashed currentColor', opacity: 0.4 }} />
          )}
        </figure>
      </div>

      {image ? (
        <ImageCropper
          open={open}
          image={image}
          aspect={useSourceAspect ? 'source' : aspect}
          shapeOptions={SHAPES}
          frameShape={shape}
          onFrameShapeChange={setShape}
          outputMimeType="image/webp"
          outputWidth={useSourceAspect ? 0 : format.width}
          outputHeight={useSourceAspect ? 0 : format.height}
          onCropComplete={handleCropComplete}
          onCancel={() => setOpen(false)}
          onRegenerate={handleRegenerate}
          // Shown on touch too, so the control is reachable when this demo is opened on a phone.
          regenerateOnMobile
          kingdomOptions={KINGDOMS}
          kingdom={kingdom}
          onKingdomChange={setKingdom}
          kingdomVariant={variant}
        />
      ) : null}
    </div>
  );
}
