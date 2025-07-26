
'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { fetchUrlContentTool } from '@/ai/tools/fetch-url-content-tool';
import { saveToKnowledgeBase } from '@/lib/firebase/firestoreService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Loader2, Link as LinkIcon, Save, BrainCircuit, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { RichTextEditor } from '@/components/dashboard/rich-text-editor';
import { Label } from '@/components/ui/label';

export default function BrainPage() {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const [url, setUrl] = useState('');
  const [content, setContent] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');

  const fetchContentMutation = useMutation({
    mutationFn: (urlToFetch: string) => fetchUrlContentTool({ url: urlToFetch }),
    onSuccess: (data) => {
      if (data.error) {
        toast({ title: 'Error Fetching Content', description: data.error, variant: 'destructive' });
        return;
      }
      // Basic title extraction from HTML
      const titleMatch = data.htmlContent?.match(/<title>(.*?)<\/title>/);
      setSourceTitle(titleMatch ? titleMatch[1] : 'Untitled');
      setContent(data.htmlContent || '');
      toast({ title: 'Content Fetched!', description: 'You can now edit the content in the editor.' });
    },
    onError: (error) => {
      toast({ title: 'Fetch Failed', description: error.message, variant: 'destructive' });
    }
  });

  const saveKnowledgeMutation = useMutation({
    mutationFn: () => {
      if (!currentUser) throw new Error("User not logged in.");
      if (!content.trim()) throw new Error("Content cannot be empty.");
      return saveToKnowledgeBase({
        userId: currentUser.uid,
        title: sourceTitle,
        content: content,
        sourceUrl: url
      });
    },
    onSuccess: () => {
      toast({ title: 'Knowledge Saved!', description: 'The content has been added to your Brain.' });
    },
    onError: (error) => {
      toast({ title: 'Save Failed', description: error.message, variant: 'destructive' });
    }
  });


  const handleFetchContent = () => {
    try {
      new URL(url);
      fetchContentMutation.mutate(url);
    } catch (error) {
      toast({ title: 'Invalid URL', description: 'Please enter a valid URL.', variant: 'destructive' });
    }
  };
  
  const handleRegenerate = () => {
    if (url) {
      handleFetchContent();
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 p-4 md:p-6 min-h-[calc(100vh-60px)]">
      {/* Left Panel */}
      <Card className="lg:col-span-2 h-fit">
        <CardHeader>
          <div className="flex items-center gap-3">
            <BrainCircuit className="w-8 h-8 text-primary" />
            <CardTitle>Brain - Knowledge Extractor</CardTitle>
          </div>
          <CardDescription>Enter a URL to scrape its content, edit it, and save it to your knowledge base.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="url-input">Webpage URL</Label>
            <div className="flex items-center gap-2 mt-1">
              <Input
                id="url-input"
                placeholder="https://example.com/article"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleFetchContent()}
              />
              <Button onClick={handleFetchContent} disabled={fetchContentMutation.isPending}>
                {fetchContentMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <LinkIcon className="h-5 w-5" />}
              </Button>
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={() => saveKnowledgeMutation.mutate()} className="w-full" disabled={!content.trim() || saveKnowledgeMutation.isPending}>
            {saveKnowledgeMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save to Knowledge Base
          </Button>
        </CardFooter>
      </Card>

      {/* Right Panel */}
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Content Editor</CardTitle>
          <CardDescription>
            {fetchContentMutation.isPending
              ? 'Fetching content...'
              : 'The scraped content from the URL will appear here for editing.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {fetchContentMutation.isPending ? (
            <div className="flex justify-center items-center h-96">
              <Loader2 className="w-12 h-12 animate-spin text-primary" />
            </div>
          ) : (
            <RichTextEditor
              value={content}
              onChange={setContent}
              onRegenerate={handleRegenerate}
              isGenerating={fetchContentMutation.isPending}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
