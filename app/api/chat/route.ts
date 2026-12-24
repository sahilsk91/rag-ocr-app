import { NextResponse } from 'next/server';
import { getLLMProvider } from '@/lib/services/llm-provider';
import { embeddingProviderSingleton } from '@/lib/services/embedding-provider';
import { qdrantWrapperSingleton } from '@/lib/services/qdrant-client';

export async function POST(request: Request) {
  try {
    const { message } = await request.json();
    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // Initialize services (ensure Qdrant collection exists)
    await qdrantWrapperSingleton.init();
    const llmProvider = getLLMProvider();

    // Embed the query
    const queryEmbedding = await embeddingProviderSingleton.embed([message]);
    const queryVector = queryEmbedding[0];

    // Search Qdrant for similar chunks
    const searchResults = await qdrantWrapperSingleton.search(queryVector, 5); // top 5

    // Extract context from search results
    const contextChunks = searchResults.map((result) => {
      const payload = result.payload as any;
      return payload.chunkText;
    });
    const context = contextChunks.join('\n\n');

    // Generate answer using LLM
    const llmResponse = await llmProvider.generateAnswer({
      question: message,
      context,
    });

    // Prepare sources: unique images used in the context
    const sources = Array.from(
      new Set(
        searchResults.map((result) => {
          const payload = result.payload as any;
          return {
            imageName: payload.imageName,
            imagePath: payload.imagePath,
          };
        })
      )
    );

    return NextResponse.json({
      answer: llmResponse.answer,
      sources,
    });
  } catch (error: any) {
    console.error('Chat error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
