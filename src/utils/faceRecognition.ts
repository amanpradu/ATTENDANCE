export const FACE_MATCH_THRESHOLD = 72;
const PATCH_SIZE = 32;
const THUMB_STORAGE_PREFIX = 'dreamz-face-thumb-v1:';

export interface FaceExtractionResult {
  ok: boolean;
  descriptor: number[];
  brightness: number;
  contrast: number;
  previewDataUrl: string;
  grayPatch: Float32Array;
  error?: string;
}

function getSourceDimensions(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): { width: number; height: number } {
  if (source instanceof HTMLVideoElement) {
    return { width: source.videoWidth, height: source.videoHeight };
  }
  if (source instanceof HTMLImageElement) {
    return { width: source.naturalWidth || source.width, height: source.naturalHeight || source.height };
  }
  return { width: source.width, height: source.height };
}

/**
 * Extracts a compact, illumination-normalized 64-dimension facial feature vector
 * (32 spatial luminance blocks + 32 Sobel gradient magnitude blocks) from the
 * centered face oval region of a live camera frame or uploaded portrait.
 */
export function extractFaceDescriptor(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): FaceExtractionResult {
  const { width, height } = getSourceDimensions(source);
  if (!width || !height) {
    return {
      ok: false,
      descriptor: [],
      brightness: 0,
      contrast: 0,
      previewDataUrl: '',
      grayPatch: new Float32Array(0),
      error: 'Camera feed is not ready yet. Please wait a moment and try again.',
    };
  }

  // Crop centered oval bounding box (54% width x 68% height)
  const cropW = Math.max(32, Math.round(width * 0.54));
  const cropH = Math.max(32, Math.round(height * 0.68));
  const cropX = Math.max(0, Math.round((width - cropW) / 2));
  const cropY = Math.max(0, Math.round((height - cropH) / 2.2));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = PATCH_SIZE;
  workCanvas.height = PATCH_SIZE;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      ok: false,
      descriptor: [],
      brightness: 0,
      contrast: 0,
      previewDataUrl: '',
      grayPatch: new Float32Array(0),
      error: 'Canvas processing is unavailable in this browser.',
    };
  }

  ctx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, PATCH_SIZE, PATCH_SIZE);
  const imgData = ctx.getImageData(0, 0, PATCH_SIZE, PATCH_SIZE).data;

  // Build grayscale patch and measure mean brightness + contrast inside oval mask
  const gray = new Float32Array(PATCH_SIZE * PATCH_SIZE);
  const mask = new Uint8Array(PATCH_SIZE * PATCH_SIZE);
  let sum = 0;
  let count = 0;
  const cx = (PATCH_SIZE - 1) / 2;
  const cy = (PATCH_SIZE - 1) / 2;
  const rx = PATCH_SIZE * 0.46;
  const ry = PATCH_SIZE * 0.48;

  for (let y = 0; y < PATCH_SIZE; y++) {
    for (let x = 0; x < PATCH_SIZE; x++) {
      const idx = y * PATCH_SIZE + x;
      const p = idx * 4;
      const lum = 0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2];
      gray[idx] = lum;
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) {
        mask[idx] = 1;
        sum += lum;
        count++;
      }
    }
  }

  const mean = count > 0 ? sum / count : 0;
  let varSum = 0;
  for (let i = 0; i < gray.length; i++) {
    if (mask[i]) {
      const diff = gray[i] - mean;
      varSum += diff * diff;
    }
  }
  const stdDev = count > 0 ? Math.sqrt(varSum / count) : 0;

  // Generate small 96x96 local preview thumbnail (stored only in localStorage, never Firestore)
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 96;
  thumbCanvas.height = 96;
  const thumbCtx = thumbCanvas.getContext('2d');
  let previewDataUrl = '';
  if (thumbCtx) {
    thumbCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, 96, 96);
    previewDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);
  }

  if (mean < 22) {
    return {
      ok: false,
      descriptor: [],
      brightness: Math.round(mean),
      contrast: Math.round(stdDev),
      previewDataUrl,
      grayPatch: gray,
      error: 'Frame is too dark or camera is covered. Move to a well-lit area and align your face inside the oval.',
    };
  }
  if (mean > 245) {
    return {
      ok: false,
      descriptor: [],
      brightness: Math.round(mean),
      contrast: Math.round(stdDev),
      previewDataUrl,
      grayPatch: gray,
      error: 'Frame is overexposed. Reduce direct backlight and try again.',
    };
  }
  if (stdDev < 9) {
    return {
      ok: false,
      descriptor: [],
      brightness: Math.round(mean),
      contrast: Math.round(stdDev),
      previewDataUrl,
      grayPatch: gray,
      error: 'No clear facial features detected. Center your face inside the oval guide.',
    };
  }

  // Zero-mean, unit-variance normalized grayscale patch
  const norm = new Float32Array(PATCH_SIZE * PATCH_SIZE);
  const safeStd = Math.max(stdDev, 1);
  for (let i = 0; i < gray.length; i++) {
    norm[i] = mask[i] ? (gray[i] - mean) / safeStd : 0;
  }

  // Compute Sobel gradient magnitude patch
  const grad = new Float32Array(PATCH_SIZE * PATCH_SIZE);
  for (let y = 1; y < PATCH_SIZE - 1; y++) {
    for (let x = 1; x < PATCH_SIZE - 1; x++) {
      const i = y * PATCH_SIZE + x;
      if (!mask[i]) continue;
      const tl = norm[(y - 1) * PATCH_SIZE + (x - 1)];
      const tc = norm[(y - 1) * PATCH_SIZE + x];
      const tr = norm[(y - 1) * PATCH_SIZE + (x + 1)];
      const ml = norm[y * PATCH_SIZE + (x - 1)];
      const mr = norm[y * PATCH_SIZE + (x + 1)];
      const bl = norm[(y + 1) * PATCH_SIZE + (x - 1)];
      const bc = norm[(y + 1) * PATCH_SIZE + x];
      const br = norm[(y + 1) * PATCH_SIZE + (x + 1)];
      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      grad[i] = Math.sqrt(gx * gx + gy * gy);
    }
  }

  // Pool into 4 cols x 8 rows = 32 intensity features + 32 gradient features = 64 dims
  const rawVec: number[] = [];
  const cols = 4;
  const rows = 8;
  const cellW = PATCH_SIZE / cols;
  const cellH = PATCH_SIZE / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let s = 0;
      let n = 0;
      for (let y = Math.floor(r * cellH); y < Math.floor((r + 1) * cellH); y++) {
        for (let x = Math.floor(c * cellW); x < Math.floor((c + 1) * cellW); x++) {
          const idx = y * PATCH_SIZE + x;
          if (mask[idx]) {
            s += norm[idx];
            n++;
          }
        }
      }
      rawVec.push(n > 0 ? s / n : 0);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let s = 0;
      let n = 0;
      for (let y = Math.floor(r * cellH); y < Math.floor((r + 1) * cellH); y++) {
        for (let x = Math.floor(c * cellW); x < Math.floor((c + 1) * cellW); x++) {
          const idx = y * PATCH_SIZE + x;
          if (mask[idx]) {
            s += grad[idx];
            n++;
          }
        }
      }
      rawVec.push(n > 0 ? (s / n) * 0.45 : 0);
    }
  }

  // L2 normalize so cosine similarity is a simple dot product
  let magSq = 0;
  for (let i = 0; i < rawVec.length; i++) {
    magSq += rawVec[i] * rawVec[i];
  }
  const mag = Math.sqrt(magSq) || 1;
  const descriptor = rawVec.map((v) => Number((v / mag).toFixed(4)));

  return {
    ok: true,
    descriptor,
    brightness: Math.round(mean),
    contrast: Math.round(stdDev),
    previewDataUrl,
    grayPatch: gray,
  };
}

/**
 * Measures natural micro-motion between two live camera frames captured ~450ms apart.
 * Returns average per-pixel luminance delta (0 = completely static/frozen frame).
 */
export function computeFrameMotion(patchA: Float32Array, patchB: Float32Array): number {
  if (!patchA.length || patchA.length !== patchB.length) return 0;
  let totalDiff = 0;
  for (let i = 0; i < patchA.length; i++) {
    totalDiff += Math.abs(patchA[i] - patchB[i]);
  }
  return Number((totalDiff / patchA.length).toFixed(2));
}

/**
 * Compares two 64-dim facial descriptors and returns a 0-100 match confidence percentage.
 */
export function compareDescriptors(enrolled: number[], candidate: number[]): number {
  if (!enrolled.length || enrolled.length !== candidate.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < enrolled.length; i++) {
    dot += enrolled[i] * candidate[i];
    normA += enrolled[i] * enrolled[i];
    normB += candidate[i] * candidate[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (!denom) return 0;
  const cosine = Math.max(-1, Math.min(1, dot / denom));
  // Map cosine similarity [-1, 1] -> percentage with realistic biometric curve
  const pct = Math.round(((cosine + 1) / 2) * 100);
  return Math.max(0, Math.min(100, pct));
}

export function saveLocalFaceThumb(empId: string, dataUrl: string): void {
  if (!empId || !dataUrl) return;
  try {
    window.localStorage.setItem(`${THUMB_STORAGE_PREFIX}${empId}`, dataUrl);
  } catch {
    // Ignore storage quota errors
  }
}

export function getLocalFaceThumb(empId: string): string | null {
  if (!empId) return null;
  try {
    return window.localStorage.getItem(`${THUMB_STORAGE_PREFIX}${empId}`);
  } catch {
    return null;
  }
}
