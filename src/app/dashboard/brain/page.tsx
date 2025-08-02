
'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { fetchUrlContent } from '@/ai/flows/fetch-url-content-flow';
import { formatScrapedContent } from '@/ai/flows/format-scraped-content';
import { saveToKnowledgeBase, getKnowledgeBaseItems, deleteKnowledgeBaseItem, getIsSubscribed } from '@/lib/firebase/firestoreService';
import type { KnowledgeBaseItem } from '@/types/knowledge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Loader2, Link as LinkIcon, Save, BrainCircuit, RefreshCw, FileText, Calendar, Trash2, Lock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { RichTextEditor } from '@/components/dashboard/rich-text-editor';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow } from 'date-fns';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    Dialog,
    DialogTrigger,
    DialogContent as FeatureDialogContent,
    DialogHeader as FeatureDialogHeader,
    DialogTitle as FeatureDialogTitle,
    DialogDescription as FeatureDialogDescription,
    DialogFooter as FeatureDialogFooter
} from '@/components/ui/dialog';
import Link from 'next/link';

function UpgradeModal({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <FeatureDialogContent>
                <FeatureDialogHeader>
                    <FeatureDialogTitle className="flex items-center gap-2"><Lock className="text-primary"/> Upgrade to Unlock "The Brain"</FeatureDialogTitle>
                    <FeatureDialogDescription>
                        This powerful feature allows you to build a personal knowledge base, making your AI-generated content truly unique and on-brand. Please upgrade to a paid plan to access it.
                    </FeatureDialogDescription>
                </FeatureDialogHeader>
                <FeatureDialogFooter>
                    <Button asChild className="w-full cta-button">
                        <Link href="/dashboard/upgrade">Upgrade Your Plan</Link>
                    </Button>
                </FeatureDialogFooter>
            </FeatureDialogContent>
        </Dialog>
    );
}


export default function BrainPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { currentUser } = useAuth();
  
  const [url, setUrl] = useState('');
  const [documentTitle, setDocumentTitle] = useState('');
  const [content, setContent] = useState('');
  const [isFormatting, setIsFormatting] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const { data: isSubscribed, isLoading: isLoadingSubscription } = useQuery({
    queryKey: ['subscriptionStatus', currentUser?.uid],
    queryFn: () => getIsSubscribed(currentUser?.uid, currentUser?.email),
    enabled: !!currentUser,
  });

  const { data: knowledgeItems, isLoading: isLoadingKnowledge } = useQuery<KnowledgeBaseItem[], Error>({
    queryKey: ['knowledgeBaseItems', currentUser?.uid],
    queryFn: () => getKnowledgeBaseItems(currentUser!.uid),
    enabled: !!currentUser,
  });

  useEffect(() => {
    if (!isLoadingSubscription && !isSubscribed) {
        setShowUpgradeModal(true);
    }
  }, [isSubscribed, isLoadingSubscription]);

  const fetchContentMutation = useMutation({
    mutationFn: async (urlToFetch: string) => {
      setIsFormatting(true);
      const fetchResult = await fetchUrlContent({ url: urlToFetch });
      if (fetchResult.error || !fetchResult.htmlContent) {
        throw new Error(fetchResult.error || 'Failed to fetch content.');
      }
      const formatResult = await formatScrapedContent({ htmlContent: fetchResult.htmlContent });
      if (formatResult.formattedHtmlContent === null) {
          throw new Error('Failed to format the scraped content.');
      }
      return { ...fetchResult, formattedContent: formatResult.formattedHtmlContent };
    },
    onSuccess: (data) => {
      if (!documentTitle) {
        setDocumentTitle(url);
      }
      setContent(data.formattedContent || '');
      toast({ title: 'Content Fetched!', description: 'You can now edit the formatted content.' });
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
      if (!documentTitle.trim()) throw new Error("Document Name cannot be empty.");
      return saveToKnowledgeBase({
        userId: currentUser.uid,
        title: documentTitle,
        content: content,
        sourceUrl: url
      });
    },
    onSuccess: () => {
      toast({ title: 'Knowledge Saved!', description: 'The content has been added to your Brain.' });
      queryClient.invalidateQueries({ queryKey: ['knowledgeBaseItems', currentUser?.uid] });
      // Reset fields after saving
      setDocumentTitle('');
      setUrl('');
      setContent('');
    },
    onError: (error) => {
      toast({ title: 'Save Failed', description: error.message, variant: 'destructive' });
    }
  });

  const deleteKnowledgeMutation = useMutation({
    mutationFn: (itemId: string) => deleteKnowledgeBaseItem(itemId),
    onSuccess: () => {
      toast({ title: 'Knowledge Deleted', description: 'The item has been removed from your Brain.' });
      queryClient.invalidateQueries({ queryKey: ['knowledgeBaseItems', currentUser?.uid] });
    },
    onError: (error) => {
      toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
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

  const handleLoadItem = (item: KnowledgeBaseItem) => {
    setDocumentTitle(item.title);
    setUrl(item.sourceUrl);
    setContent(item.content);
    toast({ title: 'Content Loaded', description: `Loaded "${item.title}" into the editor.` });
  };

  const isProcessing = fetchContentMutation.isPending || isFormatting;

  if (isLoadingSubscription) {
    return <div className="flex h-screen w-full items-center justify-center"><Loader2 className="h-12 w-12 animate-spin"/></div>
  }

  return (
    <>
      <UpgradeModal open={showUpgradeModal} onOpenChange={setShowUpgradeModal} />
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 p-4 md:p-6 min-h-[calc(100vh-60px)]">
        {/* Left Panel */}
        <Card className="lg:col-span-2 h-fit flex flex-col">
          <CardHeader>
            <div className="flex items-center gap-3">
              <BrainCircuit className="w-8 h-8 text-primary" />
              <CardTitle>Brain - Knowledge Extractor</CardTitle>
            </div>
            <CardDescription>Scrape, format, and edit content to build your knowledge base.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="doc-title-input">Document Name</Label>
              <Input
                id="doc-title-input"
                placeholder="e.g., 'Competitor Analysis Q3'"
                value={documentTitle}
                onChange={(e) => setDocumentTitle(e.target.value)}
                className="mt-1"
              />
            </div>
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
            <Button onClick={() => saveKnowledgeMutation.mutate()} className="w-full" disabled={!content.trim() || !documentTitle.trim() || saveKnowledgeMutation.isPending}>
              {saveKnowledgeMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save to Knowledge Base
            </Button>
          </CardFooter>
          <div className="px-6 pb-6 mt-4">
            <h3 className="text-sm font-semibold text-muted-foreground mb-2">Saved Knowledge</h3>
            <ScrollArea className="h-48 w-full rounded-md border p-2">
              {isLoadingKnowledge ? (
                <div className="space-y-2 p-2">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : knowledgeItems && knowledgeItems.length > 0 ? (
                <div className="space-y-1">
                  {knowledgeItems.map((item) => (
                    <div key={item.id} className="group flex items-center justify-between p-2 rounded-md hover:bg-muted transition-colors">
                      <button
                        onClick={() => handleLoadItem(item)}
                        className="flex-grow text-left flex items-start gap-3"
                      >
                        <FileText className="h-4 w-4 mt-1 flex-shrink-0 text-muted-foreground" />
                        <div className="flex-grow">
                          <p className="font-medium text-sm truncate">{item.title}</p>
                          <p className="text-xs text-muted-foreground">
                            Saved {formatDistanceToNow(item.createdAt, { addSuffix: true })}
                          </p>
                        </div>
                      </button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently delete "{item.title}". This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteKnowledgeMutation.mutate(item.id)}
                              disabled={deleteKnowledgeMutation.isPending}
                            >
                              {deleteKnowledgeMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-sm text-muted-foreground py-8">
                  No items saved yet.
                </div>
              )}
            </ScrollArea>
          </div>
        </Card>

        {/* Right Panel */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Content Editor</CardTitle>
            <CardDescription>
              {isProcessing ? 'Fetching & formatting...' : 'The formatted content from the URL will appear here for editing.'}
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
    </>
  );
}
