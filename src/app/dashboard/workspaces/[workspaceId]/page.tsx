'use client';

import React, { useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getWorkspace, getWorkspaceBlogs, updateBlogPost } from '@/lib/firebase/firestoreService';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, ArrowLeft, MoreVertical, CheckCircle2, XCircle, Clock, Send, Edit3, User as UserIcon } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';

type Status = 'Declined' | 'In Review' | 'Approved' | 'Published';

const columns: Status[] = ['Declined', 'In Review', 'Approved', 'Published'];

export default function WorkspaceKanbanPage() {
  const { workspaceId } = useParams() as { workspaceId: string };
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const router = useRouter();

  const { data: workspace, isLoading: isLoadingWs } = useQuery({
    queryKey: ['workspace', workspaceId],
    queryFn: () => getWorkspace(workspaceId),
    enabled: !!workspaceId,
  });

  const { data: blogs, isLoading: isLoadingBlogs } = useQuery({
    queryKey: ['workspaceBlogs', workspaceId],
    queryFn: () => getWorkspaceBlogs(workspaceId),
    enabled: !!workspaceId,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ blogId, status }: { blogId: string; status: Status }) => 
      updateBlogPost(blogId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', workspaceId] });
      toast({ title: 'Status Updated' });
    }
  });

  const categorizedBlogs = useMemo(() => {
    const map: Record<Status, typeof blogs> = {
      'Declined': [],
      'In Review': [],
      'Approved': [],
      'Published': [],
    };
    blogs?.forEach(b => {
      const s = (b.status as Status) || 'In Review';
      if (map[s]) map[s]!.push(b);
      else map['In Review']!.push(b); // fallback
    });
    return map;
  }, [blogs]);

  if (isLoadingWs || isLoadingBlogs) {
    return <div className="flex justify-center items-center min-h-screen"><Loader2 className="animate-spin" /></div>;
  }

  if (!workspace) return <div className="p-8 text-center">Workspace not found.</div>;

  return (
    <div className="h-[calc(100vh-60px)] flex flex-col">
      <div className="p-6 border-b bg-white flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild><Link href="/dashboard/workspaces"><ArrowLeft /></Link></Button>
          <h1 className="text-2xl font-bold">{workspace.name}</h1>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto p-6 bg-slate-50/50">
        <div className="flex gap-6 h-full min-w-max">
          {columns.map(col => (
            <div key={col} className="w-80 flex flex-col gap-4">
              <div className="flex items-center justify-between px-2">
                <h3 className="font-bold text-sidebar-background flex items-center gap-2">
                  {col}
                  <Badge variant="secondary" className="rounded-full">{categorizedBlogs[col]?.length || 0}</Badge>
                </h3>
              </div>
              
              <ScrollArea className="flex-1 rounded-xl bg-slate-100/50 p-2 border border-slate-200">
                <div className="space-y-3">
                  {categorizedBlogs[col]?.map(blog => (
                    <Card key={blog.id} className="shadow-sm border-slate-200 group hover:border-primary/50 transition-all cursor-pointer flex flex-col overflow-hidden">
                      <Link href={`/dashboard/blogs/${blog.id}`} className="flex-grow">
                        <CardHeader className="p-4 pb-2">
                          <CardTitle className="text-sm line-clamp-2 leading-tight group-hover:text-primary transition-colors">{blog.title}</CardTitle>
                        </CardHeader>
                        <CardContent className="p-4 pt-0">
                          <div className="flex flex-wrap gap-1 mt-2">
                            {blog.primaryKeyword && (
                              <Badge variant="outline" className="text-[10px] py-0 font-medium">{blog.primaryKeyword}</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mt-3 pt-2 border-t">
                              <UserIcon className="h-3 w-3" />
                              <span className="font-medium">Written by: {blog.writerName || 'Team Member'}</span>
                          </div>
                        </CardContent>
                      </Link>
                      
                      <CardFooter className="p-2 pt-0 flex justify-between gap-1 border-t bg-muted/5 mt-auto">
                        <div className="flex gap-1">
                          {col !== 'Published' && (
                            <SelectStatus blogId={blog.id} currentStatus={col} onUpdate={(s) => updateStatusMutation.mutate({ blogId: blog.id, status: s })} />
                          )}
                        </div>
                        {col === 'Approved' && (
                          <Button 
                            size="sm" 
                            className="h-7 text-xs px-2 bg-green-600 hover:bg-green-700 text-white"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              updateStatusMutation.mutate({ blogId: blog.id, status: 'Published' });
                            }}
                          >
                            <Send className="h-3 w-3 mr-1" /> Publish
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" asChild>
                          <Link href={`/dashboard/blogs/${blog.id}`} onClick={(e) => e.stopPropagation()}>
                            <Edit3 className="h-3 w-3 text-muted-foreground hover:text-primary" />
                          </Link>
                        </Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SelectStatus({ blogId, currentStatus, onUpdate }: { blogId: string, currentStatus: Status, onUpdate: (s: Status) => void }) {
  return (
    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
      {columns.filter(c => c !== currentStatus && c !== 'Published').map(c => (
        <Button key={c} variant="ghost" size="sm" className="h-7 text-[10px] px-1.5 hover:bg-primary/10 hover:text-primary transition-colors" onClick={() => onUpdate(c)}>
          Move to {c === 'Declined' ? 'Declined' : c === 'In Review' ? 'Review' : 'Approved'}
        </Button>
      ))}
    </div>
  );
}
