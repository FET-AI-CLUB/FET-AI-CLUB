import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

interface QrScannerBoxProps {
  initialCode?: string;
  onDetected: (rawCode: string) => void;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options: { formats: string[] }) => BarcodeDetectorLike;
  }
}

export function QrScannerBox({ initialCode = '', onDetected }: QrScannerBoxProps) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialCode) setCodeInput(initialCode);
  }, [initialCode]);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCameraScan = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is unavailable in this browser. Enter the session code below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
      streamRef.current = stream;
      setCameraActive(true);

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });

      const detector = window.BarcodeDetector
        ? new window.BarcodeDetector({ formats: ['qr_code'] })
        : null;

      if (!canvasRef.current) {
        canvasRef.current = document.createElement('canvas');
      }

      const scanLoop = async () => {
        if (!streamRef.current || !videoRef.current) return;
        const video = videoRef.current;
        try {
          if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
            let raw: string | undefined;

            if (detector) {
              const codes = await detector.detect(video);
              raw = codes[0]?.rawValue;
            }

            if (!raw && canvasRef.current) {
              const canvas = canvasRef.current;
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
                  inversionAttempts: 'dontInvert',
                });
                raw = decoded?.data;
              }
            }

            if (raw) {
              setCodeInput(raw);
              stopCamera();
              onDetected(raw);
              return;
            }
          }
        } catch {
          // Ignore single frame detection failures
        }
        if (streamRef.current) {
          rafRef.current = requestAnimationFrame(() => void scanLoop());
        }
      };

      rafRef.current = requestAnimationFrame(() => void scanLoop());
    } catch {
      setCameraError('Camera permission was denied or no camera was found.');
      stopCamera();
    }
  };

  return (
    <div className="qr-scanner-box">
      <div className="qr-scanner-controls">
        {!cameraActive ? (
          <button
            type="button"
            className="society-button society-button--secondary"
            onClick={() => void startCameraScan()}
          >
            Scan QR with Camera
          </button>
        ) : (
          <button
            type="button"
            className="society-button society-button--secondary"
            onClick={stopCamera}
          >
            Stop Camera
          </button>
        )}
      </div>

      {cameraActive && (
        <div className="qr-video-wrap">
          <video ref={videoRef} playsInline muted className="qr-video" />
          <p className="qr-video-hint">Point your camera at the session QR code displayed by Admin.</p>
        </div>
      )}

      {cameraError && (
        <p style={{ fontSize: 13, color: 'var(--soc-muted)', marginTop: 10 }}>{cameraError}</p>
      )}

      <form
        className="address-box"
        style={{ marginTop: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          onDetected(codeInput);
        }}
      >
        <input
          type="text"
          aria-label="Session QR code or check-in link"
          placeholder="Paste QR link or enter code (e.g. FET-ML-W1-4821)"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          style={{
            flex: 1,
            background: 'var(--soc-bg)',
            border: '1px solid var(--soc-line)',
            color: 'var(--soc-text)',
            fontFamily: 'var(--font-mono)',
            fontSize: 13,
            padding: '12px 14px',
            minWidth: 0,
          }}
        />
        <button type="submit" className="society-button" style={{ minHeight: 44 }}>
          Check in
        </button>
      </form>
    </div>
  );
}
