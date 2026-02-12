'use client';

import { useState, useRef, useEffect, KeyboardEvent, DragEvent, ClipboardEvent, ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { SendHorizontal, Paperclip, X, FileText, Square } from 'lucide-react';

const LARGE_PASTE_THRESHOLD = 500; // chars — treat as transcript attachment

export interface FileAttachment {
  name: string;
  size: number;
  content: string;
}

interface ChatInputProps {
  onSend: (message: string, attachment?: FileAttachment) => void;
  isLoading?: boolean;
  placeholder?: string;
  onStop?: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatInput({ onSend, isLoading = false, placeholder = 'Nachricht eingeben...', onStop }: ChatInputProps) {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<FileAttachment | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = 'auto';
    const newHeight = Math.min(textarea.scrollHeight, 120);
    textarea.style.height = `${newHeight}px`;
  }, [input]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    const trimmed = input.trim();
    if ((!trimmed && !attachment) || isLoading) return;

    onSend(trimmed, attachment || undefined);
    setInput('');
    setAttachment(null);
  };

  // Read a text file and set as attachment
  const readFile = (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      alert('Datei zu gross (max. 5 MB)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (content) {
        setAttachment({ name: file.name, size: file.size, content });
      }
    };
    reader.readAsText(file);
  };

  // Detect large paste → convert to attachment
  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    // Check for pasted files first
    const files = e.clipboardData?.files;
    if (files && files.length > 0) {
      e.preventDefault();
      readFile(files[0]);
      return;
    }

    // Check for large text paste
    const pastedText = e.clipboardData?.getData('text/plain') || '';
    if (pastedText.length > LARGE_PASTE_THRESHOLD) {
      e.preventDefault();
      // Count lines to generate a meaningful name
      const lineCount = pastedText.split('\n').length;
      setAttachment({
        name: `Transkript (${lineCount} Zeilen)`,
        size: new Blob([pastedText]).size,
        content: pastedText,
      });
    }
  };

  // Drag & drop handlers
  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      readFile(files[0]);
    }
  };

  // File input change handler
  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readFile(file);
    // Reset so the same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const effectivePlaceholder = isLoading ? 'Agent denkt nach...' : placeholder;

  return (
    <div
      className={`relative flex flex-col gap-2 rounded-xl border transition-colors ${
        isDragOver
          ? 'border-primary bg-primary/5'
          : 'border-border bg-muted/50'
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Attachment preview */}
      {attachment && (
        <div className="flex items-center gap-2 mx-3 mt-3 px-3 py-2 bg-background/80 border border-border rounded-lg">
          <FileText size={16} className="text-primary shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{attachment.name}</p>
            <p className="text-xs text-muted-foreground">
              {formatFileSize(attachment.size)} &middot; {attachment.content.split('\n').length} Zeilen
            </p>
          </div>
          <button
            onClick={() => setAttachment(null)}
            className="text-muted-foreground hover:text-foreground p-1 rounded"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Input row */}
      <div className="relative flex items-end gap-2">
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.csv,.json,.xml,.log"
          className="hidden"
          onChange={handleFileSelect}
        />

        {/* Paperclip button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading}
          className="ml-3 mb-3 text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed p-1"
          title="Datei anhaengen"
        >
          <Paperclip size={18} />
        </button>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={effectivePlaceholder}
          disabled={isLoading}
          rows={1}
          className="flex-1 resize-none bg-transparent py-3 pr-12 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ minHeight: '48px' }}
        />

        {isLoading && onStop ? (
          <Button
            onClick={onStop}
            size="icon"
            variant="destructive"
            className="absolute right-2 bottom-2"
            title="Abbrechen"
          >
            <Square size={16} />
          </Button>
        ) : (
          <Button
            onClick={handleSend}
            disabled={!input.trim() && !attachment}
            size="icon"
            className="absolute right-2 bottom-2"
          >
            <SendHorizontal size={18} />
          </Button>
        )}
      </div>

      {/* Drag overlay hint */}
      {isDragOver && (
        <div className="absolute inset-0 flex items-center justify-center bg-primary/10 rounded-xl border-2 border-dashed border-primary pointer-events-none z-10">
          <p className="text-primary font-medium">Datei hier ablegen</p>
        </div>
      )}
    </div>
  );
}
