
'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import {
  getUserProfile,
  updateUserProfile,
  getUserBlogPosts,
  getIntegrations,
} from '@/lib/firebase/firestoreService';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, User, Save, Edit, Link as LinkIcon, FileText, CheckCircle, ShieldCheck, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import type { UserProfile } from '@/types/user';
import type { Blog } from '@/types/blog';
import type { Integration } from '@/types/integration';
import Link from 'next/link';
import { format } from 'date-fns';
import { PRO_USERS } from '@/lib/constants';

export default function ProfilePage() {
  const { currentUser, updateUserDisplayName } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [editingName, setEditingName] = useState(false);

  const { data: profile, isLoading: isLoadingProfile } = useQuery<UserProfile | null, Error>({
    queryKey: ['userProfile', currentUser?.uid],
    queryFn: () => getUserProfile(currentUser!.uid),
    enabled: !!currentUser,
  });

  useEffect(() => {
    if (profile) {
      setName(profile.name || currentUser?.displayName || '');
    } else if (currentUser) {
      setName(currentUser.displayName || '');
    }
  }, [profile, currentUser]);

  const { data: blogs, isLoading: isLoadingBlogs } = useQuery<Blog[], Error>({
    queryKey: ['userBlogs', currentUser?.uid],
    queryFn: () => getUserBlogPosts(currentUser!.uid),
    enabled: !!currentUser,
  });

  const { data: integrations, isLoading: isLoadingIntegrations } = useQuery<Integration[], Error>({
    queryKey: ['integrations', currentUser?.uid],
    queryFn: () => getIntegrations(currentUser!.uid),
    enabled: !!currentUser,
  });

  const updateProfileMutation = useMutation({
    mutationFn: (data: Partial<UserProfile>) => {
      if (!currentUser) throw new Error('User not authenticated');
      return updateUserProfile(currentUser.uid, data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['userProfile', currentUser?.uid] });
      if (variables.name) {
        updateUserDisplayName(variables.name);
        setEditingName(false);
      }
      toast({ title: 'Profile Updated', description: 'Your changes have been saved.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Update Failed', description: error.message, variant: 'destructive' });
    },
  });

  const handleSaveName = () => {
    if (name.trim() !== (profile?.name || currentUser?.displayName)) {
      updateProfileMutation.mutate({ name: name.trim() });
    } else {
      setEditingName(false);
    }
  };

  const isLoading = isLoadingProfile || isLoadingBlogs || isLoadingIntegrations;
  
  if (isLoading) {
    return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-1">
            <CardHeader className="items-center">
              <Skeleton className="h-24 w-24 rounded-full" />
              <Skeleton className="h-6 w-40 mt-4" />
              <Skeleton className="h-4 w-52" />
            </CardHeader>
            <CardContent className="text-center">
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader>
              <Skeleton className="h-8 w-1/2" />
            </CardHeader>
            <CardContent className="space-y-6">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const isProUserByEmail = PRO_USERS.includes(currentUser?.email?.toLowerCase() || '');
  const isProTrial = profile?.trialStatus === 'free_trial' || profile?.trialStatus === 'pro';
  const isStandardTrial = profile?.trialStatus === 'standard';
  const isTrialActive = isProTrial || isStandardTrial;
  
  const getPlanBadge = () => {
    if (profile?.lifetimeTier) {
      const tierName = profile.lifetimeTier.replace('lifetimeTier', 'AppSumo Tier ');
      return <Badge className="bg-gradient-electric-sapphire text-white shadow-lg">{tierName}</Badge>;
    }

    const isPro = profile?.planId === 'pro' || isProUserByEmail || isProTrial;
    
    if (isPro) {
      return <Badge className="bg-gradient-electric-sapphire text-white shadow-lg">
        {isProTrial ? 'Free Trial (Pro Access)' : 'Pro Plan'}
      </Badge>;
    }

    if (profile?.planId === 'standard' || isStandardTrial) {
        return <Badge variant="secondary">{isStandardTrial ? 'Free Trial (Standard Access)' : 'Standard Plan'}</Badge>;
    }

    return <Badge variant="outline">Free Plan</Badge>;
  }

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="md:col-span-1">
          <Card>
            <CardHeader className="items-center text-center">
              <div className="relative">
                <User className="w-24 h-24 text-muted-foreground p-4 bg-muted rounded-full"/>
              </div>
              
              {!editingName ? (
                <div className="flex items-center gap-2 mt-4">
                  <CardTitle className="text-2xl">{name || 'New User'}</CardTitle>
                  <Button variant="ghost" size="icon" onClick={() => setEditingName(true)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2 mt-4">
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your Name" />
                  <Button size="icon" onClick={handleSaveName} disabled={updateProfileMutation.isPending && !!updateProfileMutation.variables?.name}>
                    {updateProfileMutation.isPending && updateProfileMutation.variables?.name ? <Loader2 className="animate-spin" /> : <Save />}
                  </Button>
                </div>
              )}

              <CardDescription>{currentUser?.email}</CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button asChild variant="outline" className="w-full">
                  <Link href="/change-password">
                      <LinkIcon className="mr-2 h-4 w-4"/>
                      Change Password
                  </Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Stats and Settings */}
        <div className="md:col-span-2 space-y-8">
            <Card>
                <CardHeader>
                    <CardTitle>User Stats</CardTitle>
                    <CardDescription>Your activity and integrations.</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="p-4 bg-muted rounded-lg text-center">
                        <FileText className="h-8 w-8 mx-auto text-primary mb-2"/>
                        <p className="text-3xl font-bold">{blogs?.length || 0}</p>
                        <p className="text-sm text-muted-foreground">Blogs Written</p>
                    </div>
                     <div className="p-4 bg-muted rounded-lg text-center">
                        <LinkIcon className="h-8 w-8 mx-auto text-primary mb-2"/>
                        <p className="text-3xl font-bold">{integrations?.length || 0}</p>
                        <p className="text-sm text-muted-foreground">Integrations</p>
                        <div className="flex justify-center gap-2 mt-2">
                            {integrations?.map(integ => (
                                <Badge key={integ.id} variant="secondary">{integ.provider}</Badge>
                            ))}
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>License & Plan</CardTitle>
                    <CardDescription>
                        View your current subscription plan.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                     <div className="flex flex-col items-center justify-center p-6 rounded-lg bg-muted border gap-4 text-center">
                        <div className="flex items-center gap-2">
                            <span className="font-semibold text-lg">Current Plan:</span>
                            {getPlanBadge()}
                        </div>
                        
                        {isTrialActive && profile?.trialEndDate && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
                                <Clock className="h-4 w-4" />
                                <span>Your trial access expires on {format(profile.trialEndDate, 'PPP')}</span>
                            </div>
                        )}

                        {profile?.trialStatus === 'trial_expired' && !profile.isPaid && !isProUserByEmail && (
                             <div className="text-sm text-destructive font-medium">
                                Your free trial has expired. Upgrade to continue using Pro features.
                             </div>
                        )}
                     </div>
                </CardContent>
                {!profile?.isPaid && !isProUserByEmail && !profile?.lifetimeTier && (
                    <CardFooter className="justify-center">
                        <Button asChild className="cta-button">
                            <Link href="/dashboard/upgrade">Upgrade Your Plan</Link>
                        </Button>
                    </CardFooter>
                )}
            </Card>
        </div>
      </div>
    </div>
  );
}
