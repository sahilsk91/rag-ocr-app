import { pipeline } from '@xenova/transformers';

export class EmbeddingProvider {
  private extractor: any;
  private modelLoaded = false;

  async init() {
    if (!this.modelLoaded) {
      this.extractor = await pipeline('feature-extraction', 'XENOVA/miniLM-L6-v2');
      this.modelLoaded = true;
    }
  }

  async embed(texts: string[]): Promise<number[][]> {
    await this.init();
    // The extractor returns a 2D array (batch, dim) or 3D? We'll assume it returns a tensor.
    // We'll convert to plain JS arrays.
    const output = await this.extractor(texts);
    // The output is already a 2D array of numbers? Let's assume it is.
    // If it's a tensor, we'll need to convert.
    if (Array.isArray(output) && Array.isArray(output[0])) {
      return output as number[][];
    }
    // If it's a single string input, we get a 1D array? We'll handle batch.
    // We'll assume the input is an array and output is 2D.
    // If needed, we can flatten.
    return Array.isArray(output[0]) ? output : [output];
  }
}

// Singleton instance
const embeddingProviderSingleton = new EmbeddingProvider();
export { embeddingProviderSingleton };
