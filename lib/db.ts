import mongoose from 'mongoose';

const getMongoURI = (): string | undefined => {
  const uri = process.env.MONGODB_URI;
  if (!uri) return undefined;
  return uri.replace(/^["']|["']$/g, '').trim();
};

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

let cached: MongooseCache = global.mongooseCache || { conn: null, promise: null };

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

/**
 * Connects to MongoDB database using Mongoose.
 * If MONGODB_URI is invalid, unconfigured, or non-MongoDB (e.g. Postgres URL),
 * it gracefully returns null to trigger dev memory fallback.
 */
export async function connectToDatabase(): Promise<typeof mongoose | null> {
  if (cached.conn) {
    return cached.conn;
  }

  const MONGODB_URI = getMongoURI();

  // Validate scheme (must be mongodb:// or mongodb+srv://)
  if (
    !MONGODB_URI ||
    (!MONGODB_URI.startsWith('mongodb://') && !MONGODB_URI.startsWith('mongodb+srv://'))
  ) {
    console.warn(
      'MONGODB_URI is not a valid mongodb:// or mongodb+srv:// connection string. Using dev in-memory store.'
    );
    return null;
  }

  try {
    if (!cached.promise) {
      const opts = {
        bufferCommands: false,
        serverSelectionTimeoutMS: 3000,
      };

      cached.promise = mongoose.connect(MONGODB_URI, opts);
    }

    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    console.warn('MongoDB connection failed. Using dev in-memory store fallback.', error);
    cached.promise = null;
    return null;
  }
}
