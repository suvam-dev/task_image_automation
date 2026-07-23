'use client';

import React, { useState } from 'react';
import ProductForm from '@/components/ProductForm';
import ProductGallery from '@/components/ProductGallery';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'create' | 'browse'>('create');
  const [refreshKey, setRefreshKey] = useState(0);

  const handleProductCreated = () => {
    setRefreshKey((prev) => prev + 1);
    setActiveTab('browse');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa] text-slate-800 selection:bg-indigo-500 selection:text-white">
      {/* Light Mode Claymorphic Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-200 text-white font-bold text-lg">
              F
            </div>
            <div>
              <h1 className="font-bold text-slate-800 tracking-tight text-base sm:text-lg">
                Fashion Market
              </h1>
              <p className="text-[11px] text-slate-400 font-medium hidden sm:block">Product Listing & Image Verification</p>
            </div>
          </div>

          {/* Navigation Pill Switcher */}
          <nav className="flex space-x-1.5 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/60 shadow-inner">
            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'create'
                  ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/80'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Add Listing
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('browse')}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'browse'
                  ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/80'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Browse Products
            </button>
          </nav>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* Simple Info Banner */}
        <div className="mb-6 p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center space-x-3 text-xs text-slate-600">
          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <span className="font-semibold text-slate-800">Verification Active:</span> Uploaded images must contain clothing, shoes, or fashion accessories without text overlays. Contact information is automatically filtered.
          </div>
        </div>

        {/* View Switcher */}
        {activeTab === 'create' ? (
          <div className="animate-in fade-in duration-200">
            <ProductForm onSuccess={handleProductCreated} />
          </div>
        ) : (
          <div className="animate-in fade-in duration-200">
            <ProductGallery key={refreshKey} />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 py-6 text-center text-xs text-slate-400">
        Fashion Marketplace Technical Assignment
      </footer>
    </div>
  );
}
