'use client';

import React, { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getWorkspace, joinWorkspace } from '@/lib/firebase/firestoreService';
import { Loader2, UserPlus, CheckCircle2, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

export default function WorkspaceInvitePage() {
  const { workspaceId } = useParams() as { workspaceId: string };
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const { data: workspace, isLoading: isLoadingWorkspace, error: workspaceError } = useQuery({
    queryKey: ['workspace-invite', workspaceId],
    queryFn: () => getWorkspace(workspaceId),
    enabled: !!workspaceId,
  });

  const joinMutation = useMutation({
    mutationFn: () => {
      if (!currentUser || !workspaceId) throw new Error("Authentication required.");
      return joinWorkspace(workspaceId, currentUser.uid);
    },
    onSuccess: () => {
      toast({ title: "Joined Workspace!", description: `You are now a participant of ${workspace?.name}.` });
      router.replace(`/dashboard/workspaces/${workspaceId}`);
    },
    onError: (error: Error) => {
      toast({ title: "Failed to join", description: error.message, variant: "destructive" });
    }
  });

  useEffect(() => {
    if (!authLoading && !currentUser) {
      toast({ title: "Login Required", description: "Please log in to accept this invitation." });
      router.push(`/login?redirect=/dashboard/workspaces/invite/${workspaceId}`);
    }
  }, [currentUser, authLoading, router, workspaceId, toast]);

  if (authLoading || isLoadingWorkspace) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (workspaceError || !workspace) {
    return (
      <div className="container mx-auto py-20 px-4 flex justify-center">
        <Card className="max-w-md w-full border-destructive/20">
          <CardHeader className="text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <CardTitle>Invitation Invalid</CardTitle>
            <CardDescription>This workspace invitation is no longer valid or you don't have permission to see it.</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" className="w-full" onClick={() => router.push('/dashboard/workspaces')}>Back to Workspaces</Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const isAlreadyParticipant = workspace.participants?.includes(currentUser?.uid || '');

  if (isAlreadyParticipant) {
    return (
      <div className="container mx-auto py-20 px-4 flex justify-center">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <CardTitle>Already a Participant</CardTitle>
            <CardDescription>You are already a member of "{workspace.name}".</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button className="w-full" onClick={() => router.push(`/dashboard/workspaces/${workspaceId}`)}>Go to Workspace</Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-20 px-4 flex justify-center">
      <Card className="max-w-md w-full shadow-2xl">
        <CardHeader className="text-center">
          <UserPlus className="h-12 w-12 text-primary mx-auto mb-4" />
          <CardTitle className="text-2xl">You're Invited!</CardTitle>
          <CardDescription>
            You have been invited to join the workspace:
            <span className="block mt-2 text-lg font-bold text-foreground">"{workspace.name}"</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center text-sm text-muted-foreground">
          Accepting this invitation will give you access to view and manage blogs on this production board.
        </CardContent>
        <CardFooter className="flex flex-col gap-2">
          <Button 
            className="w-full text-lg h-12 cta-button" 
            onClick={() => joinMutation.mutate()}
            disabled={joinMutation.isPending}
          >
            {joinMutation.isPending ? <Loader2 className="mr-2 animate-spin" /> : "Accept Invitation"}
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => router.push('/dashboard/workspaces')}>Not now</Button>
        </CardFooter>
      </Card>
    </div>
  );
}
