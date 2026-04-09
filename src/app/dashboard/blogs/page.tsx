'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getUserBlogPosts, deleteBlogPost, getUserWorkspaces, updateBlogPost } from '@/lib/firebase/firestoreService';
import type { Blog } from '@/types/blog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Loader2, PlusCircle, FileText, Trash2, User as UserIcon, CalendarDays, FileUp, Mic, Share2, LayoutGrid } from 'lucide-react';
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

const generateTextSnippet = (htmlContent: string, maxLength: number = 100): string => {
  if (typeof document === 'undefined') return ''; 
  const tempElement = document.createElement('div');
  tempElement.innerHTML = htmlContent;
  const text = tempElement.textContent || tempElement.innerText || '';
  return text.length <= maxLength ? text : text.substring(0, maxLength).trim() + '...';
};

export default function BlogsPage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isDownloadingWordId, setIsDownloadingWordId] = useState<string | null>(null);
  const [isWorkspaceDialogOpen, setIsWorkspaceDialogOpen] = useState(false);
  const [selectedBlogId, setSelectedBlogId] = useState<string | null>(null);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);

  const { data: blogs, isLoading, error } = useQuery({
    queryKey: ['userBlogs', currentUser?.uid],
    queryFn: () => currentUser?.uid ? getUserBlogPosts(currentUser.uid) : Promise.resolve([]),
    enabled: !!currentUser?.uid,
  });

  const { data: workspaces } = useQuery({
    queryKey: ['workspaces', currentUser?.uid],
    queryFn: () => currentUser?.uid ? getUserWorkspaces(currentUser.uid) : Promise.resolve([]),
    enabled: !!currentUser?.uid,
  });

  const deleteMutation = useMutation({
    mutationFn: (blogId: string) => deleteBlogPost(blogId),
    onSuccess: () => {
      toast({ title: 'Blog Deleted' });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
    }
  });

  const moveToWorkspaceMutation = useMutation({
    mutationFn: ({ blogId, workspaceId }: { blogId: string; workspaceId: string }) => 
      updateBlogPost(blogId, { workspaceId, status: 'In Review' }),
    onSuccess: () => {
      toast({ title: 'Sent to Workspace', description: 'The blog is now in Review on your workspace board.' });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
      setIsWorkspaceDialogOpen(false);
    }
  });

  const handleDownloadWord = (blog: Blog) => {
    setIsDownloadingWordId(blog.id);
    const blogHtmlContent = blog.content;
    const blogTitle = blog.title.replace(/[^a-zA-Z0-9]/g, '_') || 'blog_post';
    const staticHtml = `<html><body><h1>${blog.title}</h1>${blogHtmlContent}</body></html>`;
    const blob = new Blob(['\ufeff', staticHtml], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${blogTitle}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setIsDownloadingWordId(null);
  };

  if (isLoading) return <div className="flex justify-center items-center min-h-[400px]"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>;

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">My Blogs</h1>
        <Button asChild><Link href="/dashboard"><PlusCircle className="mr-2 h-5 w-5" /> Create New Blog</Link></Button>
      </div>

      {blogs && blogs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {blogs.map((blog) => (
            <Card key={blog.id} className="shadow-lg hover:shadow-xl transition-shadow flex flex-col">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="truncate text-xl flex-1">{blog.title}</CardTitle>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                  <div className="flex items-center"><CalendarDays className="mr-1.5 h-3.5 w-3.5" />{format(blog.createdAt, 'PPP')}</div>
                  <div className="flex items-center font-medium"><UserIcon className="mr-1 h-3 w-3"/>{blog.writerName || 'Author'}</div>
                </div>
              </CardHeader>
              <CardContent className="flex-grow">
                <p className="text-sm text-muted-foreground break-words h-16 overflow-hidden">{generateTextSnippet(blog.content)}</p>
              </CardContent>
              <CardFooter className="flex flex-col gap-2">
                <div className="flex gap-2 w-full">
                  <Button asChild variant="outline" className="flex-1"><Link href={`/dashboard/blogs/${blog.id}`}><FileText className="mr-2 h-4 w-4" /> Edit</Link></Button>
                  <Button variant="outline" className="flex-1" onClick={() => handleDownloadWord(blog)} disabled={isDownloadingWordId === blog.id}><FileUp className="mr-2 h-4 w-4" /> Word</Button>
                </div>
                <div className="flex gap-2 w-full">
                  <Button variant="default" className="flex-1" onClick={() => { setSelectedBlogId(blog.id); setIsWorkspaceDialogOpen(true); }}><LayoutGrid className="mr-2 h-4 w-4" /> Send to Workspace</Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild><Button variant="destructive" size="icon"><Trash2 className="h-4 w-4" /></Button></AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader><AlertDialogTitle>Delete blog?</AlertDialogTitle><AlertDialogDescription>This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                      <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => deleteMutation.mutate(blog.id)}>Delete</AlertDialogAction></AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 border-2 border-dashed rounded-xl">
          <FileText className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">No Blogs Yet</h2>
          <Button asChild><Link href="/dashboard"><PlusCircle className="mr-2 h-5 w-5" /> Create New Blog</Link></Button>
        </div>
      )}

      <Dialog open={isWorkspaceDialogOpen} onOpenChange={setIsWorkspaceDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send to Workspace</DialogTitle>
            <DialogDescription>Select a workspace to add this blog to its production board.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label>Select Workspace</Label>
            <Select onValueChange={setSelectedWorkspaceId}>
              <SelectTrigger className="mt-2"><SelectValue placeholder="Choose a workspace..." /></SelectTrigger>
              <SelectContent>
                {workspaces?.map(ws => <SelectItem key={ws.id} value={ws.id}>{ws.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button 
              onClick={() => selectedBlogId && selectedWorkspaceId && moveToWorkspaceMutation.mutate({ blogId: selectedBlogId, workspaceId: selectedWorkspaceId })} 
              disabled={!selectedWorkspaceId || moveToWorkspaceMutation.isPending}
            >
              {moveToWorkspaceMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Send to Workspace
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
