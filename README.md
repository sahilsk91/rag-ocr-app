# RAG OCR App

A Next.js application that allows you to upload images (documents, whiteboards, photos), extracts text via OCR, stores the text in a vector database (Qdrant), and lets you chat with an AI that answers based on the content of your images, citing sources.

## Features

- Upload multiple images (PNG, JPG, etc.)
- OCR processing using Mistral OCR (free tier) or Google Vision API
- Text chunking and embedding using local transformers model (XENOVA/miniLM-L6-v2) – no API key required for embeddings
- Vector storage and similarity search with Qdrant
- Chat interface powered by Groq (LLama3) for fast, free AI responses
- Citations showing which images contributed to the answer
- Simple, responsive UI built with Tailwind CSS

## Prerequisites

- Node.js (v18 or later)
- pnpm (or npm)
- Docker (for running Qdrant)
- API keys for OCR and LLM services:
  - **Mistral OCR API key** (sign up at [mistral.ai](https://mistral.ai)) – free tier available
  - **Groq API key** (sign up at [groq.com]) – free tier available
  - (Optional) Google Vision API credentials if you prefer Google OCR

## Setup

1. **Clone the repository** (if applicable) and navigate to the project directory.

2. **Install dependencies**:
   ```bash
   pnpm install
   # or
   npm install
   ```

3. **Set up environment variables**:
   Copy the example environment file and fill in your keys:
   ```bash
   cp .env.example .env
   ```
   Then edit `.env` and add:
   - `MISTRAL_API_KEY=your_mistral_key`
   - `GROQ_API_KEY=your_groq_key`
   - (Optional) `GOOGLE_VISION_CREDENTIALS='{"type":"service_account",...}'` or path to JSON file
   - (Optional) `HF_API_KEY` if you want to use Hugging Face Inference API for embeddings (not required for local model)

4. **Start Qdrant** using Docker Compose:
   ```bash
   docker-compose up -d
   ```
   This will start Qdrant on `http://localhost:6333`.

5. **Run the Next.js development server**:
   ```bash
   pnpm dev
   # or
   npm run dev
   ```
   The app will be available at `http://localhost:3000`.

## Usage

1. Open the app in your browser.
2. Upload one or more images using the upload zone (drag & drop or click to select).
3. Wait for the upload and processing to complete (you'll see a success message).
4. Once images are uploaded, you can ask questions in the chat box at the bottom.
5. The AI will answer based on the text extracted from your images and will show which images were used as sources.

## How It Works

- **Upload**: When you upload an image, it is saved to `public/uploads`. The image is sent to the OCR provider (Mistral or Google Vision) to extract text and bounding boxes. The text is split into chunks, each chunk is embedded into a vector using a local transformers model, and the vectors are stored in Qdrant along with metadata (image reference, chunk text, etc.).
- **Chat**: When you ask a question, the question is embedded using the same model, and we search Qdrant for the most similar chunks. The top chunks are concatenated to form a context, which is sent to the LLM (Groq) along with your question. The LLM generates an answer that is grounded in the provided context. The answer and the list of source images are returned to the frontend.

## Customization

- **OCR Provider**: By default, the app uses Mistral OCR if `MISTRAL_API_KEY` is set. If you prefer Google Vision, set `GOOGLE_VISION_CREDENTIALS` instead (and unset Mistral key).
- **Embedding Model**: The app uses `XENOVA/miniLM-L6-v2` via `@xenova/transformers`. To change the model, edit `lib/services/embedding-provider.ts`.
- **LLM Model**: The app uses `llama3-8b-8192` on Groq. To change the model, edit `lib/services/llm-provider.ts`.
- **Chunking Strategy**: Adjust the chunk size and overlap in `app/api/upload/route.ts`.
- **Top-K Results**: Change the number of search results in `app/api/chat/route.ts`.

## Production Considerations

- For production, consider using a more robust way to serve uploaded images (e.g., cloud storage).
- Use a managed Qdrant instance or configure persistence and backups.
- Add authentication and rate limiting as needed.
- Consider using a queue for OCR processing to handle large files.

## License

MIT

