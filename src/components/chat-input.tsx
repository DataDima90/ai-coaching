'use client';

import { useState, useRef, useEffect, KeyboardEvent, DragEvent, ClipboardEvent, ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { SendHorizontal, Paperclip, X, FileText, Square, Target } from 'lucide-react';
import type { ChatContextItem } from '@/types/chat';

const LARGE_PASTE_THRESHOLD = 500;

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
  contextItems?: ChatContextItem[];
  onRemoveContext?: (id: string) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatInput({ onSend, isLoading = false, placeholder = 'Nachricht eingeben...', onStop, contextItems, onRemoveContext }: ChatInputProps) {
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

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = e.clipboardData?.files;
    if (files && files.length > 0) {
      e.preventDefault();
      readFile(files[0]);
      return;
    }

    const pastedText = e.clipboardData?.getData('text/plain') || '';
    if (pastedText.length > LARGE_PASTE_THRESHOLD) {
      e.preventDefault();
      const lineCount = pastedText.split('\n').length;
      setAttachment({
        name: `Transkript (${lineCount} Zeilen)`,
        size: new Blob([pastedText]).size,
        content: pastedText,
      });
    }
  };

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

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const hasContext = contextItems && contextItems.length > 0;
  const effectivePlaceholder = isLoading
    ? 'Agent denkt nach...'
    : hasContext
      ? `Was möchtest du zu ${contextItems.length === 1 ? 'dieser Erkenntnis' : 'diesen Erkenntnissen'}?`
      : placeholder;

  return (
    <div
      className={`relative flex flex-col gap-2 rounded-2xl border shadow-sm transition-all has-[:focus]:border-primary/40 has-[:focus]:shadow-md has-[:focus]:shadow-primary/5 ${
        isDragOver
          ? 'border-primary bg-primary/5 shadow-primary/10'
          : 'border-border bg-card'
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Context chips (selected findings from panel) */}
      {hasContext && (
        <div className="flex flex-wrap gap-1.5 mx-3 mt-3">
          {contextItems.map((item) => (
            <div
              key={item.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 border border-primary/20 rounded-lg text-xs"
            >
              <Target size={10} className="text-primary shrink-0" />
              <span className="font-medium text-primary truncate max-w-[150px]">{item.title}</span>
              {item.dimension && (
                <span className="text-muted-foreground/60 text-[10px]">{item.dimension}</span>
              )}
              <button
                onClick={() => onRemoveContext?.(item.id)}
                className="text-muted-foreground/40 hover:text-foreground transition-colors"
              >
                <X size={10} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Attachment preview */}
      {attachment && (
        <div className="flex items-center gap-3 mx-3 mt-3 px-3 py-2.5 bg-muted/50 border border-border/50 rounded-xl">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <FileText size={14} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{attachment.name}</p>
            <p className="text-xs text-muted-foreground">
              {formatFileSize(attachment.size)} &middot; {attachment.content.split('\n').length} Zeilen
            </p>
          </div>
          <button
            onClick={() => setAttachment(null)}
            className="text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-muted/50 transition-colors"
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
          className="ml-3 mb-3 text-muted-foreground hover:text-primary disabled:opacity-50 disabled:cursor-not-allowed p-1.5 rounded-lg hover:bg-muted/50 transition-colors"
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
          className="flex-1 resize-none bg-transparent py-3 pr-12 focus:outline-none focus:ring-0 placeholder:text-muted-foreground/50 disabled:opacity-50 disabled:cursor-not-allowed text-sm leading-relaxed"
          style={{ minHeight: '48px' }}
        />

        {isLoading && onStop ? (
          <Button
            onClick={onStop}
            size="icon"
            variant="destructive"
            className="absolute right-2 bottom-2 rounded-xl h-8 w-8 shadow-sm"
            title="Abbrechen"
          >
            <Square size={14} />
          </Button>
        ) : (
          <Button
            onClick={handleSend}
            disabled={!input.trim() && !attachment}
            size="icon"
            className="absolute right-2 bottom-2 rounded-xl h-8 w-8 shadow-sm shadow-primary/20"
          >
            <SendHorizontal size={16} />
          </Button>
        )}
      </div>

      {/* Drag overlay hint */}
      {isDragOver && (
        <div className="absolute inset-0 flex items-center justify-center bg-primary/10 rounded-2xl border-2 border-dashed border-primary pointer-events-none z-10">
          <p className="text-primary font-medium text-sm">Datei hier ablegen</p>
        </div>
      )}
    </div>
  );
}
