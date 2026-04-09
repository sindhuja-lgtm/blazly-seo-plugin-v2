'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import {
  Undo,
  Redo,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  RefreshCw,
  Loader2,
  Link as LinkIcon,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { LinkDialog } from './link-dialog';
import { useToast } from "@/hooks/use-toast";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  onRegenerate?: () => void;
  isGenerating?: boolean;
}

const countWords = (htmlString: string) => {
  if (typeof document !== 'undefined') {
    const div = document.createElement('div');
    div.innerHTML = htmlString;
    const text = div.textContent || div.innerText || '';
    return text.trim().split(/\s+/).filter(Boolean).length;
  }
  return 0;
};

export function RichTextEditor({ value, onChange, onRegenerate, isGenerating }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [wordCount, setWordCount] = useState(0);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [selectionRange, setSelectionRange] = useState<Range | null>(null);
  const [linkUrlToApply, setLinkUrlToApply] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (editorRef.current && value !== editorRef.current.innerHTML) {
      editorRef.current.innerHTML = value;
    }
    setWordCount(countWords(value));
  }, [value]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const handleLinkClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const link = target.closest('a');

      if (link && link.href) {
        event.preventDefault();
        toast({
          title: "Link Target",
          description: link.href,
        });
      }
    };

    editor.addEventListener('click', handleLinkClick);
    return () => editor.removeEventListener('click', handleLinkClick);
  }, [value, toast]);

  const handleInput = () => {
    if (editorRef.current) {
      const newContent = editorRef.current.innerHTML;
      onChange(newContent);
      setWordCount(countWords(newContent));
    }
  };

  const handlePaste = useCallback((event: ClipboardEvent) => {
    event.preventDefault();
    const text = event.clipboardData?.getData('text/plain');
    if (text) {
      document.execCommand('insertText', false, text);
    }
    handleInput();
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor) {
      editor.addEventListener('paste', handlePaste as EventListener);
      return () => {
        editor.removeEventListener('paste', handlePaste as EventListener);
      };
    }
  }, [handlePaste]);

  const execCommand = (command: string, val?: string) => {
    document.execCommand(command, false, val);
    editorRef.current?.focus();
    handleInput();
  };
  
  const openLinkDialog = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.toString().trim() === '') {
        toast({ title: "Selection Required", description: "Please select the text you want to hyperlink.", variant: "destructive" });
        return;
    }
    setSelectionRange(selection.getRangeAt(0).cloneRange());
    setIsLinkDialogOpen(true);
  };
  
  const handleSetLink = (url: string) => {
    setIsLinkDialogOpen(false);
    setLinkUrlToApply(url);
  };

  useEffect(() => {
    if (linkUrlToApply && selectionRange && editorRef.current) {
        editorRef.current.focus();
        const selection = window.getSelection();
        if (selection) {
          selection.removeAllRanges();
          selection.addRange(selectionRange);
        }
        document.execCommand('createLink', false, linkUrlToApply);
        handleInput();
        setLinkUrlToApply(null);
        setSelectionRange(null);
    }
  }, [linkUrlToApply, selectionRange]);

  const ToolbarButton = ({ command, value: btnVal, children, tooltip, onClick }: { command?: string, value?: string, children: React.ReactNode, tooltip: string, onClick?: () => void }) => (
    <Tooltip>
        <TooltipTrigger asChild>
            <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onMouseDown={(e) => { 
                    e.preventDefault(); 
                    if (onClick) onClick();
                    else if(command) execCommand(command, btnVal);
                }}
            >
                {children}
            </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
            <p>{tooltip}</p>
        </TooltipContent>
    </Tooltip>
  );

  return (
    <TooltipProvider>
      <div className="border border-input rounded-md bg-background overflow-hidden">
        <div className="p-1 border-b border-input flex flex-wrap items-center gap-1 bg-muted/20">
          <ToolbarButton command="undo" tooltip="Undo (Ctrl+Z)"><Undo className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="redo" tooltip="Redo (Ctrl+Y)"><Redo className="w-4 h-4" /></ToolbarButton>
          <Separator orientation="vertical" className="h-6 mx-1" />
          <ToolbarButton command="bold" tooltip="Bold (Ctrl+B)"><Bold className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="italic" tooltip="Italic (Ctrl+I)"><Italic className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="underline" tooltip="Underline (Ctrl+U)"><Underline className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="strikethrough" tooltip="Strikethrough"><Strikethrough className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton onClick={openLinkDialog} tooltip="Add Link (Ctrl+K)"><LinkIcon className="w-4 h-4" /></ToolbarButton>
          <Separator orientation="vertical" className="h-6 mx-1" />
          <ToolbarButton command="formatBlock" value="H1" tooltip="Heading 1"><Heading1 className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="formatBlock" value="H2" tooltip="Heading 2"><Heading2 className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="formatBlock" value="H3" tooltip="Heading 3"><Heading3 className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="formatBlock" value="H4" tooltip="Heading 4"><Heading4 className="w-4 h-4" /></ToolbarButton>
          <Separator orientation="vertical" className="h-6 mx-1" />
          <ToolbarButton command="insertUnorderedList" tooltip="Bulleted List"><List className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="insertOrderedList" tooltip="Numbered List"><ListOrdered className="w-4 h-4" /></ToolbarButton>
          <Separator orientation="vertical" className="h-6 mx-1" />
          <ToolbarButton command="justifyLeft" tooltip="Align Left"><AlignLeft className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="justifyCenter" tooltip="Align Center"><AlignCenter className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="justifyRight" tooltip="Align Right"><AlignRight className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="justifyFull" tooltip="Justify"><AlignJustify className="w-4 h-4" /></ToolbarButton>
        </div>
        
        {onRegenerate && (
             <div className="p-2 border-b border-input bg-muted/5">
                <Button variant="outline" size="sm" onClick={onRegenerate} disabled={isGenerating} className="w-full">
                    {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <RefreshCw className="mr-2 h-4 w-4"/>}
                    Regenerate Content
                </Button>
            </div>
        )}

        <div
          ref={editorRef}
          contentEditable
          onInput={handleInput}
          data-placeholder="Start typing or generate content..."
          className="editable-div min-h-[400px] w-full bg-background text-base p-6 focus-visible:outline-none"
          suppressContentEditableWarning={true}
        />
        <div className="p-2 border-t border-input bg-muted/10 flex justify-between items-center text-xs text-muted-foreground">
          <span>Rich Text Editor</span>
          <span>{wordCount} words</span>
        </div>
      </div>
      <LinkDialog
        isOpen={isLinkDialogOpen}
        onClose={() => setIsLinkDialogOpen(false)}
        onSetLink={handleSetLink}
      />
    </TooltipProvider>
  );
}
