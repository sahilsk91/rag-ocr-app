import { QdrantClient } from 'qdrant-client';
import { PointStruct } from 'qdrant-client';

export class QdrantWrapper {
  private client: QdrantClient;
  private collectionName: string;
  private vectorSize: number;

  constructor(
    host: string = 'localhost',
    port: number = 6333,
    apiKey?: string,
    collectionName: string = 'rag_ocr_collection',
    vectorSize: number = 384 // miniLM-L6-v2 produces 384-dim vectors
  ) {
    this.client = new QdrantClient({ host, port, apiKey });
    this.collectionName = collectionName;
    this.vectorSize = vectorSize;
  }

  async init() {
    try {
      const collections = await this.client.getCollections();
      const exists = collections.collections.some(
        (c) => c.name === this.collectionName
      );
      if (!exists) {
        await this.client.createCollection(this.collectionName, {
          vectors: { size: this.vectorSize, distance: 'Cosine' },
        });
      }
    } catch (error) {
      console.error('Error initializing Qdrant collection:', error);
      throw error;
    }
  }

  async upsertPoints(points: PointStruct[]) {
    await this.client.upsert(this.collectionName, {
      points,
    });
  }

  async search(vector: number[], limit: number = 5) {
    return await this.client.search(this.collectionName, {
      vector,
      limit,
      withPayload: true,
    });
  }
}

// Singleton instance for the app
const qdrantWrapperSingleton = new QdrantWrapper(
  process.env.QDRANT_HOST || 'localhost',
  parseInt(process.env.QDRANT_PORT || '6333', 10),
  process.env.QDRANT_API_KEY || undefined,
  process.env.QDRANT_COLLECTION_NAME || 'rag_ocr_collection',
  parseInt(process.env.QDRANT_VECTOR_SIZE || '384', 10)
);
export { qdrantWrapperSingleton };
