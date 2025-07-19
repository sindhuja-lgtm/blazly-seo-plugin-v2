'use client';

import { useState, useMemo } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Wand2,
  Lightbulb,
  Loader2,
  Pencil,
  Sparkles,
  BookText,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

import { suggestBlogTitles } from '@/ai/flows/suggest-blog-titles';
import { generateBlogPost } from '@/ai/flows/generate-blog-post';
import { refineContent } from '@/ai/flows/refine-content';

const titleSuggestionSchema = z.object({
  topic: z.string().min(10, 'Please enter a topic with at least 10 characters.'),
});

const postGenerationSchema = z.object({
  title: z.string().min(10, 'Please enter a title with at least 10 characters.'),
});

const refinementSchema = z.object({
  feedback: z.string().min(5, 'Please provide some feedback for refinement.'),
});

type TitleSuggestionForm = z.infer<typeof titleSuggestionSchema>;
type PostGenerationForm = z.infer<typeof postGenerationSchema>;
type RefinementForm = z.infer<typeof refinementSchema>;

export default function TregnoPage() {
  const { toast } = useToast();

  const [suggestedTitles, setSuggestedTitles] = useState<string[]>([]);
  const [isSuggestingTitles, setIsSuggestingTitles] = useState(false);

  const [blogPost, setBlogPost] = useState('');
  const [isGeneratingPost, setIsGeneratingPost] = useState(false);

  const [selectedSentence, setSelectedSentence] = useState<{ index: number; text: string } | null>(null);
  const [isRefining, setIsRefining] = useState(false);

  const sentences = useMemo(() => {
    if (!blogPost) return [];
    return blogPost.match(/[^.!?\n]+(?:[.!?\n]|$)/g) || [blogPost];
  }, [blogPost]);

  const titleSuggestionForm = useForm<TitleSuggestionForm>({
    resolver: zodResolver(titleSuggestionSchema),
    defaultValues: { topic: '' },
  });

  const postGenerationForm = useForm<PostGenerationForm>({
    resolver: zodResolver(postGenerationSchema),
    defaultValues: { title: '' },
  });

  const refinementForm = useForm<RefinementForm>({
    resolver: zodResolver(refinementSchema),
    defaultValues: { feedback: '' },
  });

  const handleSuggestTitles: SubmitHandler<TitleSuggestionForm> = async (data) => {
    setIsSuggestingTitles(true);
    setSuggestedTitles([]);
    try {
      const result = await suggestBlogTitles({ prompt: data.topic });
      setSuggestedTitles(result.titles);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error suggesting titles',
        description: 'An unexpected error occurred. Please try again.',
      });
      console.error(error);
    } finally {
      setIsSuggestingTitles(false);
    }
  };

  const handleGeneratePost: SubmitHandler<PostGenerationForm> = async (data) => {
    setIsGeneratingPost(true);
    setBlogPost('');
    try {
      const result = await generateBlogPost({ titleOrTopic: data.title });
      setBlogPost(result.blogPost);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error generating post',
        description: 'An unexpected error occurred. Please try again.',
      });
      console.error(error);
    } finally {
      setIsGeneratingPost(false);
    }
  };

  const handleRefineSentence: SubmitHandler<RefinementForm> = async (data) => {
    if (!selectedSentence) return;
    setIsRefining(true);
    try {
      const result = await refineContent({
        originalContent: selectedSentence.text,
        userFeedback: data.feedback,
      });

      const newSentences = [...sentences];
      newSentences[selectedSentence.index] = result.refinedContent;
      setBlogPost(newSentences.join(''));
      
      handleCloseDialog();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error refining content',
        description: 'An unexpected error occurred. Please try again.',
      });
      console.error(error);
    } finally {
      setIsRefining(false);
    }
  };
  
  const handleSelectTitle = (title: string) => {
    postGenerationForm.setValue('title', title);
    postGenerationForm.clearErrors('title');
  };

  const handleSentenceClick = (text: string, index: number) => {
    setSelectedSentence({ text, index });
    refinementForm.reset();
  };

  const handleCloseDialog = () => {
    setSelectedSentence(null);
  };
  
  return (
    <div className="flex flex-col min-h-svh bg-background text-foreground font-body">
      <header className="px-4 lg:px-6 h-16 flex items-center border-b shrink-0">
        <BookText className="h-6 w-6 text-primary" />
        <h1 className="ml-2 text-2xl font-bold font-headline text-foreground">Tregno</h1>
        <p className="ml-4 text-sm text-muted-foreground hidden md:block">Your AI Blog Writing Assistant</p>
      </header>

      <main className="flex-1 p-4 sm:p-6 md:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start max-w-7xl mx-auto">
          
          <div className="lg:col-span-1 flex flex-col gap-8">
            
            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="font-headline flex items-center"><Lightbulb className="mr-2 h-5 w-5 text-accent"/>Suggest Blog Titles</CardTitle>
                <CardDescription>Get AI-powered title ideas for your next blog post.</CardDescription>
              </CardHeader>
              <Form {...titleSuggestionForm}>
                <form onSubmit={titleSuggestionForm.handleSubmit(handleSuggestTitles)}>
                  <CardContent>
                    <FormField
                      control={titleSuggestionForm.control}
                      name="topic"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Topic</FormLabel>
                          <FormControl>
                            <Textarea placeholder="e.g., The future of renewable energy..." {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                  <CardFooter>
                    <Button type="submit" disabled={isSuggestingTitles} className="w-full">
                      {isSuggestingTitles ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="mr-2 h-4 w-4" />
                      )}
                      Suggest Titles
                    </Button>
                  </CardFooter>
                </form>
              </Form>
              {suggestedTitles.length > 0 && (
                <CardContent className="flex flex-col gap-2">
                  <h4 className="font-semibold text-sm">Suggestions:</h4>
                  <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                    {suggestedTitles.map((title, i) => (
                      <Button key={i} variant="outline" size="sm" className="h-auto text-left justify-start whitespace-normal" onClick={() => handleSelectTitle(title)}>
                        {title}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>

            <Card className="shadow-lg">
              <CardHeader>
                <CardTitle className="font-headline flex items-center"><Wand2 className="mr-2 h-5 w-5 text-accent"/>Generate Blog Post</CardTitle>
                <CardDescription>Enter a title to generate a full blog post.</CardDescription>
              </CardHeader>
              <Form {...postGenerationForm}>
                <form onSubmit={postGenerationForm.handleSubmit(handleGeneratePost)}>
                  <CardContent>
                    <FormField
                      control={postGenerationForm.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Blog Title</FormLabel>
                          <FormControl>
                            <Textarea placeholder="Enter your chosen title here..." {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                  <CardFooter>
                    <Button type="submit" disabled={isGeneratingPost} className="w-full">
                      {isGeneratingPost ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Wand2 className="mr-2 h-4 w-4" />
                      )}
                      Generate Post
                    </Button>
                  </CardFooter>
                </form>
              </Form>
            </Card>

          </div>

          <div className="lg:col-span-2">
            <Card className="shadow-lg min-h-[60vh] lg:min-h-[75vh]">
              <CardHeader>
                <CardTitle className="font-headline">Generated Blog Post</CardTitle>
                <CardDescription>Click on a sentence to refine it with AI.</CardDescription>
              </CardHeader>
              <CardContent className="text-base leading-relaxed">
                {isGeneratingPost ? (
                  <div className="space-y-4">
                    <Skeleton className="h-8 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <br/>
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-4/6" />
                  </div>
                ) : blogPost ? (
                  <div className="whitespace-pre-wrap">
                    {sentences.map((sentence, index) => (
                      <span
                        key={index}
                        onClick={() => handleSentenceClick(sentence, index)}
                        className="cursor-pointer hover:bg-primary/20 transition-colors rounded"
                      >
                        {sentence}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full min-h-[40vh] text-center text-muted-foreground">
                    <BookText className="h-12 w-12 mb-4" />
                    <p className="font-semibold">Your AI-generated blog post will appear here.</p>
                    <p className="text-sm">Start by suggesting titles or entering a title to generate a post.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <Dialog open={!!selectedSentence} onOpenChange={(isOpen) => !isOpen && handleCloseDialog()}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle className="font-headline flex items-center"><Pencil className="mr-2 h-5 w-5 text-accent"/>Refine Sentence</DialogTitle>
              <DialogDescription>
                Provide feedback for the AI to rewrite the selected sentence.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-4">
              <p className="p-3 bg-muted rounded-md text-muted-foreground italic">
                "{selectedSentence?.text}"
              </p>
              <Form {...refinementForm}>
                <form onSubmit={refinementForm.handleSubmit(handleRefineSentence)} id="refine-form">
                  <FormField
                    control={refinementForm.control}
                    name="feedback"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Your Feedback</FormLabel>
                        <FormControl>
                          <Textarea placeholder="e.g., Make this sound more professional" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </form>
              </Form>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>Cancel</Button>
              <Button type="submit" form="refine-form" disabled={isRefining}>
                {isRefining ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                Refine with AI
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
