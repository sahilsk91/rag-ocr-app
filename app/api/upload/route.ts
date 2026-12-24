import { NextResponse } from 'next/server';
import { getOCRProvider } from '@/lib/services/ocr-provider';
import { embeddingProviderSingleton } from '@/lib/services/embedding-provider';
import { qdrantWrapperSingleton } from '@/lib/services/qdrant-client';
import { nanoid } from 'nanoid';
import { PointStruct } from 'qdrant-client';

export const config = {
  api: {
    bodyParser: false, // we'll handle multipart/form-data manually
  },
};

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const files = formData.getAll('images') as File[];
    if (!files || files.length === 0) {
      return NextResponse.json({ error: 'No images provided' }, { status: 400 });
    }

    // Initialize services
    const ocrProvider = getOCRProvider();
    await qdrantWrapperSingleton.init();

    const uploadResults = [];

    for (const file of files) {
      // Validate file type (optional)
      if (!file.type.startsWith('image/')) {
        continue; // skip non-image files
      }

      // Convert file to buffer
      const buffer = Buffer.from(await file.arrayBuffer());

      // Run OCR
      const ocrResult = await ocrProvider.extractText(buffer);

      // Save the uploaded file to public/uploads for later retrieval
      const fileName = `${nanoid()}-${file.name.replace(/\s+/g, '-')}`;
      const uploadPath = `/uploads/${fileName}`;
      const fs = require('fs');
      fs.writeFileSync(`./public${uploadPath}`, buffer);

      // Split text into chunks for embedding
      // Simple chunking by paragraphs (double newline) with overlap
      const chunks = chunkText(ocrResult.text, 500, 50); // max 500 chars, 50 char overlap

      // Generate embeddings for chunks
      const embeddings = await embeddingProviderSingleton.embed(chunks);

      // Prepare points for Qdrant
      const points: PointStruct[] = embeddings.map((embedding, idx) => {
        // For each chunk, we need to associate it with the image and possibly a bounding box.
        // For simplicity, we'll assign the first block's bbox or the whole image bbox? We'll store the chunk text and the image reference.
        // We'll also store the chunk index and the OCR result's blocks for the entire image (maybe we can store the blocks per chunk?).
        // For MVP, we'll store the chunk text and the image name and path, and we'll return the image as citation.
        // We'll also store the chunk's text in the payload for display.
        return {
          id: nanoid(),
          vector: Array.isArray(embedding) ? embedding : [embedding],
          payload: {
            imageName: file.name,
            imagePath: uploadPath,
            chunkText: chunks[idx],
            chunkIndex: idx,
            // We can also store the OCR blocks for the whole image, but that would be duplicated.
            // We'll store the image-level blocks as a separate payload? We'll store them in the image metadata.
            // We'll create a separate metadata store? For now, we'll store the blocks in the first chunk's payload only.
            // We'll store the blocks in the payload of the first chunk and set a flag.
            ...(idx === 0 ? { ocrBlocks: ocrResult.blocks } : {}),
          },
        };
      });

      // Upsert points to Qdrant
      await qdrantWrapperSingleton.upsertPoints(points);

      uploadResults.push({
        fileName: file.name,
        uploadedPath: uploadPath,
        chunkCount: chunks.length,
      });
    }

    return NextResponse.json({ success: true, results: uploadResults });
  } catch (error: any) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

// Helper function to split text into chunks with overlap
function chunkText(text: string, maxLength: number, overlap: number): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + maxLength, text.length);
    let chunk = text.substring(start, end);
    // Try to break at a sentence boundary
    if (end < text.length) {
      const lastPeriod = chunk.lastIndexOf('.');
      const lastComma = chunk.lastIndexOf(',');
      const breakPoint = Math.max(lastPeriod, lastComma);
      if (breakPoint > start + maxLength / 2) {
        chunk = chunk.substring(0, breakPoint + 1);
      }
    }
    chunks.push(chunk.trim());
    start = end - overlap;
    if (start < 0) start = 0;
  }
  return chunks;
}
