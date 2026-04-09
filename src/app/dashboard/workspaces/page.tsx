'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getUserWorkspaces, addWorkspace, deleteWorkspace } from '@/lib/firebase/firestoreService';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Plus, LayoutGrid, Trash2, ArrowRight, AlertCircle, Share2, Copy } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import Link from 'next/link';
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
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function WorkspacesPage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');

  const { data: workspaces, isLoading, error } = useQuery({
    queryKey: ['workspaces', currentUser?.uid],
    queryFn: () => {
      if (!currentUser?.uid) return Promise.resolve([]);
      return getUserWorkspaces(currentUser.uid);
    },
    enabled: !!currentUser,
  });

  const createMutation = useMutation({
    mutationFn: (name: string) => addWorkspace({ userId: currentUser!.uid, name }),
    onSuccess: () => {
      toast({ title: 'Workspace Created', description: 'Your new workspace is ready.' });
      queryClient.invalidateQueries({ queryKey: ['workspaces', currentUser?.uid] });
      setIsCreateDialogOpen(false);
      setNewWorkspaceName('');
    },
    onError: (error: Error) => {
      toast({ title: 'Creation Failed', description: error.message, variant: 'destructive' });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteWorkspace(id),
    onSuccess: () => {
      toast({ title: 'Workspace Deleted' });
      queryClient.invalidateQueries({ queryKey: ['workspaces', currentUser?.uid] });
    }
  });

  const handleCopyInviteLink = (wsId: string) => {
    const inviteUrl = `${window.location.origin}/dashboard/workspaces/invite/${wsId}`;
    navigator.clipboard.writeText(inviteUrl);
    toast({ title: 'Invite Link Copied!', description: 'Share this link with anyone to add them to your workspace.' });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error loading workspaces</AlertTitle>
          <AlertDescription>
            {(error as Error).message || 'Failed to fetch workspaces from the database.'}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 md:px-6">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold">Workspaces</h1>
          <p className="text-muted-foreground">Manage your blog production pipelines and collaborate.</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Create Workspace
        </Button>
      </div>

      {workspaces && workspaces.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workspaces.map((ws) => (
            <Card key={ws.id} className="hover:shadow-lg transition-shadow flex flex-col">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LayoutGrid className="h-5 w-5 text-primary" />
                  {ws.name}
                </CardTitle>
                <CardDescription>Created on {format(ws.createdAt, 'PPP')}</CardDescription>
              </CardHeader>
              <CardContent className="flex-grow">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Share2 className="h-4 w-4" />
                    <span>{ws.participants?.length || 1} participant(s)</span>
                </div>
              </CardContent>
              <CardFooter className="flex flex-wrap justify-between gap-2 border-t pt-4">
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleCopyInviteLink(ws.id)}>
                        <Copy className="mr-2 h-4 w-4" /> Invite
                    </Button>
                    <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="sm" className="text-destructive">
                        <Trash2 className="h-4 w-4" />
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                        <AlertDialogTitle>Delete Workspace?</AlertDialogTitle>
                        <AlertDialogDescription>This will permanently remove the workspace. Blogs inside will remain in "My Blogs" but won't be assigned to this workspace anymore.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteMutation.mutate(ws.id)}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                    </AlertDialog>
                </div>
                <Button asChild variant="default" size="sm">
                  <Link href={`/dashboard/workspaces/${ws.id}`}>
                    Enter Board <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 border-2 border-dashed rounded-xl">
          <LayoutGrid className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold">No Workspaces Yet</h2>
          <p className="text-muted-foreground mb-6">Create a workspace to start organizing your content flow.</p>
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Create Your First Workspace
          </Button>
        </div>
      )}

      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Workspace</DialogTitle>
            <DialogDescription>Enter a name for your new production pipeline.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="ws-name">Workspace Name</Label>
            <Input 
              id="ws-name" 
              placeholder="e.g., Marketing Blog Q1" 
              value={newWorkspaceName} 
              onChange={(e) => setNewWorkspaceName(e.target.value)}
              className="mt-2"
            />
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button 
              onClick={() => createMutation.mutate(newWorkspaceName)} 
              disabled={!newWorkspaceName.trim() || createMutation.isPending}
            >
              {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Workspace
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
