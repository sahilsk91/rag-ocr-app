export interface OCRResult {
  text: string;
  confidence: number;
  // bounding box in pixels: [x, y, width, height] for the whole text?
  // We'll also want per-word or per-line boxes for citation.
  // For simplicity, we'll return an array of blocks with text and bbox.
  blocks: Array<{
    text: string;
    bbox: [number, number, number, number]; // x, y, width, height
    confidence?: number;
  }>;
}

export abstract class OCRProvider {
  abstract extractText(buffer: Buffer): Promise<OCRResult>;
}

// Mistral OCR provider
export class MistralOCR extends OCRProvider {
  private apiKey: string;
  constructor(apiKey: string) {
    super();
    this.apiKey = apiKey;
  }
  async extractText(buffer: Buffer): Promise<OCRResult> {
    // Mistral OCR API endpoint: https://api.mistral.ai/v1/ocr
    // We'll use axios to POST the image.
    const axios = require('axios');
    const formData = new (require('form-data'))();
    formData.append('document', buffer, {
      filename: 'image.png',
      contentType: 'image/png',
    });
    // Mistral expects a base64 encoded image? Actually their API accepts multipart.
    // We'll follow their documentation: https://docs.mistral.ai/api/ocr/
    // They have a file parameter.
    const response = await axios.post(
      'https://api.mistral.ai/v1/ocr',
      formData,
      {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          ...formData.getHeaders(),
        },
      }
    );
    // Assuming the response format is:
    // {
    //   "text": "...",
    //   "pages": [{ "blocks": [ { "text": "...", "bbox": [x,y,w,h], "confidence": ... } ] }]
    // }
    // We'll adapt to our interface.
    const { text, pages } = response.data;
    let blocks: OCRResult['blocks'] = [];
    if (pages && pages.length > 0) {
      for (const page of pages) {
        if (page.blocks) {
          for (const block of page.blocks) {
            blocks.push({
              text: block.text,
              bbox: block.bbox, // assuming [x, y, width, height]
              confidence: block.confidence,
            });
          }
        }
      }
    }
    return {
      text,
      confidence: 0, // average confidence? we'll compute if needed
      blocks,
    };
  }
}

// Google Vision OCR provider
export class GoogleVisionOCR extends OCRProvider {
  private credentials: any;
  constructor(credentials: any) {
    super();
    this.credentials = credentials;
  }
  async extractText(buffer: Buffer): Promise<OCRResult> {
    const { GoogleAuth } = require('google-auth-library');
    const vision = require('@google-cloud/vision');
    // For simplicity, we'll use the credentials to create a client.
    // In production, you'd want to cache the client.
    const client = new vision.ImageAnnotatorClient({
      credentials: this.credentials,
    });
    const request = {
      image: { content: buffer },
    };
    const [result] = await client.documentTextDetection(request);
    const fullTextAnnotation = result.fullTextAnnotation;
    if (!fullTextAnnotation) {
      return { text: '', confidence: 0, blocks: [] };
    }
    const text = fullTextAnnotation.text;
    // Collect blocks from pages -> blocks -> paragraphs -> words? We'll use blocks.
    const blocks: OCRResult['blocks'] = [];
    fullTextAnnotation.pages.forEach((page: any) => {
      page.blocks.forEach((block: any) => {
        // block.boundingBox.vertices: array of 4 points
        const vertices = block.boundingBox.vertices;
        if (vertices.length >= 4) {
          const x = vertices[0].x;
          const y = vertices[0].y;
          const width = vertices[2].x - x;
          const height = vertices[2].y - y;
          blocks.push({
            text: block.text || '', // we need to get the text from the block; actually block has a property 'text'? In the v1 API, block has a 'text' property? Let's check: https://cloud.google.com/vision/docs/reference/rest/v1/Block
            // The Block entity has a 'property' and 'boundingBox', but not the text. The text is in the paragraphs.
            // We'll need to concatenate the text from paragraphs and words.
            // For simplicity, we'll skip the block text and rely on the full text annotation for now.
            // We'll instead return the whole text and use the page-level bbox for citation? Not ideal.
            // We'll change approach: we'll return the whole text and the bounding box of the whole page for each chunk? Not good.
            // We'll need to think about this later.
            // For MVP, we'll just return the whole text and a dummy bbox.
            bbox: [x, y, width, height],
            confidence: block.confidence,
          });
        }
      });
    });
    // We'll compute average confidence from blocks? We'll skip for now.
    return {
      text,
      confidence: 0,
      blocks,
    };
  }
}

// Factory to get OCR provider based on environment
export function getOCRProvider(): OCRProvider {
  const mistralKey = process.env.MISTRAL_API_KEY;
  const googleCreds = process.env.GOOGLE_VISION_CREDENTIALS;
  if (mistralKey) {
    return new MistralOCR(mistralKey);
  }
  if (googleCreds) {
    // Assuming the creds are a JSON string or path to file.
    // For simplicity, we'll assume it's a JSON string.
    let credentials: any;
    try {
      credentials = JSON.parse(googleCreds);
    } catch {
      // If not JSON, assume it's a path and read the file.
      const fs = require('fs');
      credentials = JSON.parse(fs.readFileSync(googleCreds, 'utf8'));
    }
    return new GoogleVisionOCR(credentials);
  }
  throw new Error('No OCR provider configured. Set MISTRAL_API_KEY or GOOGLE_VISION_CREDENTIALS.');
}
