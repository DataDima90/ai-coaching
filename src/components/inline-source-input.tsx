'use client';

import { useState, useRef, useEffect, KeyboardEvent, DragEvent, ClipboardEvent, ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { SendHorizontal, Paperclip, X, FileText } from 'lucide-react';
import { useAppShell } from '@/components/app-shell';

const LARGE_PASTE_THRESHOLD = 500;

interface FileAttachment {
  name: string;
  size: number;
  content: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface InlineSourceInputProps {
  sourceTypeLabel: string;
  sourceType: string;
  clientName: string;
  placeholder?: string;
  onClose: () => void;
}

export function InlineSourceInput({
  sourceTypeLabel,
  sourceType,
  clientName,
  placeholder,
  onClose,
}: InlineSourceInputProps) {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<FileAttachment | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [sent, setSent] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { injectChatMessage } = useAppShell();

  // Auto-focus textarea on mount
  useEffect(() => {
    setTimeout(() => textareaRef.current?.focus(), 100);
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    const newHeight = Math.min(textarea.scrollHeight, 200);
    textarea.style.height = `${newHeight}px`;
  }, [input]);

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
        name: `${sourceTypeLabel} (${lineCount} Zeilen)`,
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

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
    if (e.key === 'Escape') {
      onClose();
    }
  };

  const handleSend = () => {
    const content = attachment?.content || input.trim();
    if (!content) return;

    // Build contextualized message for the agent
    const fileName = attachment?.name || sourceTypeLabel;
    const message = attachment
      ? `Hier ist ein ${sourceTypeLabel} fuer ${clientName}:\n\n---\n${fileName}\n---\n${attachment.content}`
      : `Hier ist ein ${sourceTypeLabel} fuer ${clientName}:\n\n---\n${sourceTypeLabel}\n---\n${input.trim()}`;

    injectChatMessage(message);
    setSent(true);

    // Close after brief delay to show feedback
    setTimeout(onClose, 600);
  };

  const effectivePlaceholder = placeholder || `${sourceTypeLabel} hier einfuegen oder Datei ablegen...`;
  const hasContent = input.trim() || attachment;

  if (sent) {
    return (
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 flex items-center gap-3 animate-fade-up">
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <SendHorizontal size={14} className="text-primary" />
        </div>
        <p className="text-sm text-primary">An ORION gesendet</p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border transition-all animate-fade-up ${
        isDragOver
          ? 'border-primary bg-primary/5 shadow-sm shadow-primary/10'
          : 'border-border/60 bg-card/50'
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Attachment preview */}
      {attachment && (
        <div className="flex items-center gap-3 mx-3 mt-3 px-3 py-2 bg-muted/50 border border-border/50 rounded-lg">
          <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
            <FileText size={12} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium truncate">{attachment.name}</p>
            <p className="text-[10px] text-muted-foreground">
              {formatFileSize(attachment.size)} &middot; {attachment.content.split('\n').length} Zeilen
            </p>
          </div>
          <button
            onClick={() => setAttachment(null)}
            className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-muted/50 transition-colors"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Input row */}
      <div className="relative flex items-end gap-1.5">
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.csv,.json,.xml,.log,.doc,.docx,.pdf"
          className="hidden"
          onChange={handleFileSelect}
        />

        {/* Paperclip */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="ml-2.5 mb-2.5 text-muted-foreground hover:text-primary p-1 rounded-md hover:bg-muted/50 transition-colors"
          title="Datei anhaengen"
        >
          <Paperclip size={14} />
        </button>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={effectivePlaceholder}
          rows={1}
          className="flex-1 resize-none bg-transparent py-2.5 pr-16 focus:outline-none placeholder:text-muted-foreground/40 text-sm leading-relaxed"
          style={{ minHeight: '40px' }}
        />

        {/* Action buttons */}
        <div className="absolute right-2 bottom-1.5 flex items-center gap-1">
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-muted/50 transition-colors"
            title="Abbrechen (Esc)"
          >
            <X size={14} />
          </button>
          <Button
            onClick={handleSend}
            disabled={!hasContent}
            size="icon"
            className="rounded-lg h-7 w-7 shadow-sm shadow-primary/20"
          >
            <SendHorizontal size={13} />
          </Button>
        </div>
      </div>

      {/* Drag overlay */}
      {isDragOver && (
        <div className="absolute inset-0 flex items-center justify-center bg-primary/10 rounded-xl border-2 border-dashed border-primary pointer-events-none z-10">
          <p className="text-primary font-medium text-xs">Datei hier ablegen</p>
        </div>
      )}
    </div>
  );
}
