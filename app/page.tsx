import { useState, useRef, useEffect } from 'react';

export default function Home() {
  const [uploadedImages, setUploadedImages] = useState<Array<{name: string; url: string; id: string}>>([]);
  const [chatMessages, setChatMessages] = useState<Array<{role: 'user' | 'assistant'; content: string; sources?: Array<{name: string; url: string>}}>>([]);
  const [input, setInput] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isChatPending, setIsChatPending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const formData = new FormData();
    Array.from(files).forEach((file) => {
      formData.append('images', file);
    });

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (data.success) {
        const newImages = data.results.map((result: any) => ({
          id: Math.random().toString(36).substring(2, 9),
          name: result.fileName,
          url: result.uploadedPath,
        }));
        setUploadedImages((prev) => [...prev, ...newImages]);
      } else {
        alert('Upload failed: ' + data.error);
      }
    } catch (err: any) {
      alert('Upload error: ' + err.message);
    } finally {
      setIsUploading(false);
      e.target.value = ''; // reset input
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      // Create a mock event for handleUpload
      const mockEvent = {
        target: {
          files,
        },
      } as unknown as React.ChangeEvent<HTMLInputElement>;
      handleUpload(mockEvent);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isChatPending) return;

    const message = input;
    setInput('');
    setIsChatPending(true);

    // Add user message to chat
    setChatMessages((prev) => [
      ...prev,
      { role: 'user', content: message },
    ]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message }),
      });
      const data = await response.json();
      if (data.answer !== undefined) {
        // Add assistant message with sources
        setChatMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: data.answer,
            sources: data.sources?.map((src: any) => ({
              name: src.imageName,
              url: src.imagePath,
            })),
          },
        ]);
      } else {
        setChatMessages((prev) => [
          ...prev,
          { role: 'assistant', content: 'Error: ' + (data.error || 'Unknown error') },
        ]);
      }
    } catch (err: any) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Error: ' + err.message },
      ]);
    } finally {
      setIsChatPending(false);
    }
  };

  // Scroll to bottom of chat when messages change
  useEffect(() => {
    const chatEndRef = document.getElementById('chat-end');
    if (chatEndRef) {
      chatEndRef.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto py-4 px-6 flex flex-col md:flex-row md:items-center md:justify-between">
          <h1 className="text-2xl font-bold text-gray-800">RAG OCR Assistant</h1>
          <div className="flex space-x-4 mt-4 md:mt-0">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary px-4 py-2 rounded"
            >
              Upload Images
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 py-8 flex-1 flex flex-col">
          {/* Upload Zone */}
          <div className="mb-6 p-6 border-2 border-dashed border-gray-300 rounded-lg bg-gray-50 hover:border-gray-400"
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            <input
              type="file"
              multiple
              accept="image/*"
              ref={fileInputRef}
              style={{ display: 'none' }}
              onChange={handleUpload}
            />
            <p className="text-center">
              Drag & drop images here, or <span className="text-blue-600 cursor-pointer underline" onClick={() => fileInputRef.current?.click()}>
                click to select
              </span>
            </p>
            {isUploading && <p className="mt-2 text-sm text-gray-500">Uploading...</p>}
          </div>

          {/* Image Gallery */}
          {uploadedImages.length > 0 && (
            <div className="mb-6">
              <h2 className="text-lg font-semibold mb-2">Uploaded Images</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {uploadedImages.map((img) => (
                  <div key={img.id} className="border rounded overflow-hidden shadow">
                    <img
                      src={img.url}
                      alt={img.name}
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-2 text-sm">
                      <div className="font-medium">{img.name}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Chat Interface */}
          <div className="flex-1 flex flex-col">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] px-4 py-2 rounded-lg ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 text-gray-800'
                  }`}>
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 text-xs text-gray-500 flex flex-wrap gap-2">
                        {msg.sources.map((src: any, idx: number) => (
                          <div key={idx} className="flex items-space">
                            <img
                              src={src.url}
                              alt={src.name}
                              className="w-8 h-8 object-cover rounded mr-1"
                            />
                            <span>{src.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div
              ))}
              <div id="chat-end" />
            </div>

            {/* Chat Input */}
            <div className="flex p-4 border-t border-gray-200 bg-white">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(new React.SyntheticEvent(e.currentTarget, Event, null));
                  }
                }}
                placeholder="Ask a question about your images..."
                className="flex-1 px-4 py-2 rounded-l-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={isChatPending}
              />
              <button
                onClick={handleSubmit}
                disabled={isChatPending || !input.trim()}
                className="ml-2 px-4 py-2 rounded-r-lg bg-blue-600 text-white hover:bg-blue-700 disabled:bg-blue-400"
              >
                {isChatPending ? 'Sending...' : 'Send'}
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t">
        <div className="max-w-7xl mx-auto py-4 px-6 text-center text-sm text-gray-500">
          RAG OCR App • Powered by Next.js, Qdrant, Groq, and Xenova Transformers
        </div>
      </footer>
    </div>
  );
}
