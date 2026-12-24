export async function compressLogoFileToDataUrl(file: File, maxDim = 260): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid PNG, JPG, JPEG, or WebP image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Preserve transparency as PNG when smaller, else compact JPEG
        const pngData = canvas.toDataURL('image/png');
        if (pngData.length <= 280000) {
          resolve(pngData);
        } else {
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export interface PreparedCampusImage {
  dataUrl: string;
  meta: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    width: number;
    height: number;
  };
}

const ALLOWED_CAMPUS_MIME = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const ALLOWED_CAMPUS_EXT_RE = /\.(png|jpe?g|webp)$/i;

/**
 * Validates PNG/JPG/JPEG/WEBP campus photos, preserves natural aspect ratio and high quality,
 * and caps oversized dimensions smoothly for fast cloud delivery & MongoDB persistence.
 */
export async function prepareCampusImageFile(
  file: File,
  maxDim = 1600
): Promise<PreparedCampusImage> {
  return new Promise((resolve, reject) => {
    const typeLower = String(file.type || '').toLowerCase();
    if (!ALLOWED_CAMPUS_MIME.has(typeLower) && !ALLOWED_CAMPUS_EXT_RE.test(file.name || '')) {
      reject(new Error('Unsupported file format. Please upload a PNG, JPG, JPEG, or WEBP image.'));
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Image exceeds 8 MB limit. Please select a smaller campus photograph.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read campus image file.'));
    reader.onload = () => {
      const originalDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
      img.onload = () => {
        const naturalWidth = img.naturalWidth || img.width;
        const naturalHeight = img.naturalHeight || img.height;

        // If within dimension & size budget, preserve untouched original quality & format
        if (Math.max(naturalWidth, naturalHeight) <= maxDim && originalDataUrl.length <= 1_800_000) {
          resolve({
            dataUrl: originalDataUrl,
            meta: {
              fileName: file.name || 'campus-photo',
              mimeType: file.type || 'image/jpeg',
              sizeBytes: originalDataUrl.length,
              width: naturalWidth,
              height: naturalHeight,
            },
          });
          return;
        }

        const scale = Math.min(1, maxDim / Math.max(naturalWidth, naturalHeight));
        const width = Math.max(1, Math.round(naturalWidth * scale));
        const height = Math.max(1, Math.round(naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            dataUrl: originalDataUrl,
            meta: {
              fileName: file.name || 'campus-photo',
              mimeType: file.type || 'image/jpeg',
              sizeBytes: originalDataUrl.length,
              width: naturalWidth,
              height: naturalHeight,
            },
          });
          return;
        }

        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const targetMime =
          typeLower === 'image/png'
            ? 'image/png'
            : typeLower === 'image/webp'
              ? 'image/webp'
              : 'image/jpeg';

        let output =
          targetMime === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL(targetMime, 0.9);

        if (output.length > 2_600_000) {
          output = canvas.toDataURL('image/jpeg', 0.85);
        }

        resolve({
          dataUrl: output,
          meta: {
            fileName: file.name || 'campus-photo',
            mimeType: targetMime,
            sizeBytes: output.length,
            width,
            height,
          },
        });
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
