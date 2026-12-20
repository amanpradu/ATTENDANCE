import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  compareDescriptors,
  computeFrameMotion,
  extractFaceDescriptor,
  FACE_MATCH_THRESHOLD,
  getLocalFaceThumb,
  saveLocalFaceThumb,
} from '../utils/faceRecognition';

interface FaceVerificationModalProps {
  open: boolean;
  mode: 'enroll' | 'verify';
  employeeId: string;
  employeeName: string;
  enrolledDescriptor?: number[];
  onClose: () => void;
  onEnrolled?: (descriptor: number[]) => void;
  onVerified?: (matchScore: number) => void;
}

type ScanPhase = 'starting' | 'ready' | 'scanning' | 'passed' | 'failed' | 'camera-error';

export function FaceVerificationModal({
  open,
  mode,
  employeeId,
  employeeName,
  enrolledDescriptor,
  onClose,
  onEnrolled,
  onVerified,
}: FaceVerificationModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [phase, setPhase] = useState<ScanPhase>('starting');
  const [statusMessage, setStatusMessage] = useState<string>('Initializing front camera...');
  const [matchScore, setMatchScore] = useState<number | null>(null);
  const [livenessMotion, setLivenessMotion] = useState<number | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [cameraAvailable, setCameraAvailable] = useState<boolean>(true);

  const enrolledThumb = getLocalFaceThumb(employeeId);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setPhase('starting');
    setMatchScore(null);
    setLivenessMotion(null);
    setCapturedPreview(null);
    setStatusMessage('Requesting front camera access...');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraAvailable(false);
      setPhase('camera-error');
      setStatusMessage(
        'Live webcam is unavailable in this browser. Upload a clear selfie photo below to continue.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraAvailable(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setPhase('ready');
      setStatusMessage(
        mode === 'enroll'
          ? 'Center your face inside the oval in good lighting, then click Capture & Enroll.'
          : 'Align your face inside the oval, blink naturally, and click Verify Live Face.'
      );
    } catch (err) {
      setCameraAvailable(false);
      setPhase('camera-error');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setStatusMessage(
          'Camera permission was denied. Allow camera access in your browser bar, or upload a selfie photo below.'
        );
      } else {
        setStatusMessage(
          'Could not open a webcam on this device. You can upload a clear selfie photo below instead.'
        );
      }
    }
  }, [mode, stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    void startCamera();
    return () => {
      stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  if (!open) return null;

  const finalizeDescriptor = (
    descriptor: number[],
    previewDataUrl: string,
    motionDelta: number | null,
    isUploadFallback = false
  ) => {
    setCapturedPreview(previewDataUrl || null);

    if (mode === 'enroll') {
      saveLocalFaceThumb(employeeId, previewDataUrl);
      setPhase('passed');
      setStatusMessage(`Face biometric enrolled successfully for ${employeeName}.`);
      stopCamera();
      onEnrolled?.(descriptor);
      return;
    }

    if (!enrolledDescriptor || enrolledDescriptor.length !== descriptor.length) {
      setPhase('failed');
      setStatusMessage('No enrolled face template found. Please enroll your face first.');
      return;
    }

    // Anti-spoofing check on live video feed (static/frozen frame check)
    if (!isUploadFallback && motionDelta !== null && motionDelta < 0.12) {
      setPhase('failed');
      setLivenessMotion(motionDelta);
      setStatusMessage(
        'Anti-spoofing liveness check failed: completely static frame detected. Please blink or move slightly and retry.'
      );
      return;
    }

    const score = compareDescriptors(enrolledDescriptor, descriptor);
    setMatchScore(score);
    setLivenessMotion(motionDelta);

    if (score >= FACE_MATCH_THRESHOLD) {
      setPhase('passed');
      setStatusMessage(
        `Identity confirmed (${score}% match${isUploadFallback ? '' : ' · Liveness Passed'}).`
      );
      stopCamera();
      onVerified?.(score);
    } else {
      setPhase('failed');
      setStatusMessage(
        `Face mismatch (${score}% match; minimum ${FACE_MATCH_THRESHOLD}% required). Proxy punch blocked — adjust lighting and retry.`
      );
    }
  };

  const handleLiveCapture = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      setStatusMessage('Camera is still warming up. Please wait 1 second and try again.');
      return;
    }

    setPhase('scanning');
    setStatusMessage(
      mode === 'enroll'
        ? 'Analyzing facial geometry and lighting...'
        : 'Step 1/2: Capturing frame & running anti-spoofing liveness check...'
    );

    const frame1 = extractFaceDescriptor(video);
    if (!frame1.ok) {
      setPhase('failed');
      setStatusMessage(frame1.error || 'Could not detect clear facial features.');
      return;
    }

    if (mode === 'enroll') {
      finalizeDescriptor(frame1.descriptor, frame1.previewDataUrl, null, false);
      return;
    }

    // Wait 450ms and capture a second live frame for real liveness motion verification
    await new Promise((resolve) => setTimeout(resolve, 450));
    setStatusMessage('Step 2/2: Comparing live facial vector against enrolled biometric...');

    const frame2 = extractFaceDescriptor(video);
    if (!frame2.ok) {
      setPhase('failed');
      setStatusMessage(frame2.error || 'Face moved out of frame during liveness scan.');
      return;
    }

    const motionDelta = computeFrameMotion(frame1.grayPatch, frame2.grayPatch);
    // Average the two live descriptors for robust comparison
    const avgDescriptor = frame1.descriptor.map((v, i) =>
      Number(((v + frame2.descriptor[i]) / 2).toFixed(4))
    );
    finalizeDescriptor(avgDescriptor, frame2.previewDataUrl, motionDelta, false);
  };

  const handlePhotoUpload = (file: File) => {
    setPhase('scanning');
    setStatusMessage('Processing uploaded selfie image...');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const result = extractFaceDescriptor(img);
        if (!result.ok) {
          setPhase('failed');
          setStatusMessage(result.error || 'Uploaded photo could not be verified.');
          return;
        }
        finalizeDescriptor(result.descriptor, result.previewDataUrl, null, true);
      };
      img.onerror = () => {
        setPhase('failed');
        setStatusMessage('Could not read the uploaded image file.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const ovalStroke =
    phase === 'passed'
      ? '#166534'
      : phase === 'failed'
        ? '#BA1A1A'
        : phase === 'scanning'
          ? '#B45309'
          : '#FFFFFF';

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="face-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCamera();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4 max-h-[94vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-secondary mb-0.5">
              <ScanFace className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{mode === 'enroll' ? 'Biometric Enrollment' : 'Anti-Spoofing Face Verification'}</span>
            </span>
            <h2 id="face-modal-title" className="font-headline text-headline-md text-light-on-surface">
              {mode === 'enroll' ? `Enroll Face · ${employeeName}` : `Verify Identity · ${employeeName}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low flex items-center justify-center"
            aria-label="Close face verification modal"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="relative rounded-md overflow-hidden bg-light-on-surface border border-light-outline-variant aspect-[4/3] flex items-center justify-center">
          {cameraAvailable && phase !== 'passed' ? (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover -scale-x-100"
              />
              {/* Face Alignment Oval Overlay */}
              <svg
                viewBox="0 0 400 300"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <mask id="face-oval-mask">
                    <rect width="400" height="300" fill="white" />
                    <ellipse cx="200" cy="142" rx="88" ry="110" fill="black" />
                  </mask>
                </defs>
                <rect width="400" height="300" fill="rgba(27,20,16,0.45)" mask="url(#face-oval-mask)" />
                <ellipse
                  cx="200"
                  cy="142"
                  rx="88"
                  ry="110"
                  fill="none"
                  stroke={ovalStroke}
                  strokeWidth="3"
                  strokeDasharray={phase === 'scanning' ? '8 5' : undefined}
                />
              </svg>
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-sm bg-light-on-surface/75 text-light-surface font-mono text-mono-sm">
                {phase === 'scanning' ? 'SCANNING LIVENESS...' : 'LIVE CAMERA'}
              </div>
            </>
          ) : capturedPreview ? (
            <div className="w-full h-full bg-light-surface-container-low flex flex-col items-center justify-center gap-3 p-4">
              <div className="flex items-center gap-4">
                {mode === 'verify' && enrolledThumb && (
                  <div className="flex flex-col items-center gap-1">
                    <img
                      src={enrolledThumb}
                      alt="Enrolled reference"
                      className="w-24 h-24 rounded-full object-cover border-2 border-light-outline-variant"
                    />
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Enrolled
                    </span>
                  </div>
                )}
                <div className="flex flex-col items-center gap-1">
                  <img
                    src={capturedPreview}
                    alt="Captured selfie"
                    className={`w-24 h-24 rounded-full object-cover border-2 ${
                      phase === 'passed' ? 'border-success' : 'border-light-error'
                    }`}
                  />
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Live Capture
                  </span>
                </div>
              </div>
              {matchScore !== null && (
                <span
                  className={`px-3 py-1 rounded-sm font-mono text-mono-md tabular-nums ${
                    phase === 'passed'
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-light-error-container text-light-on-error-container'
                  }`}
                >
                  Match Score: {matchScore}% {livenessMotion !== null ? `· Motion ${livenessMotion}` : ''}
                </span>
              )}
            </div>
          ) : (
            <div className="p-6 text-center flex flex-col items-center gap-2 text-light-surface">
              <Camera className="w-8 h-8 opacity-80" aria-hidden="true" />
              <p className="font-body text-body-md max-w-xs opacity-90">
                Webcam unavailable or permission blocked. Use the selfie upload option below.
              </p>
            </div>
          )}
        </div>

        {/* Status Banner */}
        <div
          role="status"
          className={`p-3 rounded-sm border flex items-start gap-2.5 ${
            phase === 'passed'
              ? 'bg-success-container border-success text-on-success-container'
              : phase === 'failed' || phase === 'camera-error'
                ? 'bg-light-error-container border-light-error text-light-on-error-container'
                : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
          }`}
        >
          {phase === 'passed' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : phase === 'failed' || phase === 'camera-error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-light-secondary shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span className="font-body text-body-md">{statusMessage}</span>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-light-secondary" aria-hidden="true" />
            <span>Upload Selfie Photo</span>
            <input
              type="file"
              accept="image/*"
              capture="user"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePhotoUpload(file);
                e.target.value = '';
              }}
            />
          </label>

          <div className="flex items-center gap-2">
            {phase === 'passed' ? (
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-md hover:opacity-90"
              >
                Done
              </button>
            ) : (
              <>
                {(phase === 'failed' || phase === 'camera-error') && (
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry Camera</span>
                  </button>
                )}
                {cameraAvailable && (
                  <button
                    type="button"
                    disabled={phase === 'starting' || phase === 'scanning'}
                    onClick={() => void handleLiveCapture()}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-md hover:opacity-90 disabled:opacity-50"
                  >
                    <ScanFace className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {phase === 'scanning'
                        ? 'Verifying...'
                        : mode === 'enroll'
                          ? 'Capture & Enroll Face'
                          : 'Verify Live Face'}
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
