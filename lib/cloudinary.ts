import { v2 as cloudinary } from 'cloudinary';

function getCleanEnv(key: string): string | undefined {
  const val = process.env[key];
  if (!val) return undefined;
  return val.replace(/^["']|["']$/g, '').trim();
}

function initCloudinary() {
  cloudinary.config({
    cloud_name: getCleanEnv('CLOUDINARY_CLOUD_NAME'),
    api_key: getCleanEnv('CLOUDINARY_API_KEY'),
    api_secret: getCleanEnv('CLOUDINARY_API_SECRET'),
    secure: true,
  });
}

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
}

export async function uploadImageToCloudinary(
  fileBuffer: Buffer,
  mimeType: string
): Promise<CloudinaryUploadResult> {
  initCloudinary();
  const base64Data = fileBuffer.toString('base64');
  const dataURI = `data:${mimeType};base64,${base64Data}`;

  const result = await cloudinary.uploader.upload(dataURI, {
    folder: 'fashion_marketplace_listings',
    resource_type: 'image',
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}

/**
 * Deletes an image from Cloudinary by public ID.
 */
export async function deleteImageFromCloudinary(publicId: string): Promise<boolean> {
  try {
    initCloudinary();
    const result = await cloudinary.uploader.destroy(publicId);
    return result.result === 'ok';
  } catch (error) {
    console.error('Error deleting image from Cloudinary:', error);
    return false;
  }
}

export default cloudinary;
