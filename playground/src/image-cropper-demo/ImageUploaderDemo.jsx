import { useRef, useState } from 'react';
import {
  ImageUploader,
  Label,
  NameRegeneratorControls,
} from 'plantasia.space-design/react';
import { KINGDOMS, generateImage } from './ImageCropperDemo.jsx';

const NAMES = {
  plantae: ['Quercus robur', 'Ginkgo biloba', 'Salix alba'],
  fungi: ['Amanita muscaria', 'Morchella esculenta', 'Trametes versicolor'],
  animalia: ['Helix pomatia', 'Lampyris noctiluca', 'Octopus vulgaris'],
};

/**
 * The image field an entity form uses: pick or drop a file, or regenerate one from the chosen
 * kingdom — every image opens in the cropper first — then a fake upload runs with progress. Beside
 * it, the name generator row drawing from the same kingdom list.
 */
export function ImageUploaderDemo() {
  const [value, setValue] = useState(null);
  const [kingdom, setKingdom] = useState('plantae');
  const [log, setLog] = useState('');
  const [name, setName] = useState('');
  const [naming, setNaming] = useState(false);
  const seed = useRef(1);
  const timer = useRef(null);

  const upload = (file, { onProgress, signal }) =>
    new Promise((resolve, reject) => {
      let p = 0;
      const tick = setInterval(() => {
        if (signal.aborted) {
          clearInterval(tick);
          reject(new Error('aborted'));
          return;
        }
        p += 0.2;
        onProgress(Math.min(p, 1));
        if (p >= 1) {
          clearInterval(tick);
          setLog(`Uploaded ${file.name} · ${file.type} · ${Math.round(file.size / 1024)} KB`);
          resolve({ url: URL.createObjectURL(file) });
        }
      }, 150);
    });

  const regenerateName = () => {
    setNaming(true);
    timer.current = setTimeout(() => {
      const list = NAMES[kingdom];
      setName(list[Math.floor(Math.random() * list.length)]);
      setNaming(false);
    }, 700);
  };

  return (
    <div style={{ display: 'grid', gap: '2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
      <div style={{ maxWidth: 320 }}>
        <ImageUploader
          value={value}
          upload={upload}
          onRemove={() => setValue(null)}
          onRegenerate={({ kingdom: k }) => ({
            url: generateImage(k || kingdom, seed.current++),
            reference: `${k || kingdom} plate`,
          })}
          kingdomOptions={KINGDOMS}
          kingdom={kingdom}
          onKingdomChange={setKingdom}
          frameShape="hexagon"
          minWidth={840}
          minHeight={840}
          controlsPlacement="inside"
          placeholder={{ title: 'Drop or choose an image', subtitle: 'PNG, JPG or WEBP · minimum 840×840px' }}
        />
        <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginTop: '0.75rem' }}>{log || 'Nothing uploaded yet.'}</p>
      </div>
      <div style={{ display: 'grid', gap: '0.5rem', alignContent: 'start' }}>
        <NameRegeneratorControls
          label="Name"
          options={KINGDOMS}
          selectedValue={kingdom}
          onSelect={setKingdom}
          isRegenerating={naming}
          onRegenerate={regenerateName}
          onStop={() => {
            clearTimeout(timer.current);
            setNaming(false);
          }}
        />
        <Label>{name || '—'}</Label>
      </div>
    </div>
  );
}
