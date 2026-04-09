
'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface LinkDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSetLink: (url: string) => void;
}

export function LinkDialog({ isOpen, onClose, onSetLink }: LinkDialogProps) {
  const [url, setUrl] = useState('https://');

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        const inputElement = document.getElementById('link-url-input') as HTMLInputElement | null;
        if (inputElement) {
          inputElement.focus();
          inputElement.select();
        }
      }, 100);
    }
  }, [isOpen]);

  const handleSave = () => {
    if (url.trim() && url.trim() !== 'https://') {
      onSetLink(url);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Insert Hyperlink</DialogTitle>
          <DialogDescription>
            Enter the URL you want the selected text to link to.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="link-url-input" className="text-right">
              URL
            </Label>
            <Input
              id="link-url-input"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={handleKeyDown}
              className="col-span-3"
              placeholder="https://example.com"
            />
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" onClick={handleSave}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
