'use client';

import React, { useEffect, useState, useCallback } from 'react';

export interface ProductItem {
  _id: string;
  title: string;
  description: string;
  images: Array<{ url: string; publicId: string }>;
  createdAt: string;
}

export default function ProductGallery() {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeImageIndex, setActiveImageIndex] = useState<Record<string, number>>({});

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/products');
      const data = await res.json();
      if (res.ok && data.success) {
        setProducts(data.products || []);
      }
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleNextImage = (productId: string, totalImages: number) => {
    setActiveImageIndex((prev) => ({
      ...prev,
      [productId]: ((prev[productId] || 0) + 1) % totalImages,
    }));
  };

  const handlePrevImage = (productId: string, totalImages: number) => {
    setActiveImageIndex((prev) => ({
      ...prev,
      [productId]: ((prev[productId] || 0) - 1 + totalImages) % totalImages,
    }));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">Marketplace Listings</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Browse verified fashion products.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchProducts}
          className="clay-button-secondary px-4 py-2 text-xs font-semibold flex items-center space-x-1.5"
        >
          <svg className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Refresh</span>
        </button>
      </div>

      {/* Loading Skeleton */}
      {isLoading && products.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="clay-card p-4 space-y-3 animate-pulse">
              <div className="aspect-square bg-slate-200/80 rounded-xl" />
              <div className="h-5 bg-slate-200/80 rounded w-3/4" />
              <div className="h-4 bg-slate-200/80 rounded w-full" />
              <div className="h-4 bg-slate-200/80 rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        /* Empty State */
        <div className="clay-card text-center py-16 p-8 space-y-3">
          <div className="inline-flex p-4 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>
          <h3 className="text-base font-semibold text-slate-800">No Listings Yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Published listings will appear here after verification.
          </p>
        </div>
      ) : (
        /* Product Cards Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const currentImgIdx = activeImageIndex[product._id] || 0;
            const currentImage = product.images[currentImgIdx] || product.images[0];

            return (
              <div
                key={product._id}
                className="clay-card overflow-hidden hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >
                {/* Image Container */}
                <div className="relative aspect-square w-full bg-slate-100 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentImage?.url}
                    alt={product.title}
                    className="w-full h-full object-cover transition-transform duration-500"
                  />

                  {/* Verified Badge Overlay */}
                  <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-md border border-emerald-200 text-emerald-700 text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full shadow-sm flex items-center space-x-1">
                    <svg className="w-3 h-3 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Verified</span>
                  </div>

                  {/* Image Navigation Controls */}
                  {product.images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handlePrevImage(product._id, product.images.length)}
                        className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/90 text-slate-700 hover:bg-white shadow-md transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNextImage(product._id, product.images.length)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/90 text-slate-700 hover:bg-white shadow-md transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>

                      {/* Indicator Dots */}
                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex space-x-1">
                        {product.images.map((_, idx) => (
                          <div
                            key={idx}
                            className={`w-1.5 h-1.5 rounded-full transition-all ${
                              idx === currentImgIdx ? 'bg-slate-800 w-3' : 'bg-slate-400/60'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Card Info */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-bold text-slate-800 text-base leading-snug line-clamp-1">
                      {product.title}
                    </h3>
                    <p className="text-slate-500 text-xs mt-1.5 line-clamp-2 leading-relaxed">
                      {product.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-medium">
                    <span>{product.images.length} Photos</span>
                    <span>{new Date(product.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
