import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

interface QRCodeCanvasProps {
  value: string;
  size?: number;
  label?: string;
}

export function QRCodeCanvas({ value, size = 196, label = 'Parking pass QR code' }: QRCodeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;

    QRCode.toCanvas(
      canvas,
      value,
      {
        width: size,
        margin: 2,
        color: {
          dark: '#0B1D3A',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      },
      (err) => {
        if (err) setError('Unable to generate QR code');
        else setError(null);
      },
    );
  }, [value, size]);

  if (error) {
    return (
      <div className="flex h-48 w-48 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600">
        {error}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-label={label}
      className="rounded-lg border border-slate-200 bg-white"
    />
  );
}
