'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getBlogPost, updateBlogPost, deleteBlogPost, getIntegrations, getUserWorkspaces } from '@/lib/firebase/firestoreService';
import { publishToWebflow } from '@/ai/flows/publish-to-webflow-flow';
import { publishToWordPress } from '@/ai/flows/publish-to-wordpress-flow';
import { getWebflowCollectionFields } from '@/ai/tools/get-webflow-collection-fields-tool';
import type { Blog } from '@/types/blog';
import type { Integration } from '@/types/integration';
import type { WebflowField } from '@/ai/types';
import { SavedBlogPostEditor } from '@/components/dashboard/saved-blog-editor';
import { Loader2, ArrowLeft, Trash2, FileUp, Share, Info, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose,
  } from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { createSlug } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';

export default function EditBlogPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const blogId = typeof params.blogId === 'string' ? params.blogId : '';
  const { currentUser } = useAuth();
  const [isDownloadingWord, setIsDownloadingWord] = useState(false);
  
  // Webflow state
  const [isWebflowPublishDialogOpen, setIsWebflowPublishDialogOpen] = useState(false);
  const [selectedWebflowIntegrationId, setSelectedWebflowIntegrationId] = useState<string>('');
  const [collectionId, setCollectionId] = useState('');
  const [webflowFields, setWebflowFields] = useState<WebflowField[]>([]);
  const [isFetchingFields, setIsFetchingFields] = useState(false);
  const [fieldMappings, setFieldMappings] = useState({
    content: '',
    metaTitle: '',
    metaDescription: '',
  });

  // WordPress state
  const [isWpPublishDialogOpen, setIsWpPublishDialogOpen] = useState(false);
  const [selectedWpIntegrationId, setSelectedWpIntegrationId] = useState<string>('');
  const [wpPostStatus, setWpPostStatus] = useState<'draft' | 'publish'>('draft');

  const { data: blog, isLoading, error } = useQuery<Blog | null, Error>({
    queryKey: ['blogPost', blogId],
    queryFn: () => getBlogPost(blogId),
    enabled: !!blogId && !!currentUser,
  });
  
  const { data: integrations } = useQuery<Integration[], Error>({
    queryKey: ['integrations', currentUser?.uid],
    queryFn: () => getIntegrations(currentUser!.uid),
    enabled: !!currentUser,
  });

  const { data: workspaces } = useQuery({
    queryKey: ['workspaces', currentUser?.uid],
    queryFn: () => currentUser?.uid ? getUserWorkspaces(currentUser.uid) : Promise.resolve([]),
    enabled: !!currentUser?.uid,
  });

  const webflowIntegrations = useMemo(() => integrations?.filter(i => i.provider === 'Webflow') || [], [integrations]);
  const wordpressIntegrations = useMemo(() => integrations?.filter(i => i.provider === 'WordPress') || [], [integrations]);
  const selectedWebflowIntegration = useMemo(() => webflowIntegrations.find(i => i.id === selectedWebflowIntegrationId), [webflowIntegrations, selectedWebflowIntegrationId]);

  const canEdit = useMemo(() => {
    if (!currentUser || !blog) return false;
    if (blog.userId === currentUser.uid) return true;
    if (blog.workspaceId && workspaces) {
        return workspaces.some(ws => ws.id === blog.workspaceId);
    }
    return false;
  }, [currentUser, blog, workspaces]);

  const contentHasImages = useMemo(() => {
    if (blog?.content) {
      return /<img[^>]*>/.test(blog.content);
    }
    return false;
  }, [blog?.content]);

  // Fetch Webflow fields when collectionId changes
  useEffect(() => {
    if (collectionId.trim() && selectedWebflowIntegration?.credentials.apiKey) {
      setIsFetchingFields(true);
      getWebflowCollectionFields({
        apiKey: selectedWebflowIntegration.credentials.apiKey,
        collectionId: collectionId.trim()
      })
      .then(result => {
        if (result.error) {
          toast({ title: 'Error fetching fields', description: result.error, variant: 'destructive' });
          setWebflowFields([]);
        } else {
          setWebflowFields(result.fields || []);
        }
      })
      .finally(() => setIsFetchingFields(false));
    } else {
      setWebflowFields([]);
    }
  }, [collectionId, selectedWebflowIntegration, toast]);

  const updateMutation = useMutation({
    mutationFn: (dataToUpdate: Partial<Pick<Blog, 'title' | 'content' | 'aiScore' | 'humanizationCount' | 'metaTitle' | 'metaDescription'>>) => 
      updateBlogPost(blogId, { ...dataToUpdate, writerName: blog?.writerName || currentUser?.displayName || 'Unknown' }),
    onSuccess: () => {
      toast({ title: 'Blog Updated', description: 'Your changes have been saved.' });
      queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
    },
    onError: (error: Error) => {
      toast({ title: 'Update Failed', description: error.message, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteBlogPost(blogId),
    onSuccess: () => {
      toast({ title: 'Blog Deleted', description: 'The blog post has been removed.' });
      queryClient.invalidateQueries({ queryKey: ['userBlogs', currentUser?.uid] });
      router.push('/dashboard/blogs');
    },
    onError: (error: Error) => {
      toast({ title: 'Delete Failed', description: error.message, variant: 'destructive' });
    }
  });

  const webflowPublishMutation = useMutation({
    mutationFn: () => {
      if (!blog || !selectedWebflowIntegration?.credentials.apiKey) throw new Error("Blog data or Webflow API key not available.");
      if (!fieldMappings.content) throw new Error("Main Content field mapping is required.");

      return publishToWebflow({
        apiKey: selectedWebflowIntegration.credentials.apiKey,
        collectionId,
        title: blog.title,
        slug: createSlug(blog.title),
        content: blog.content,
        fieldMappings: fieldMappings,
        blogMetaTitle: blog.metaTitle,
        blogMetaDescription: blog.metaDescription,
      });
    },
    onSuccess: (result) => {
      if (result.success) {
        toast({ title: 'Published to Webflow!', description: 'Your blog has been sent to Webflow as a draft.' });
        updateBlogPost(blogId, { status: 'Draft' });
        queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
        setIsWebflowPublishDialogOpen(false);
      } else {
        toast({
          title: 'Publish Failed',
          description: result.error || 'An unknown error occurred during publishing.',
          variant: 'destructive',
        });
      }
    },
    onError: (error: Error) => {
      toast({ title: 'Publish Failed', description: error.message, variant: 'destructive' });
    }
  });

  const wpPublishMutation = useMutation({
    mutationFn: () => {
      if (!currentUser || !blog) throw new Error("User or blog data not available.");
      
      const selectedWpIntegration = wordpressIntegrations.find(i => i.id === selectedWpIntegrationId);
      if (!selectedWpIntegration || !selectedWpIntegration.credentials.siteUrl || !selectedWpIntegration.credentials.username || !selectedWpIntegration.credentials.applicationPassword) {
        throw new Error("Selected WordPress integration not configured properly.");
      }

      return publishToWordPress({
        credentials: {
            siteUrl: selectedWpIntegration.credentials.siteUrl,
            username: selectedWpIntegration.credentials.username,
            applicationPassword: selectedWpIntegration.credentials.applicationPassword
        },
        title: blog.title,
        content: blog.content,
        status: wpPostStatus,
        excerpt: blog.metaDescription,
      });
    },
    onSuccess: (result) => {
      if (result.success) {
        toast({ title: 'Published to WordPress!', description: `Your blog has been sent to WordPress as a ${wpPostStatus}.` });
        updateBlogPost(blogId, { status: wpPostStatus === 'publish' ? 'Published' : 'Draft' });
        queryClient.invalidateQueries({ queryKey: ['blogPost', blogId] });
        setIsWpPublishDialogOpen(false);
      } else {
        toast({
          title: 'Publish Failed',
          description: result.error || 'An unknown error occurred during publishing.',
          variant: 'destructive',
        });
      }
    },
    onError: (error: Error) => {
      toast({ title: 'Publish Failed', description: error.message, variant: 'destructive' });
    },
  });

  const handleUpdateBlog = (dataToUpdate: Partial<Pick<Blog, 'title' | 'content' | 'metaTitle' | 'metaDescription'>>) => {
    if (!dataToUpdate.title?.trim()) {
      toast({ title: 'Title Required', description: 'Blog title cannot be empty.', variant: 'destructive' });
      return;
    }
    if (!dataToUpdate.content?.trim()) {
      toast({ title: 'Content Required', description: 'Blog content cannot be empty.', variant: 'destructive' });
      return;
    }
    updateMutation.mutate(dataToUpdate);
  };
  
  const handleDeleteBlog = () => {
    deleteMutation.mutate();
  };
  
  const handlePublishToWebflow = () => {
    webflowPublishMutation.mutate();
  };

  const handlePublishToWordPress = () => {
    wpPublishMutation.mutate();
  };

  const handleDownloadWord = () => {
    if (!blog) {
      toast({ title: 'Error', description: 'Blog data not available for download.', variant: 'destructive' });
      return;
    }
    setIsDownloadingWord(true);
    toast({ title: 'Preparing Download', description: 'Your Word document is being generated...' });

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

    const blob = new Blob(['\ufeff', staticHtml], { // Added BOM for UTF-8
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

    setIsDownloadingWord(false);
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
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 text-center">
        <p className="text-destructive">Error loading blog: {error.message}</p>
        <Button onClick={() => router.back()} className="mt-4">Go Back</Button>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 text-center">
        <p>Blog post not found.</p>
        <Button onClick={() => router.push('/dashboard/blogs')} className="mt-4">Go to My Blogs</Button>
      </div>
    );
  }

  if (!canEdit) {
     return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8 text-center">
        <p className="text-destructive">You are not authorized to edit this blog post.</p>
        <Button onClick={() => router.push('/dashboard/blogs')} className="mt-4">Go to My Blogs</Button>
      </div>
    );
  }


  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap gap-2 justify-between items-center">
        <Button variant="outline" onClick={() => router.push('/dashboard/blogs')}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Blogs
        </Button>
        <div className="flex flex-wrap gap-2">
           <Button variant="default" onClick={() => setIsWebflowPublishDialogOpen(true)} disabled={webflowIntegrations.length === 0}>
            <Share className="mr-2 h-4 w-4" />
            Publish to Webflow
          </Button>
          <Button variant="default" onClick={() => setIsWpPublishDialogOpen(true)} disabled={wordpressIntegrations.length === 0}>
            <Share className="mr-2 h-4 w-4" />
            Publish to WordPress
          </Button>
          <Button variant="outline" onClick={handleDownloadWord} disabled={isDownloadingWord || updateMutation.isPending}>
            {isDownloadingWord ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
            Download as Word
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" disabled={deleteMutation.isPending || updateMutation.isPending}>
                {deleteMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                Delete Blog
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete this blog post.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteBlog} disabled={deleteMutation.isPending}>
                  {deleteMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Continue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      {contentHasImages && (
        <Alert variant="destructive" className="mb-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Image Content Detected</AlertTitle>
            <AlertDescription>
                Please download images manually and proceed, we do not recommend publishing blogs with illustratioms directly because of Google's policy
            </AlertDescription>
        </Alert>
      )}
      <SavedBlogPostEditor blog={blog} onSave={handleUpdateBlog} isSaving={updateMutation.isPending} />

      {/* Webflow Dialog */}
      <Dialog open={isWebflowPublishDialogOpen} onOpenChange={setIsWebflowPublishDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Publish to Webflow</DialogTitle>
            <DialogDescription>
              Select your Webflow site and map the content fields.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
             <div className="space-y-2">
              <Label htmlFor="webflow-site-select">Webflow Site</Label>
              <Select onValueChange={setSelectedWebflowIntegrationId}>
                  <SelectTrigger><SelectValue placeholder="Select a Webflow site..." /></SelectTrigger>
                  <SelectContent>
                      {webflowIntegrations.map(integ => (
                          <SelectItem key={integ.id} value={integ.id}>
                              {integ.credentials.siteId || `Integration ${integ.id.substring(0,6)}`}
                          </SelectItem>
                      ))}
                  </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="collection-id">Collection ID</Label>
              <Input
                id="collection-id"
                placeholder="Enter your Webflow Collection ID"
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                disabled={!selectedWebflowIntegrationId}
              />
            </div>
            {isFetchingFields && <Loader2 className="animate-spin" />}
            {webflowFields.length > 0 && !isFetchingFields && (
              <>
                <div className="space-y-2">
                  <Label>Main Content (Rich Text)</Label>
                  <Select
                    onValueChange={(slug) => setFieldMappings(f => ({ ...f, content: slug }))}
                    value={fieldMappings.content}
                  >
                    <SelectTrigger><SelectValue placeholder="Select a field..." /></SelectTrigger>
                    <SelectContent>
                      {webflowFields
                        .filter(f => f.type === 'RichText')
                        .map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Meta Title (Plain Text)</Label>
                  <Select
                    onValueChange={(slug) => setFieldMappings(f => ({ ...f, metaTitle: slug }))}
                    value={fieldMappings.metaTitle}
                  >
                    <SelectTrigger><SelectValue placeholder="Select an optional field..." /></SelectTrigger>
                    <SelectContent>
                      {webflowFields
                        .filter(f => f.type === 'PlainText')
                        .map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Meta Description (Plain Text)</Label>
                  <Select
                    onValueChange={(slug) => setFieldMappings(f => ({ ...f, metaDescription: slug }))}
                    value={fieldMappings.metaDescription}
                  >
                    <SelectTrigger><SelectValue placeholder="Select an optional field..." /></SelectTrigger>
                    <SelectContent>
                      {webflowFields
                        .filter(f => f.type === 'PlainText')
                        .map(f => <SelectItem key={f.id} value={f.slug}>{f.displayName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">Cancel</Button>
            </DialogClose>
            <Button
              onClick={handlePublishToWebflow}
              disabled={webflowPublishMutation.isPending || isFetchingFields || !fieldMappings.content || !selectedWebflowIntegrationId}
            >
              {webflowPublishMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Publish Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* WordPress Dialog */}
      <Dialog open={isWpPublishDialogOpen} onOpenChange={setIsWpPublishDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Publish to WordPress</DialogTitle>
                <DialogDescription>
                    Select your WordPress site and choose the post status.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="wp-site-select">WordPress Site</Label>
                    <Select onValueChange={setSelectedWpIntegrationId}>
                        <SelectTrigger id="wp-site-select"><SelectValue placeholder="Select a WordPress site..." /></SelectTrigger>
                        <SelectContent>
                            {wordpressIntegrations.map(integ => (
                                <SelectItem key={integ.id} value={integ.id}>
                                    {integ.credentials.siteUrl || `Integration ${integ.id.substring(0,6)}`}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="wp-status">Post Status</Label>
                    <Select
                        value={wpPostStatus}
                        onValueChange={(value: 'draft' | 'publish') => setWpPostStatus(value)}
                    >
                        <SelectTrigger id="wp-status">
                            <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="publish">Publish</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="secondary">Cancel</Button>
                </DialogClose>
                <Button onClick={handlePublishToWordPress} disabled={wpPublishMutation.isPending || !selectedWpIntegrationId}>
                    {wpPublishMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Publish Now
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
      
    </div>
  );
}