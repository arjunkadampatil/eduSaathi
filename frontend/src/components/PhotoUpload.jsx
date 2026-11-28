import { useCallback, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import { useTranslation } from 'react-i18next';
import { Camera } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Avatar, Modal, Spinner } from './ui';

// Draws the chosen square of the image onto a 400x400 canvas and returns a JPEG blob, so uploads
// stay small no matter how big the original photo is.
async function cropToBlob(src, area) {
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 400;
  canvas.getContext('2d').drawImage(image, area.x, area.y, area.width, area.height, 0, 0, 400, 400);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
}

export default function PhotoUpload({ user, onUploaded }) {
  const { t } = useTranslation();
  const toast = useToast();
  const inputRef = useRef(null);
  const [src, setSrc] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState(null);
  const [busy, setBusy] = useState(false);

  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error(t('profile.photoHint'));
    const reader = new FileReader();
    reader.onload = () => {
      setSrc(reader.result);
      setZoom(1);
      setCrop({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
  };

  const onCropComplete = useCallback((_, pixels) => setArea(pixels), []);

  const upload = async () => {
    setBusy(true);
    try {
      const blob = await cropToBlob(src, area);
      const body = new FormData();
      body.append('photo', blob, 'photo.jpg');
      await api.upload('/api/me/photo', body);
      toast.success(t('profile.photoSaved'));
      setSrc(null);
      onUploaded?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <Avatar name={user.name} photo={user.photo} size="h-20 w-20 text-2xl" />
      <div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => inputRef.current?.click()}>
          <Camera className="h-4 w-4" aria-hidden="true" /> {t('profile.changePhoto')}
        </button>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{t('profile.photoHint')}</p>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} tabIndex={-1} aria-label={t('profile.changePhoto')} />
      </div>

      <Modal open={Boolean(src)} onClose={() => !busy && setSrc(null)} title={t('profile.crop')}>
        <div className="relative h-72 overflow-hidden rounded-card bg-slate-900">
          {src && <Cropper image={src} crop={crop} zoom={zoom} aspect={1} cropShape="round" showGrid={false} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={onCropComplete} />}
        </div>
        <label className="mt-4 block text-sm">
          <span className="label">{t('profile.zoom')}</span>
          <input type="range" min={1} max={3} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full accent-primary-600" />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => setSrc(null)} disabled={busy}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" onClick={upload} disabled={busy || !area}>
            {busy && <Spinner className="h-4 w-4" />} {busy ? t('profile.uploading') : t('profile.usePhoto')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
