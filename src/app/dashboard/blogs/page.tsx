'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getUserBlogPosts, deleteBlogPost } from '@/lib/firebase/firestoreService';
import type { Blog } from '@/types/blog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Loader2, PlusCircle, FileText, Trash2, User as UserIcon, CalendarDays, FileUp, Mic } from 'lucide-react';
import { format } from 'date-fns';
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
import { useToast } from '@/hooks/use-toast';

// Helper function to generate a text snippet from HTML
const generateTextSnippet = (htmlContent: string, maxLength: number = 100): string => {
  if (typeof document === 'undefined') {
    return ''; 
  }
  const tempElement = document.createElement('div');
  tempElement.innerHTML = htmlContent;
  const text = tempElement.textContent || tempElement.innerText || '';
  if (text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength).trim() + '...';
};


export default function BlogsPage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isDownloadingWordId, setIsDownloadingWordId] = useState<string | null>(null);

  const { data: blogs, isLoading, error } = useQuery<Blog[], Error>({
    queryKey: ['userBlogs', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) {
        return Promise.resolve([]);
      }
      return getUserBlogPosts(currentUser.uid);
    },
    enabled: !!currentUser?.uid,
  });

  const deleteMutation = useMutation({
    mutationFn: (blogId: string) => deleteBlogPost(blogId),
    onSuccess: (_, blogId) => {
      toast({ title: 'Blog Deleted', description: 'The blog post has been removed.' });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
    },
    onError: (error: Error) => {
      toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    }
  });

  const handleDeleteBlog = (blogId: string) => {
    deleteMutation.mutate(blogId);
  };

  const handleDownloadWord = (blog: Blog) => {
    if (!blog) return;
    setIsDownloadingWordId(blog.id);
    toast({ title: 'Preparing Download', description: `Generating Word document for "${blog.title}"...` });

    const blogHtmlContent = blog.content;
    const blogTitle = blog.title.replace(/[^a-zA-Z0-9]/g, '_') || 'blog_post';

    const staticHtml = `
      <html xmlns:v="urn:schemas-microsoft-com:vml"
      xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns:m="http://schemas.microsoft.com/office/2004/12/omml"
      xmlns="http://www.w3.org/TR/REC-html40">
      <head>
      <meta http-equiv=Content-Type content="text/html; charset=utf-8">
      <meta name=ProgId content=Word.Document>
      <meta name=Generator content="Microsoft Word 15">
      <meta name=Originator content="Microsoft Word 15">
      <title>${blog.title}</title>
      <!--[if gte mso 9]><xml>
       <o:DocumentProperties>
        <o:Title>${blog.title}</o:Title>
       </o:DocumentProperties>
       <w:WordDocument>
        <w:View>Print</w:View>
        <w:Zoom>90</w:Zoom>
        <w:DoNotOptimizeForBrowser/>
       </w:WordDocument>
      </xml><![endif]-->
      <style>
      <!--
       /* Font Definitions */
       @font-face
        {font-family:Calibri;
        panose-1:2 15 5 2 2 2 4 3 2 4;}
       /* Style Definitions */
       p.MsoNormal, li.MsoNormal, div.MsoNormal
        {margin:0in;
        margin-bottom:.0001pt;
        font-size:11.0pt;
        font-family:"Calibri",sans-serif;}
      h1
        {margin-top:12.0pt;margin-right:0in;margin-bottom:3.0pt;margin-left:0in;page-break-after:avoid;font-size:16.0pt;font-family:"Calibri Light",sans-serif;color:#2F5496;font-weight:bold;}
      h2
        {margin-top:2.0pt;margin-right:0in;margin-bottom:0in;margin-left:0in;page-break-after:avoid;font-size:13.0pt;font-family:"Calibri Light",sans-serif;color:#2F5496;font-weight:bold;}
      h3
        {margin-top:2.0pt;margin-right:0in;margin-bottom:0in;margin-left:0in;page-break-after:avoid;font-size:12.0pt;font-family:"Calibri Light",sans-serif;color:#1F3763;font-weight:bold;}
      p
        {font-size:11.0pt;font-family:"Calibri",sans-serif;}
      strong { font-weight: bold; }
      em { font-style: italic; }
      u { text-decoration: underline; }
      s { text-decoration: line-through; }
      ul { margin-top: 0; margin-bottom: 1em; padding-left: 40px; list-style-type: disc;}
      ol { margin-top: 0; margin-bottom: 1em; padding-left: 40px; list-style-type: decimal;}
      li { margin-bottom: 0.25em;}
      -->
      </style>
      </head>
      <body>
          <h1>${blog.title}</h1>
          ${blogHtmlContent}
      </body>
      </html>`;

    const blob = new Blob(['\ufeff', staticHtml], {
      type: 'application/msword;charset=utf-8'
    });
    
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${blogTitle}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setIsDownloadingWordId(null);
    toast({ title: 'Download Started', description: `${blogTitle}.doc should be downloading.` });
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 flex justify-center items-center min-h-[calc(100vh-8rem)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
        <Card className="bg-destructive/10 border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">Error Fetching Blogs</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-destructive-foreground">{error.message}</p>
            <Button onClick={() => window.location.reload()} className="mt-4">Try Again</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">My Blogs</h1>
        <Button asChild>
          <Link href="/dashboard">
            <PlusCircle className="mr-2 h-5 w-5" /> Create New Blog
          </Link>
        </Button>
      </div>

      {blogs && blogs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {blogs.map((blog) => (
            <Card key={blog.id} className="shadow-lg hover:shadow-xl transition-shadow duration-300 flex flex-col">
              <CardHeader>
                <CardTitle className="truncate text-xl">{blog.title}</CardTitle>
                <div className="space-y-1 mt-1">
                  {blog.writerName && (
                    <CardDescription className="text-xs flex items-center">
                      <UserIcon className="mr-1.5 h-3.5 w-3.5" />
                      By: {blog.writerName}
                    </CardDescription>
                  )}
                  {blog.createdAt && (
                     <CardDescription className="text-xs flex items-center">
                      <CalendarDays className="mr-1.5 h-3.5 w-3.5" />
                      Created: {format(blog.createdAt, 'PPP')}
                    </CardDescription>
                  )}
                   {blog.tone && (
                     <CardDescription className="text-xs flex items-center">
                      <Mic className="mr-1.5 h-3.5 w-3.5" />
                      Tone: {blog.tone}
                    </CardDescription>
                  )}
                </div>
              </CardHeader>
              <CardContent className="flex-grow">
                <p className="text-sm text-muted-foreground break-words h-16 overflow-hidden">
                  {generateTextSnippet(blog.content)}
                </p>
              </CardContent>
              <CardFooter className="flex flex-col sm:flex-row gap-2 items-stretch">
                <Button asChild variant="outline" className="w-full sm:flex-1">
                  <Link href={`/dashboard/blogs/${blog.id}`}>
                    <FileText className="mr-2 h-4 w-4" /> Edit
                  </Link>
                </Button>
                <Button 
                    variant="outline" 
                    className="w-full sm:flex-1" 
                    onClick={() => handleDownloadWord(blog)}
                    disabled={isDownloadingWordId === blog.id || (deleteMutation.isPending && deleteMutation.variables === blog.id)}
                >
                    {isDownloadingWordId === blog.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
                    Word
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="w-full sm:flex-1" disabled={(deleteMutation.isPending && deleteMutation.variables === blog.id) || isDownloadingWordId === blog.id}>
                      {(deleteMutation.isPending && deleteMutation.variables === blog.id) ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                      Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete the blog post titled &quot;{blog.title}&quot;.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => handleDeleteBlog(blog.id)} disabled={deleteMutation.isPending && deleteMutation.variables === blog.id}>
                        {deleteMutation.isPending && deleteMutation.variables === blog.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Continue
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <FileText className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">No Blogs Yet</h2>
          <p className="text-muted-foreground mb-4">You haven&apos;t created any blogs. Start by generating one!</p>
          <Button asChild>
            <Link href="/dashboard">
              <PlusCircle className="mr-2 h-5 w-5" /> Create New Blog
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
