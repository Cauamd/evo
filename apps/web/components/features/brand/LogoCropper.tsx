"use client";

import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

const OUT = 256;
const MAX_BYTES = 5 * 1024 * 1024;

/** Escolhe e recorta o logo em quadrado (zoom e posição) e devolve um PNG de 256×256. */
export function LogoUpload({ onChange }: { onChange: (png: Blob, previewUrl: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-label="Escolher arquivo do logo"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > MAX_BYTES) {
            toast.error("Imagem grande demais. Use até 5 MB.");
            return;
          }
          const r = new FileReader();
          r.onload = () => setSrc(String(r.result));
          r.readAsDataURL(f);
        }}
      />
      <Button type="button" variant="secondary" icon={<Upload className="h-4 w-4" strokeWidth={1.75} />} onClick={() => input.current?.click()}>
        Enviar logo
      </Button>
      {src && (
        <CropModal
          src={src}
          onClose={() => setSrc(null)}
          onDone={(blob, url) => {
            onChange(blob, url);
            setSrc(null);
          }}
        />
      )}
    </>
  );
}

function CropModal({ src, onClose, onDone }: { src: string; onClose: () => void; onDone: (b: Blob, url: string) => void }) {
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.onerror = () => toast.error("Não deu para abrir essa imagem.");
    i.src = src;
  }, [src]);

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx || !img) return;
    ctx.clearRect(0, 0, OUT, OUT);
    const side = Math.min(img.width, img.height) / zoom;
    const sx = (img.width - side) / 2 + (x / 100) * (img.width - side) * 0.5;
    const sy = (img.height - side) / 2 + (y / 100) * (img.height - side) * 0.5;
    ctx.drawImage(img, Math.max(0, sx), Math.max(0, sy), side, side, 0, 0, OUT, OUT);
  }, [img, zoom, x, y]);

  const usar = () => {
    const cv = canvas.current;
    if (!cv) return;
    cv.toBlob((b) => {
      if (!b) {
        toast.error("Não deu para recortar o logo.");
        return;
      }
      onDone(b, cv.toDataURL("image/png"));
    }, "image/png");
  };

  const controles: [string, number, (v: number) => void, number, number, number][] = [
    ["Zoom", zoom, setZoom, 1, 4, 0.05],
    ["Horizontal", x, setX, -100, 100, 1],
    ["Vertical", y, setY, -100, 100, 1],
  ];

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="Recortar o logo"
      description="Ajuste até o logo ficar bem enquadrado no quadrado."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={usar} disabled={!img}>
            Usar este recorte
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex justify-center">
          <canvas ref={canvas} width={OUT} height={OUT} className="h-40 w-40 rounded-[16px] border border-[var(--line-light)] bg-white" aria-label="Prévia do recorte" role="img" />
        </div>
        {controles.map(([label, v, setV, min, max, step]) => (
          <label key={label} className="block text-[14px] text-ink-soft">
            {label}
            <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => setV(Number(e.target.value))} className="mt-1 w-full accent-[var(--brand)]" />
          </label>
        ))}
      </div>
    </Modal>
  );
}
