# Fashion Marketplace Product Listing with AI Verification 🛍️✨

A full-stack product listing application for a fashion marketplace built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **MongoDB**, **Cloudinary**, and **Google Gemini AI Vision**.

This platform features automated AI-driven image compliance checks (fashion item detection and text/watermark moderation) along with real-time PII (Personally Identifiable Information) content filtering.

---

## 🌟 Key Features

### 1. 📝 Product Listing Form
- **Product Name & Description**: Enforces clean inputs free of personal contact information.
- **Form State Management**: Submit button remains disabled until all form fields pass validation and at least 2 uploaded images pass AI verification.
- **Real-Time Feedback**: Rich toast notifications via `sonner` for status updates.

### 2. 🤖 AI-Powered Image Verification
- **Fashion Product Classification**: Uses **Google Gemini 2.5 Flash Vision** to detect whether uploaded images contain fashion items (clothing, footwear, bags, accessories, jewelry). Non-fashion images are rejected with an explicit explanation.
- **OCR Text & Watermark Moderation**: Detects embedded text, logos, text overlays, spam text, or watermarks. Images containing text are rejected.
- **Per-Image Status Cards**: Real-time status badges for each uploaded image:
  - ⏳ *AI Verifying Image...*
  - ✅ *Fashion Verified (Category Badge)*
  - ❌ *Verification Failed (Reason for rejection)*

### 3. 🖼️ File Validation Rules
- **Formats Allowed**: `JPG`, `JPEG`, `PNG`.
- **Max File Size**: 5 MB per image.
- **Image Count**: Minimum 2, Maximum 5 images per listing.

### 4. 🔒 Content & PII Verification
- **Strict PII Shield**: Blocks submission if product title or description contains:
  - Email addresses (`user@domain.com`)
  - Phone numbers (`+1234567890`, `(555) 123-4567`)
  - Social media handles or platform links (`@username`, `instagram.com`, `t.me`, `wa.me`)
  - External links & URLs (`http://`, `https://`, `www.`)
  - Credit card or National ID numbers

### 5. 🛍️ Marketplace Feed & Gallery
- Interactive gallery displaying published products with an image carousel, category badges, creation timestamps, and live feed refresh.

---

## 🛠️ Tech Stack & Dependencies

- **Framework**: [Next.js 16 (App Router)](https://nextjs.org/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **AI Vision Engine**: [@google/genai (Gemini 2.5 Flash)](https://ai.google.dev/)
- **Database**: [MongoDB](https://www.mongodb.com/) via [Mongoose](https://mongoosejs.com/)
- **Image CDN**: [Cloudinary](https://cloudinary.com/)
- **Form Validation**: [React Hook Form](https://react-hook-form.com/) & [Zod](https://zod.dev/)
- **Uploader**: [React Dropzone](https://react-dropzone.js.org/)
- **Toasts**: [Sonner](https://sonner.emilkowal.si/)

---

## 🚀 Getting Started & Setup Instructions

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **MongoDB**: Local MongoDB instance or MongoDB Atlas Connection URI
- **Cloudinary Account**: Cloud Name, API Key, and API Secret
- **Google Gemini API Key**: Obtain a free API key from [Google AI Studio](https://aistudio.google.com/app/apikey)

### 1. Installation
Clone the repository and install dependencies:
```bash
git clone https://github.com/your-username/task_image_automation.git
cd task_image_automation
npm install
```

### 2. Environment Variables Configuration
Create a `.env.local` file in the root directory:
```env
# MongoDB Connection String
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/fashion_marketplace?retryWrites=true&w=majority

# Cloudinary CDN Credentials
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Google Gemini Vision API Key
GEMINI_API_KEY=your_gemini_api_key
```

### 3. Run Development Server
Start the Next.js development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to test the application.

---

## 📡 API Reference

### `POST /api/verify-image`
- **Description**: Accepts an image file (`multipart/form-data`), validates size/format, runs Gemini AI vision verification (Fashion check + Text check), and uploads passed images to Cloudinary.
- **Response**:
  ```json
  {
    "success": true,
    "status": "passed",
    "url": "https://res.cloudinary.com/...",
    "publicId": "fashion_marketplace_listings/...",
    "category": "footwear"
  }
  ```

### `POST /api/products`
- **Description**: Validates product fields via Zod, re-verifies PII constraints, and persists product document into MongoDB.
- **Request Body**:
  ```json
  {
    "title": "Classic Denim Jacket",
    "description": "Premium vintage blue denim jacket in excellent condition.",
    "images": [
      { "url": "https://...", "publicId": "..." },
      { "url": "https://...", "publicId": "..." }
    ]
  }
  ```

### `GET /api/products`
- **Description**: Returns all published product listings sorted by newest first.

---

## 📹 Video Walkthrough Outline (2–3 Minutes)

1. **Introduction (0:00 - 0:30)**: Overview of assignment objectives (Fashion product listing with AI image & PII moderation).
2. **PII Filtering Demonstration (0:30 - 1:15)**: Typing emails, phone numbers, and handles into title/description to showcase real-time blocking.
3. **AI Image Verification Demonstration (1:15 - 2:15)**:
   - Uploading valid fashion items -> AI passes and tags category.
   - Uploading non-fashion item (e.g. food/car) -> AI rejects with explicit message.
   - Uploading image with embedded text -> AI text detection flags and rejects.
4. **Publishing Listing & Marketplace Feed (2:15 - 2:45)**: Successfully submitting listing and browsing the marketplace feed.
5. **Architecture Summary (2:45 - 3:00)**: Next.js App Router, Gemini Vision API, Zod schema validation, and Cloudinary CDN integration.

---

## 📄 License
MIT
