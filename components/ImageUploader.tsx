'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { toast } from 'sonner';
import { IMAGE_VALIDATION_CONSTRAINTS } from '@/lib/validations/product';

export interface VerifiedImageItem {
  id: string;
  file?: File;
  previewUrl: string;
  status: 'uploading' | 'passed' | 'rejected';
  url?: string;
  publicId?: string;
  category?: string;
  rejectionReason?: string;
  tokensUsed?: number;
  isRemovingBg?: boolean;
}

interface ImageUploaderProps {
  onImagesChange: (verifiedImages: Array<{ url: string; publicId: string }>) => void;
  maxImages?: number;
  minImages?: number;
}

/**
 * Calculates estimated cost in INR based on Gemini 2.5 Flash pricing table ($1 USD = ₹100 INR):
 * Input tokens: $0.30 per 1M tokens ($0.00000030/token)
 * Output tokens: $2.50 per 1M tokens ($0.00000250/token)
 * Blended rate: ~$0.00000035 per token * ₹100 = ₹0.000035 per token.
 */
const calculateTokensInINR = (tokens: number): string => {
  const inrCost = tokens * 0.000035;
  if (inrCost < 0.01) {
    return '₹0.01';
  }
  return `₹${inrCost.toFixed(2)}`;
};

export default function ImageUploader({
  onImagesChange,
  maxImages = IMAGE_VALIDATION_CONSTRAINTS.MAX_IMAGES,
  minImages = IMAGE_VALIDATION_CONSTRAINTS.MIN_IMAGES,
}: ImageUploaderProps) {
  const [items, setItems] = useState<VerifiedImageItem[]>([]);
  const prevImagesRef = useRef<string>('');

  const passedCount = items.filter((item) => item.status === 'passed').length;

  // React-safe effect to sync passed images with parent form ONLY when images array changes
  useEffect(() => {
    const passedImages = items
      .filter((item) => item.status === 'passed' && item.url && item.publicId)
      .map((item) => ({ url: item.url!, publicId: item.publicId! }));

    const serialized = JSON.stringify(passedImages);
    if (serialized !== prevImagesRef.current) {
      prevImagesRef.current = serialized;
      onImagesChange(passedImages);
    }
  }, [items, onImagesChange]);

  const uploadAndVerifyFile = async (id: string, file: File) => {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/verify-image', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      const tokensCount = data.usage?.totalTokens;

      if (res.ok && data.success && data.status === 'passed') {
        setItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: 'passed' as const,
                  url: data.url,
                  publicId: data.publicId,
                  category: data.category || 'Fashion Item',
                  tokensUsed: tokensCount,
                }
              : item
          )
        );
        toast.success(`Verified: ${data.category || 'Fashion Item'}${tokensCount ? ` (${tokensCount} tokens)` : ''}`);
      } else {
        const reason = data.reason || 'Image failed verification check.';
        setItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: 'rejected' as const,
                  rejectionReason: reason,
                  tokensUsed: tokensCount,
                }
              : item
          )
        );
        toast.error(`Image Rejected: ${reason}`);
      }
    } catch (error) {
      console.error('Failed to verify image:', error);
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status: 'rejected' as const,
                rejectionReason: 'Network error during verification check.',
              }
            : item
        )
      );
      toast.error('Unable to connect to verification service.');
    }
  };

/**
 * Canvas Post-Processing: Trims residual transparent whitespace/halos,
 * crops to alpha bounding box, and centers product on a clean square transparent canvas.
 */
async function trimAndCenterCanvas(inputBlob: Blob): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(inputBlob);

    img.onload = () => {
      URL.revokeObjectURL(url);
      const { width, height } = img;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(inputBlob);
        return;
      }

      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;

      let minX = width;
      let minY = height;
      let maxX = -1;
      let maxY = -1;

      // Scan alpha channel (> 15 alpha threshold to remove residual noise & halos)
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const alpha = data[(y * width + x) * 4 + 3];
          if (alpha > 15) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      // If no valid bounding box, return original blob
      if (maxX < minX || maxY < minY) {
        resolve(inputBlob);
        return;
      }

      const cropWidth = maxX - minX + 1;
      const cropHeight = maxY - minY + 1;

      // Create a square canvas with 5% padding
      const maxDim = Math.max(cropWidth, cropHeight);
      const padding = Math.max(8, Math.round(maxDim * 0.05));
      const canvasSize = maxDim + padding * 2;

      const trimmedCanvas = document.createElement('canvas');
      trimmedCanvas.width = canvasSize;
      trimmedCanvas.height = canvasSize;

      const trimmedCtx = trimmedCanvas.getContext('2d');
      if (!trimmedCtx) {
        resolve(inputBlob);
        return;
      }

      // Center the cropped item inside the square canvas
      const offsetX = padding + Math.round((maxDim - cropWidth) / 2);
      const offsetY = padding + Math.round((maxDim - cropHeight) / 2);

      trimmedCtx.drawImage(
        canvas,
        minX,
        minY,
        cropWidth,
        cropHeight,
        offsetX,
        offsetY,
        cropWidth,
        cropHeight
      );

      trimmedCanvas.toBlob(
        (trimmedBlob) => {
          if (trimmedBlob) {
            resolve(trimmedBlob);
          } else {
            resolve(inputBlob);
          }
        },
        'image/png',
        1.0
      );
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      console.warn('Canvas trimming failed, returning raw bg-removed blob:', err);
      resolve(inputBlob);
    };

    img.src = url;
  });
}

  /**
   * 100% Free Client-Side Background Removal ($0 External API Cost)
   * Uses local WebAssembly neural network via @imgly/background-removal
   * Followed by canvas alpha trimming & centering post-processor.
   */
  const handleRemoveBackground = async (id: string, currentPreviewUrl: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRemovingBg: true } : item))
    );
    toast.info('Removing background locally ($0 API cost)...');

    try {
      const { removeBackground } = await import('@imgly/background-removal');
      const rawBlob = await removeBackground(currentPreviewUrl, {
        model: 'isnet',
        output: {
          format: 'image/png',
          quality: 1.0,
        },
      });

      // Post-process with canvas alpha trimming & centering
      const trimmedBlob = await trimAndCenterCanvas(rawBlob);

      const newPreviewUrl = URL.createObjectURL(trimmedBlob);
      const newFile = new File([trimmedBlob], `bg_removed_${Date.now()}.png`, { type: 'image/png' });

      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                file: newFile,
                previewUrl: newPreviewUrl,
                status: 'uploading' as const,
                isRemovingBg: false,
              }
            : item
        )
      );

      toast.success('Background removed & centered! Re-verifying clean image...');
      uploadAndVerifyFile(id, newFile);
    } catch (error) {
      console.error('Background removal error:', error);
      toast.error('Failed to remove background locally.');
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isRemovingBg: false } : item))
      );
    }
  };

  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: unknown[]) => {
      if (rejectedFiles && (rejectedFiles as unknown[]).length > 0) {
        toast.error('Only JPG, JPEG, or PNG images under 5MB are accepted.');
      }

      if (items.length + acceptedFiles.length > maxImages) {
        toast.error(`Maximum ${maxImages} images allowed per product listing.`);
        return;
      }

      const newItems: VerifiedImageItem[] = acceptedFiles.map((file) => ({
        id: `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: 'uploading' as const,
      }));

      setItems((prev) => [...prev, ...newItems]);

      newItems.forEach((item) => {
        if (item.file) {
          uploadAndVerifyFile(item.id, item.file);
        }
      });
    },
    [items.length, maxImages]
  );

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((i) => (i.id === id ? false : true));
    });
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
    },
    maxSize: IMAGE_VALIDATION_CONSTRAINTS.MAX_SIZE_BYTES,
    disabled: items.length >= maxImages,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-slate-700">
          Product Images <span className="text-rose-500">*</span>
        </label>
        <span
          className={`text-xs px-3 py-1 rounded-full font-medium transition-colors ${
            passedCount >= minImages
              ? 'clay-badge-success'
              : 'clay-badge-warning'
          }`}
        >
          {passedCount} / {maxImages} Verified (Min {minImages} Required)
        </span>
      </div>

      {/* Claymorphic Light Mode Upload Box */}
      <div
        {...getRootProps()}
        className={`relative border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all duration-200 ${
          isDragActive
            ? 'border-indigo-500 bg-indigo-50/50'
            : items.length >= maxImages
            ? 'border-slate-200 bg-slate-100/50 cursor-not-allowed opacity-60'
            : 'border-slate-200 hover:border-slate-300 bg-white/70 hover:bg-white shadow-[inset_2px_2px_6px_rgba(148,163,184,0.08),4px_6px_14px_rgba(148,163,184,0.06)]'
        }`}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-full border border-indigo-100 shadow-sm">
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.75}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </div>
          <div className="text-sm font-medium text-slate-700">
            {isDragActive ? (
              <span className="text-indigo-600">Drop images here...</span>
            ) : (
              <span>
                Drag & drop product images, or{' '}
                <span className="text-indigo-600 underline underline-offset-2">
                  browse files
                </span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            JPG, JPEG, or PNG up to 5MB each. Must show clothing, shoes, or fashion accessories.
          </p>
        </div>
      </div>

      {/* Uploaded Images Status Cards */}
      {items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2">
          {items.map((item) => (
            <div
              key={item.id}
              className={`relative rounded-2xl border p-3 flex flex-col space-y-2 transition-all ${
                item.status === 'passed'
                  ? 'bg-emerald-50/50 border-emerald-200/80 shadow-[4px_6px_12px_rgba(16,185,129,0.06)]'
                  : item.status === 'rejected'
                  ? 'bg-rose-50/50 border-rose-200/80 shadow-[4px_6px_12px_rgba(239,68,68,0.06)]'
                  : 'bg-indigo-50/30 border-indigo-200/60 animate-pulse'
              }`}
            >
              {/* Image Preview & Actions */}
              <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.previewUrl}
                  alt="Product preview"
                  className="w-full h-full object-cover"
                />

                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 text-slate-500 hover:text-rose-600 hover:bg-white shadow-md transition-colors"
                  title="Remove Image"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>

                {/* Free Background Remover Overlay Action */}
                {!item.isRemovingBg && item.status !== 'uploading' && (
                  <button
                    type="button"
                    onClick={() => handleRemoveBackground(item.id, item.previewUrl)}
                    className="absolute bottom-2 left-2 right-2 py-1 px-2 rounded-lg bg-white/95 text-indigo-700 text-[11px] font-semibold hover:bg-white hover:text-indigo-900 shadow-sm border border-slate-200/80 transition-all flex items-center justify-center space-x-1"
                  >
                    <span>✨ Cut Out Background ($0 API)</span>
                  </button>
                )}

                {item.isRemovingBg && (
                  <div className="absolute inset-0 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center p-2 text-indigo-700 font-semibold text-xs text-center space-y-1">
                    <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Removing BG locally...</span>
                  </div>
                )}
              </div>

              {/* Status Message & Token/INR Usage */}
              <div className="space-y-1 text-xs">
                {item.status === 'uploading' && !item.isRemovingBg && (
                  <div className="flex items-center space-x-2 text-indigo-600 font-medium">
                    <svg className="w-4 h-4 animate-spin text-indigo-600" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Verifying image...</span>
                  </div>
                )}

                {item.status === 'passed' && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5 text-emerald-700 font-semibold">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <span>Fashion Verified</span>
                      </div>
                      {item.tokensUsed !== undefined && (
                        <span className="text-[10px] text-slate-600 font-mono bg-slate-200/80 px-1.5 py-0.5 rounded font-medium" title={`${item.tokensUsed} tokens`}>
                          ⚡ {calculateTokensInINR(item.tokensUsed)} ({item.tokensUsed}t)
                        </span>
                      )}
                    </div>
                    {item.category && (
                      <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-medium capitalize">
                        {item.category}
                      </span>
                    )}
                  </div>
                )}

                {item.status === 'rejected' && (
                  <div className="space-y-1 text-rose-700">
                    <div className="flex items-center justify-between font-semibold">
                      <div className="flex items-center space-x-1.5">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Verification Failed</span>
                      </div>
                      {item.tokensUsed !== undefined && (
                        <span className="text-[10px] text-rose-800 font-mono bg-rose-100 px-1.5 py-0.5 rounded font-medium">
                          ⚡ {calculateTokensInINR(item.tokensUsed)} ({item.tokensUsed}t)
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] leading-snug text-rose-600">
                      {item.rejectionReason}
                    </p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
