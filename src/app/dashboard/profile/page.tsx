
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
import { validateLicenseKey } from '@/ai/flows/validate-license-key';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, User, Save, Edit, Link as LinkIcon, FileText, CheckCircle, ShieldCheck } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import type { UserProfile } from '@/types/user';
import type { Blog } from '@/types/blog';
import type { Integration } from '@/types/integration';

export default function ProfilePage() {
  const { currentUser, updateUserDisplayName, sendPasswordReset } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);


  const { data: profile, isLoading: isLoadingProfile } = useQuery<UserProfile | null, Error>({
    queryKey: ['userProfile', currentUser?.uid],
    queryFn: () => getUserProfile(currentUser!.uid),
    enabled: !!currentUser,
    onSuccess: (data) => {
      if (data) {
        setName(data.name || currentUser?.displayName || '');
        setLicenseKey(data.licenseKey || '');
      } else {
        setName(currentUser?.displayName || '');
      }
    },
  });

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
        setIsEditingName(false);
      }
      toast({ title: 'Profile Updated', description: 'Your changes have been saved.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Update Failed', description: error.message, variant: 'destructive' });
    },
  });

  const claimLicenseMutation = useMutation({
    mutationFn: (key: string) => {
        if (!currentUser) throw new Error('User not authenticated.');
        return validateLicenseKey({ userId: currentUser.uid, licenseKey: key });
    },
    onSuccess: async (result, key) => {
        if (result.success && result.planId) {
            toast({ title: "License key verified!", description: `Activating your ${result.planId} plan...` });
            // Now, update the user's profile since the key is valid.
            await updateProfileMutation.mutateAsync({ 
                licenseKey: key, 
                isPaid: true,
                planId: result.planId,
            });
        } else {
            toast({ title: "Activation Failed", description: result.error || 'Invalid license key.', variant: 'destructive' });
        }
    },
    onError: (error: Error) => {
        toast({ title: "Activation Failed", description: error.message, variant: 'destructive' });
    }
  });


  const handleSaveName = () => {
    if (name.trim() !== (profile?.name || currentUser?.displayName)) {
      updateProfileMutation.mutate({ name: name.trim() });
    } else {
      setIsEditingName(false);
    }
  };

  const handleSaveLicense = () => {
    if (licenseKey.trim()) {
        claimLicenseMutation.mutate(licenseKey.trim());
    } else {
        toast({ title: 'No License Key', description: 'Please enter a key to activate.', variant: 'destructive'});
    }
  };

  const handlePasswordReset = async () => {
    if (!currentUser?.email) {
      toast({ title: 'Error', description: 'No email address found for your account.', variant: 'destructive' });
      return;
    }
    setIsSendingReset(true);
    try {
      await sendPasswordReset(currentUser.email);
      toast({
        title: 'Password Reset Email Sent',
        description: 'Please check your inbox for instructions to reset your password.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to send password reset email.',
        variant: 'destructive',
      });
    } finally {
      setIsSendingReset(false);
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
              
              {!isEditingName ? (
                <div className="flex items-center gap-2 mt-4">
                  <CardTitle className="text-2xl">{name || 'New User'}</CardTitle>
                  <Button variant="ghost" size="icon" onClick={() => setIsEditingName(true)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2 mt-4">
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your Name" />
                  <Button size="icon" onClick={handleSaveName} disabled={updateProfileMutation.isPending}>
                    {updateProfileMutation.isPending && updateProfileMutation.variables?.name ? <Loader2 className="animate-spin" /> : <Save />}
                  </Button>
                </div>
              )}

              <CardDescription>{currentUser?.email}</CardDescription>
            </CardHeader>
            <CardContent className="text-center">
                <Button variant="outline" className="w-full" onClick={handlePasswordReset} disabled={isSendingReset}>
                    {isSendingReset ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <LinkIcon className="mr-2 h-4 w-4"/>}
                    Change Password
                </Button>
            </CardContent>
          </Card>
        </div>

        {/* Stats and License */}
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
                    <CardTitle>License Key</CardTitle>
                    <CardDescription>
                        {profile?.isPaid 
                            ? "Your lifetime premium license is active." 
                            : "Enter your license key to unlock premium features."}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {profile?.isPaid ? (
                        <div className="flex items-center justify-center p-4 rounded-lg bg-green-500/10 text-green-500 border border-green-500/20">
                            <ShieldCheck className="mr-3 h-6 w-6"/>
                            <span className="font-semibold">{profile.planId === 'pro' ? 'Pro' : 'Standard'} Plan Active</span>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2">
                            <Input 
                            placeholder="Enter your license key" 
                            value={licenseKey} 
                            onChange={(e) => setLicenseKey(e.target.value)}
                            />
                            <Button onClick={handleSaveLicense} disabled={claimLicenseMutation.isPending || updateProfileMutation.isPending}>
                                {claimLicenseMutation.isPending || (updateProfileMutation.isPending && updateProfileMutation.variables?.licenseKey) ? <Loader2 className="animate-spin" /> : <Save />}
                                <span className="hidden sm:inline ml-2">Activate</span>
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
      </div>
    </div>
  );
}
