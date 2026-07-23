'use client';

import React, { useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  ProductListingSchema,
  ProductListingFormValues,
  detectPII,
} from '@/lib/validations/product';
import ImageUploader from './ImageUploader';

interface ProductFormProps {
  onSuccess?: () => void;
}

export default function ProductForm({ onSuccess }: ProductFormProps) {
  const [verifiedImages, setVerifiedImages] = useState<Array<{ url: string; publicId: string }>>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ProductListingFormValues>({
    resolver: zodResolver(ProductListingSchema),
    defaultValues: {
      title: '',
      description: '',
      images: [],
    },
  });

  const titleValue = watch('title') || '';
  const descriptionValue = watch('description') || '';

  const titlePII = detectPII(titleValue);
  const descriptionPII = detectPII(descriptionValue);
  const hasPII = titlePII.length > 0 || descriptionPII.length > 0;

  const handleImagesChange = useCallback(
    (images: Array<{ url: string; publicId: string }>) => {
      setVerifiedImages(images);
      setValue('images', images, { shouldValidate: true });
    },
    [setValue]
  );

  const isFormValid =
    titleValue.trim().length >= 3 &&
    descriptionValue.trim().length >= 10 &&
    !hasPII &&
    verifiedImages.length >= 2 &&
    verifiedImages.length <= 5;

  const onSubmit = async (data: ProductListingFormValues) => {
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (res.ok && result.success) {
        toast.success('Product listing created successfully!');
        reset();
        setVerifiedImages([]);
        if (onSuccess) {
          onSuccess();
        }
      } else {
        toast.error(result.message || 'Failed to create product listing.');
      }
    } catch (error) {
      console.error('Error submitting form:', error);
      toast.error('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="clay-card max-w-2xl mx-auto p-6 sm:p-8 space-y-6"
    >
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-xl font-bold text-slate-800 tracking-tight">Product Information</h2>
        <p className="text-xs text-slate-500 mt-1">
          Provide your product details. Uploaded photos are checked for fashion items and text moderation.
        </p>
      </div>

      {/* PII Alert Warning Banner */}
      {hasPII && (
        <div className="clay-badge-warning p-4 rounded-2xl text-xs space-y-1">
          <div className="flex items-center space-x-2 font-semibold text-amber-800">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <span>Personal Information Detected</span>
          </div>
          <p className="text-amber-900/80">
            Contact info (email, phone, handles, links) is not allowed in product descriptions.
          </p>
          {titlePII.length > 0 && (
            <div>Title contains: <strong>{titlePII.join(', ')}</strong></div>
          )}
          {descriptionPII.length > 0 && (
            <div>Description contains: <strong>{descriptionPII.join(', ')}</strong></div>
          )}
        </div>
      )}

      {/* Product Title Input */}
      <div className="space-y-1.5">
        <label htmlFor="title" className="block text-sm font-semibold text-slate-700">
          Product Title <span className="text-rose-500">*</span>
        </label>
        <input
          id="title"
          type="text"
          placeholder="e.g. Leather Jacket, Denim Jeans, Running Shoes"
          {...register('title')}
          className={`clay-input w-full px-4 py-3 text-slate-800 placeholder-slate-400 text-sm ${
            errors.title || titlePII.length > 0
              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
              : ''
          }`}
        />
        {errors.title && (
          <p className="text-xs text-rose-600 mt-1 font-medium">{errors.title.message}</p>
        )}
      </div>

      {/* Product Description Input */}
      <div className="space-y-1.5">
        <label htmlFor="description" className="block text-sm font-semibold text-slate-700">
          Description <span className="text-rose-500">*</span>
        </label>
        <textarea
          id="description"
          rows={4}
          placeholder="Describe the fashion item (fabric, size, fit, condition)..."
          {...register('description')}
          className={`clay-input w-full px-4 py-3 text-slate-800 placeholder-slate-400 text-sm resize-y ${
            errors.description || descriptionPII.length > 0
              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
              : ''
          }`}
        />
        {errors.description && (
          <p className="text-xs text-rose-600 mt-1 font-medium">{errors.description.message}</p>
        )}
      </div>

      {/* Image Uploader Component */}
      <ImageUploader onImagesChange={handleImagesChange} />
      {errors.images && (
        <p className="text-xs text-rose-600 font-medium">{errors.images.message}</p>
      )}

      {/* Submission Button */}
      <div className="pt-2">
        <button
          type="submit"
          disabled={!isFormValid || isSubmitting}
          className={`clay-button-primary w-full py-3.5 px-6 font-semibold text-sm flex items-center justify-center space-x-2 ${
            !isFormValid || isSubmitting ? 'opacity-50 cursor-not-allowed shadow-none' : 'cursor-pointer'
          }`}
        >
          {isSubmitting ? (
            <>
              <svg className="w-5 h-5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span>Submitting Listing...</span>
            </>
          ) : (
            <span>Publish Product Listing</span>
          )}
        </button>

        {!isFormValid && (
          <p className="text-center text-[11px] text-slate-400 mt-2 font-medium">
            {!verifiedImages || verifiedImages.length < 2
              ? 'Requires at least 2 verified fashion images.'
              : hasPII
              ? 'Please remove contact details before submitting.'
              : 'Complete all required fields.'}
          </p>
        )}
      </div>
    </form>
  );
}
