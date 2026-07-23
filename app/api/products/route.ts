import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import Product from '@/models/Product';
import { ProductListingSchema, detectPII } from '@/lib/validations/product';

/**
 * POST /api/products
 * Creates a new fashion product listing after validating PII constraints & image count.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // 1. Zod Schema Validation
    const validationResult = ProductListingSchema.safeParse(body);
    if (!validationResult.success) {
      const issues = validationResult.error.issues.map((issue) => issue.message);
      return NextResponse.json(
        { success: false, errors: issues, message: issues[0] || 'Invalid product listing data.' },
        { status: 400 }
      );
    }

    const { title, description, images } = validationResult.data;

    // 2. Server-side PII Double-check
    const titlePII = detectPII(title);
    const descPII = detectPII(description);

    if (titlePII.length > 0 || descPII.length > 0) {
      const detected = [...new Set([...titlePII, ...descPII])].join(', ');
      return NextResponse.json(
        {
          success: false,
          message: `Product listing contains personal information (${detected}). Submission rejected.`,
        },
        { status: 422 }
      );
    }

    // 3. Image Count Verification (Must be 2 to 5 images)
    if (images.length < 2 || images.length > 5) {
      return NextResponse.json(
        {
          success: false,
          message: 'Product listing must contain between 2 and 5 verified images.',
        },
        { status: 400 }
      );
    }

    // 4. Save to MongoDB
    await connectToDatabase();

    const product = await Product.create({
      title: title.trim(),
      description: description.trim(),
      images,
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Product listing successfully created!',
        product,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error('Error creating product:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error while creating product listing.',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/products
 * Retrieves all fashion product listings sorted by newest first.
 */
export async function GET() {
  try {
    await connectToDatabase();
    const products = await Product.find({}).sort({ createdAt: -1 }).lean();

    return NextResponse.json(
      {
        success: true,
        count: products.length,
        products,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error fetching products:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error while fetching product listings.',
      },
      { status: 500 }
    );
  }
}
