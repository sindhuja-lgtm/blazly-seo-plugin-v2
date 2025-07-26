
'use client';

import React, { useState, useEffect } from 'react';
import type { Blog } from '@/types/blog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Loader2, Save } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { RichTextEditor } from './rich-text-editor';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface SavedBlogPostEditorProps {
  blog: Blog;
  onSave: (dataToUpdate: Partial<Pick<Blog, 'title' | 'content' | 'metaTitle' | 'metaDescription'>>) => void;
  isSaving: boolean;
}

export function SavedBlogPostEditor({ blog, onSave, isSaving }: SavedBlogPostEditorProps) {
  const [title, setTitle] = useState(blog.title);
  const [content, setContent] = useState(blog.content);
  const [metaTitle, setMetaTitle] = useState(blog.metaTitle || '');
  const [metaDescription, setMetaDescription] = useState(blog.metaDescription || '');
  const { toast } = useToast();

  useEffect(() => {
    setTitle(blog.title);
    setContent(blog.content);
    setMetaTitle(blog.metaTitle || '');
    setMetaDescription(blog.metaDescription || '');
  }, [blog]);

  const handleSave = () => {
    if (!title.trim()) {
      toast({ title: 'Title cannot be empty', variant: 'destructive' });
      return;
    }
    if (!content.trim()) {
      toast({ title: 'Content cannot be empty', variant: 'destructive' });
      return;
    }
    onSave({ title, content, metaTitle, metaDescription });
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle>Edit Blog Post</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor="blog-title" className="block text-sm font-medium text-muted-foreground mb-1">
            Title
          </Label>
          <Input
            id="blog-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="text-lg"
            placeholder="Enter blog title"
          />
        </div>
         <div>
            <Label htmlFor="meta-title">Meta Title</Label>
            <Textarea 
                id="meta-title"
                value={metaTitle} 
                onChange={(e) => setMetaTitle(e.target.value)}
                placeholder="Enter meta title for SEO..." 
                className="min-h-[40px]"
            />
            <p className="text-xs text-muted-foreground text-right mt-1">
                {metaTitle.length || 0} characters
            </p>
        </div>
        <div>
            <Label htmlFor="meta-description">Meta Description</Label>
            <Textarea 
                id="meta-description"
                value={metaDescription} 
                onChange={(e) => setMetaDescription(e.target.value)}
                placeholder="Enter meta description for SEO..." 
            />
             <p className="text-xs text-muted-foreground text-right mt-1">
                {metaDescription.length || 0} characters
            </p>
        </div>
        <div>
          <Label htmlFor="blog-content" className="block text-sm font-medium text-muted-foreground mb-1">
            Content
          </Label>
          <RichTextEditor
            value={content}
            onChange={setContent}
          />
        </div>
      </CardContent>
      <CardFooter>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Save Changes
        </Button>
      </CardFooter>
    </Card>
  );
}
