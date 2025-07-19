'use client';

import React, { useState, useEffect } from 'react';
import type { Blog } from '@/types/blog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Loader2, Save } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SavedBlogPostEditorProps {
  blog: Blog;
  onSave: (dataToUpdate: Partial<Pick<Blog, 'title' | 'content'>>) => void;
  isSaving: boolean;
}

export function SavedBlogPostEditor({ blog, onSave, isSaving }: SavedBlogPostEditorProps) {
  const [title, setTitle] = useState(blog.title);
  const [content, setContent] = useState(blog.content);
  const { toast } = useToast();

  useEffect(() => {
    setTitle(blog.title);
    setContent(blog.content);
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
    onSave({ title, content });
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle>Edit Blog Post</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label htmlFor="blog-title" className="block text-sm font-medium text-muted-foreground mb-1">
            Title
          </label>
          <Input
            id="blog-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="text-lg"
            placeholder="Enter blog title"
          />
        </div>
        <div>
          <label htmlFor="blog-content" className="block text-sm font-medium text-muted-foreground mb-1">
            Content
          </label>
          <Textarea
            id="blog-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="min-h-[50vh] text-base"
            placeholder="Write your blog content here..."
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
