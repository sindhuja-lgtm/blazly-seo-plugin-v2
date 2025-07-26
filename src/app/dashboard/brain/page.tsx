
'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { fetchUrlContent } from '@/ai/flows/fetch-url-content-flow';
import { formatScrapedContent } from '@/ai/flows/format-scraped-content';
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
  const [isFormatting, setIsFormatting] = useState(false);

  const fetchContentMutation = useMutation({
    mutationFn: async (urlToFetch: string) => {
      // Step 1: Fetch the raw, cleaned HTML
      const fetchResult = await fetchUrlContent({ url: urlToFetch });
      if (fetchResult.error || !fetchResult.htmlContent) {
        throw new Error(fetchResult.error || 'Failed to fetch content.');
      }

      // Step 2: Format the fetched HTML using the new flow
      setIsFormatting(true);
      const formatResult = await formatScrapedContent({ htmlContent: fetchResult.htmlContent });
      if (formatResult.formattedHtmlContent === null) {
          throw new Error('Failed to format the scraped content.');
      }
      return { ...fetchResult, formattedContent: formatResult.formattedHtmlContent };
    },
    onSuccess: (data) => {
      setSourceTitle(url);
      setContent(data.formattedContent || '');
      toast({ title: 'Content Fetched!', description: 'You can now edit the formatted content in the editor.' });
    },
    onError: (error) => {
      toast({ title: 'Fetch Failed', description: error.message, variant: 'destructive' });
    },
    onSettled: () => {
        setIsFormatting(false);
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

  const isProcessing = fetchContentMutation.isPending || isFormatting;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 p-4 md:p-6 min-h-[calc(100vh-60px)]">
      {/* Left Panel */}
      <Card className="lg:col-span-2 h-fit">
        <CardHeader>
          <div className="flex items-center gap-3">
            <BrainCircuit className="w-8 h-8 text-primary" />
            <CardTitle>Brain - Knowledge Extractor</CardTitle>
          </div>
          <CardDescription>Enter a URL to scrape, format, and edit its main content for your knowledge base.</CardDescription>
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
              <Button onClick={handleFetchContent} disabled={isProcessing}>
                {isProcessing ? <Loader2 className="h-5 w-5 animate-spin" /> : <LinkIcon className="h-5 w-5" />}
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
            {fetchContentMutation.isPending ? 'Fetching content...' : (isFormatting ? 'Formatting content...' : 'The formatted content from the URL will appear here for editing.')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isProcessing ? (
            <div className="flex justify-center items-center h-96">
              <Loader2 className="w-12 h-12 animate-spin text-primary" />
            </div>
          ) : (
            <RichTextEditor
              value={content}
              onChange={setContent}
              onRegenerate={handleRegenerate}
              isGenerating={isProcessing}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
