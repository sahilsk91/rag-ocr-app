import { Groq } from 'groq-sdk';

export interface LLMResponse {
  answer: string;
  // We'll also return the raw completion if needed.
}

export class GroqLLM {
  private groq: Groq;
  constructor(apiKey: string) {
    this.groq = new Groq({ apiKey });
  }
  async generateAnswer({
    question,
    context,
  }: {
    question: string;
    context: string; // the retrieved chunks concatenated
  }): Promise<LLMResponse> {
    const completion = await this.groq.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: `You are a helpful assistant that answers questions based on the provided context. 
            If the answer cannot be found in the context, say "I don't have enough information to answer that question."
            Always cite the sources by referencing the document names and page numbers or regions when possible.
            Format your answer in markdown.`,
        },
        {
          role: 'user',
          content: `Context:\n${context}\n\nQuestion: ${question}`,
        },
      ],
      model: 'llama3-8b-8192', // or another Groq model
      temperature: 0.2,
      max_tokens: 1024,
    });

    const answer = completion.choices[0]?.message?.content || '';
    return { answer };
  }
}

// Factory
export function getLLMProvider() {
  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) {
    throw new Error('GROQ_API_KEY is not set');
  }
  return new GroqLLM(groqKey);
}
