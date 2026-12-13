import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCodeSvg({ value, size = 210 }: { value: string; size?: number }) {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(value, {
      type: 'svg',
      margin: 2,
      width: size,
      color: {
        dark: '#2c1748',
        light: '#fdfbf8',
      },
    })
      .then((svg) => {
        if (!cancelled) setSvgMarkup(svg);
      })
      .catch(() => {
        if (!cancelled) setSvgMarkup('');
      });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!svgMarkup) {
    return (
      <div
        className="qr-frame-placeholder"
        style={{ width: size, height: size }}
        aria-label="Generating QR code"
      >
        Generating QR...
      </div>
    );
  }

  return (
    <div
      className="qr-frame"
      style={{ width: size, height: size }}
      aria-label={`QR Code for ${value}`}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}
