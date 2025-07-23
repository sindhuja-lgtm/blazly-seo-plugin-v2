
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
  Save,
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
  Link,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { LinkDialog } from './link-dialog';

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


  useEffect(() => {
    if (editorRef.current && value !== editorRef.current.innerHTML) {
      editorRef.current.innerHTML = value;
    }
    setWordCount(countWords(value));
  }, [value]);

  const handleInput = () => {
    if (editorRef.current) {
      const newContent = editorRef.current.innerHTML;
      onChange(newContent);
      setWordCount(countWords(newContent));
    }
  };

  const execCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    editorRef.current?.focus();
    handleInput();
  };
  
  const openLinkDialog = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.toString().trim() === '') {
        alert("Please select the text you want to hyperlink.");
        return;
    }
    setSelectionRange(selection.getRangeAt(0).cloneRange());
    setIsLinkDialogOpen(true);
  };
  
  const handleSetLink = (url: string) => {
    setIsLinkDialogOpen(false);
    setLinkUrlToApply(url); // Trigger the useEffect to apply the link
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
        document.execCommand('underline', false);
        handleInput();

        // Reset for next use
        setLinkUrlToApply(null);
        setSelectionRange(null);
    }
  }, [linkUrlToApply, selectionRange]);


  const ToolbarButton = ({ command, value, children, tooltip, onClick }: { command?: string, value?: string, children: React.ReactNode, tooltip: string, onClick?: () => void }) => (
    <Tooltip>
        <TooltipTrigger asChild>
            <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onMouseDown={(e) => { 
                    e.preventDefault(); 
                    if (onClick) {
                        onClick();
                    } else if(command) {
                        execCommand(command, value);
                    }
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
      <div className="border border-input rounded-md">
        <div className="p-1 border-b border-input flex flex-wrap items-center gap-1">
          <ToolbarButton command="undo" tooltip="Undo (Ctrl+Z)"><Undo className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="redo" tooltip="Redo (Ctrl+Y)"><Redo className="w-4 h-4" /></ToolbarButton>
          <Separator orientation="vertical" className="h-6" />
          <ToolbarButton command="bold" tooltip="Bold (Ctrl+B)"><Bold className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="italic" tooltip="Italic (Ctrl+I)"><Italic className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="underline" tooltip="Underline (Ctrl+U)"><Underline className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="strikethrough" tooltip="Strikethrough"><Strikethrough className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton onClick={openLinkDialog} tooltip="Add Link (Ctrl+K)"><Link className="w-4 h-4" /></ToolbarButton>
          <Separator orientation="vertical" className="h-6" />
          <ToolbarButton command="formatBlock" value="H1" tooltip="Heading 1"><Heading1 className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="formatBlock" value="H2" tooltip="Heading 2"><Heading2 className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="formatBlock" value="H3" tooltip="Heading 3"><Heading3 className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="formatBlock" value="H4" tooltip="Heading 4"><Heading4 className="w-4 h-4" /></ToolbarButton>
          <Separator orientation="vertical" className="h-6" />
          <ToolbarButton command="insertUnorderedList" tooltip="Bulleted List"><List className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="insertOrderedList" tooltip="Numbered List"><ListOrdered className="w-4 h-4" /></ToolbarButton>
          <Separator orientation="vertical" className="h-6" />
          <ToolbarButton command="justifyLeft" tooltip="Align Left"><AlignLeft className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="justifyCenter" tooltip="Align Center"><AlignCenter className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="justifyRight" tooltip="Align Right"><AlignRight className="w-4 h-4" /></ToolbarButton>
          <ToolbarButton command="justifyFull" tooltip="Justify"><AlignJustify className="w-4 h-4" /></ToolbarButton>
        </div>
        
        {onRegenerate && (
             <div className="p-2 border-b border-input">
                <Button variant="outline" size="sm" onClick={onRegenerate} disabled={isGenerating} className="w-full">
                    {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <RefreshCw className="mr-2 h-4 w-4"/>}
                    Regenerate
                </Button>
            </div>
        )}

        <div
          ref={editorRef}
          contentEditable
          onInput={handleInput}
          data-placeholder="Your generated blog post will appear here..."
          className="editable-div min-h-[300px] w-full rounded-md bg-background text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          suppressContentEditableWarning={true}
        />
        <div className="p-2 border-t border-input text-right text-sm text-muted-foreground">
          {wordCount} words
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
