
'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { PlusCircle, Share2, Trash2, Loader2, Link as LinkIcon, Edit, Lock } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { addIntegration, getIntegrations, deleteIntegration, updateIntegration, type Integration, getIsSubscribed } from '@/lib/firebase/firestoreService';
import { verifyWebflowCredentials } from '@/ai/flows/verify-webflow-credentials';
import { verifyWordPressCredentials } from '@/ai/flows/verify-wordpress-credentials';
import { verifyWixCredentials } from '@/ai/flows/verify-wix-credentials';
import type { VerifyWebflowCredentialsOutput, VerifyWordPressCredentialsOutput, VerifyWixCredentialsOutput } from '@/ai/types';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

const integrationPlatforms = [
  {
    name: 'Webflow',
    logo: '/webflow-logo.svg',
    description: 'Connect your Webflow account to publish blogs directly to your CMS collections.',
  },
  {
    name: 'WordPress',
    logo: '/wordpress-logo.svg',
    description: 'Connect your WordPress site to publish blogs directly as new posts.',
  },
  {
    name: 'Wix',
    logo: '/wix-logo.svg',
    description: 'Connect your Wix site to publish blogs directly to your Wix CMS.',
  }
];

export default function IntegrationsPage() {
    const { currentUser } = useAuth();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);
    const [editingIntegration, setEditingIntegration] = useState<Integration | null>(null);

    // Webflow credentials
    const [apiKey, setApiKey] = useState('');
    const [siteId, setSiteId] = useState('');

    // WordPress credentials
    const [wpSiteUrl, setWpSiteUrl] = useState('');
    const [wpUsername, setWpUsername] = useState('');
    const [wpAppPassword, setWpAppPassword] = useState('');
    
    // Wix credentials
    const [wixApiKey, setWixApiKey] = useState('');
    const [wixCollectionId, setWixCollectionId] = useState('');

    const { data: integrations, isLoading, error } = useQuery<Integration[], Error>({
        queryKey: ['integrations', currentUser?.uid],
        queryFn: () => {
            if (!currentUser?.uid) return Promise.resolve([]);
            return getIntegrations(currentUser.uid);
        },
        enabled: !!currentUser,
    });
    
    const resetForm = () => {
        setApiKey('');
        setSiteId('');
        setWpSiteUrl('');
        setWpUsername('');
        setWpAppPassword('');
        setWixApiKey('');
        setWixCollectionId('');
        setSelectedPlatform(null);
        setEditingIntegration(null);
    };

    const addIntegrationMutation = useMutation({
        mutationFn: (newIntegration: Omit<Integration, 'id' | 'createdAt'>) => addIntegration(newIntegration),
        onSuccess: () => {
            toast({ title: 'Integration Connected!', description: `${selectedPlatform} has been successfully connected.` });
            queryClient.invalidateQueries({ queryKey: ['integrations', currentUser?.uid] });
            setIsDialogOpen(false);
            resetForm();
        },
        onError: (error: Error) => {
            toast({ title: 'Connection Failed', description: error.message, variant: 'destructive' });
        }
    });

    const updateIntegrationMutation = useMutation({
        mutationFn: (data: { integrationId: string; credentials: Integration['credentials'] }) =>
            updateIntegration(data.integrationId, data.credentials),
        onSuccess: () => {
            toast({ title: 'Integration Updated!', description: 'Your connection details have been saved.' });
            queryClient.invalidateQueries({ queryKey: ['integrations', currentUser?.uid] });
            setIsDialogOpen(false);
            resetForm();
        },
        onError: (error: Error) => {
            toast({ title: 'Update Failed', description: error.message, variant: 'destructive' });
        },
    });

    const deleteIntegrationMutation = useMutation({
        mutationFn: (integrationId: string) => deleteIntegration(integrationId),
        onSuccess: () => {
            toast({ title: 'Integration Disconnected', description: 'The connection has been removed.' });
            queryClient.invalidateQueries({ queryKey: ['integrations', currentUser?.uid] });
        },
        onError: (error: Error) => {
            toast({ title: 'Disconnection Failed', description: error.message, variant: 'destructive' });
        }
    });
    
    const webflowVerificationMutation = useMutation({
        mutationFn: (apiKey: string): Promise<VerifyWebflowCredentialsOutput> => verifyWebflowCredentials({ apiKey }),
    });

    const wordpressVerificationMutation = useMutation({
        mutationFn: (creds: { siteUrl: string; username: string; applicationPassword: string }): Promise<VerifyWordPressCredentialsOutput> => verifyWordPressCredentials(creds),
    });

    const wixVerificationMutation = useMutation({
        mutationFn: (apiKey: string): Promise<VerifyWixCredentialsOutput> => verifyWixCredentials({ apiKey }),
    });

    const handleConnectClick = (platformName: string) => {
        setSelectedPlatform(platformName);
        setIsDialogOpen(true);
    };

    const handleEditClick = (integration: Integration) => {
        setEditingIntegration(integration);
        setSelectedPlatform(integration.provider);
        if (integration.provider === 'Webflow') {
            setApiKey(integration.credentials.apiKey || '');
            setSiteId(integration.credentials.siteId || '');
        } else if (integration.provider === 'WordPress') {
            setWpSiteUrl(integration.credentials.siteUrl || '');
            setWpUsername(integration.credentials.username || '');
            setWpAppPassword(integration.credentials.applicationPassword || '');
        } else if (integration.provider === 'Wix') {
            setWixApiKey(integration.credentials.apiKey || '');
            setWixCollectionId(integration.credentials.collectionId || '');
        }
        setIsDialogOpen(true);
    };

    const handleSaveConnection = async () => {
        if (!currentUser || !selectedPlatform) return;

        if (selectedPlatform === 'Wix') {
            if (!wixApiKey.trim() || !wixCollectionId.trim()) {
                toast({ title: 'Missing Information', description: 'Please provide both a Wix API Key and a Collection ID.', variant: 'destructive' });
                return;
            }
            try {
                const verificationResult = await wixVerificationMutation.mutateAsync(wixApiKey);
                if (!verificationResult.success) {
                    toast({ title: 'Verification Failed', description: verificationResult.error || 'The credentials could not be verified.', variant: 'destructive' });
                    return;
                }
                toast({ title: "Verification Successful!", description: "Saving your Wix connection..." });
                const credentials = { apiKey: wixApiKey, collectionId: wixCollectionId };
                if (editingIntegration) {
                    updateIntegrationMutation.mutate({ integrationId: editingIntegration.id, credentials });
                } else {
                    addIntegrationMutation.mutate({ userId: currentUser.uid, provider: 'Wix', credentials });
                }
            } catch (error: any) {
                toast({ title: 'An Error Occurred', description: error.message || 'Something went wrong during verification.', variant: 'destructive' });
            }
        } else if (selectedPlatform === 'Webflow') {
            if (!apiKey.trim() || !siteId.trim()) {
                toast({ title: 'Missing Information', description: 'Please provide both an API Key and a Site ID.', variant: 'destructive' });
                return;
            }

            try {
                const verificationResult = await webflowVerificationMutation.mutateAsync(apiKey);
                if (!verificationResult.success) {
                    toast({ title: 'Verification Failed', description: verificationResult.error || 'The credentials could not be verified.', variant: 'destructive' });
                    return;
                }
                
                toast({ title: "Verification Successful!", description: "Saving your connection..." });
                const credentials = { apiKey, siteId };

                if (editingIntegration) {
                    updateIntegrationMutation.mutate({ integrationId: editingIntegration.id, credentials });
                } else {
                    addIntegrationMutation.mutate({ userId: currentUser.uid, provider: 'Webflow', credentials });
                }
            } catch (error: any) {
                toast({ title: 'An Error Occurred', description: error.message || 'Something went wrong during verification.', variant: 'destructive' });
            }
        } else if (selectedPlatform === 'WordPress') {
            if (!wpSiteUrl.trim() || !wpUsername.trim() || !wpAppPassword.trim()) {
                toast({ title: 'Missing Information', description: 'Please provide Site URL, Username, and Application Password.', variant: 'destructive' });
                return;
            }

            // Ensure the URL has a protocol
            let formattedSiteUrl = wpSiteUrl.trim();
            if (!/^https?:\/\//i.test(formattedSiteUrl)) {
                formattedSiteUrl = 'https://' + formattedSiteUrl;
            }


            try {
                const verificationResult = await wordpressVerificationMutation.mutateAsync({ siteUrl: formattedSiteUrl, username: wpUsername, applicationPassword: wpAppPassword });
                if (!verificationResult.success) {
                    toast({ title: 'Verification Failed', description: verificationResult.error || 'The credentials could not be verified.', variant: 'destructive' });
                    return;
                }

                toast({ title: "Verification Successful!", description: "Saving your WordPress connection..." });
                const credentials = { siteUrl: formattedSiteUrl, username: wpUsername, applicationPassword: wpAppPassword };

                if (editingIntegration) {
                    updateIntegrationMutation.mutate({ integrationId: editingIntegration.id, credentials });
                } else {
                    addIntegrationMutation.mutate({ userId: currentUser.uid, provider: 'WordPress', credentials });
                }
            } catch (error: any) {
                toast({ title: 'An Error Occurred', description: error.message || 'Something went wrong during verification.', variant: 'destructive' });
            }
        }
    };

    const isMutationPending = addIntegrationMutation.isPending || updateIntegrationMutation.isPending || webflowVerificationMutation.isPending || wordpressVerificationMutation.isPending || wixVerificationMutation.isPending;
    
    const renderSkeleton = () => (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[...Array(2)].map((_, i) => (
                <Card key={i} className="shadow-lg">
                    <CardHeader className="flex flex-row items-center gap-4">
                        <Skeleton className="h-12 w-12 rounded-full" />
                        <div className="flex-1">
                            <Skeleton className="h-6 w-1/2" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <Skeleton className="h-4 w-full mb-2" />
                        <Skeleton className="h-4 w-5/6" />
                    </CardContent>
                    <CardFooter>
                        <Skeleton className="h-10 w-32" />
                    </CardFooter>
                </Card>
            ))}
        </div>
    );

  return (
      <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
        <div className="flex justify-between items-center mb-8">
            <h1 className="text-3xl font-bold flex items-center gap-3"><Share2 className="w-8 h-8" /> CMS Integrations</h1>
        </div>

        {isLoading ? renderSkeleton() : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {integrationPlatforms.map(platform => {
                    const connectionDetails = integrations?.find(integ => integ.provider === platform.name);
                    const isConnected = !!connectionDetails;

                    return (
                        <Card key={platform.name} className="shadow-lg flex flex-col">
                            <CardHeader className="flex flex-row items-center gap-4">
                                <div className="flex-1">
                                    <CardTitle className="text-2xl">{platform.name}</CardTitle>
                                </div>
                            </CardHeader>
                            <CardContent className="flex-grow">
                                <p className="text-muted-foreground">{platform.description}</p>
                            </CardContent>
                            <CardFooter>
                            {isConnected ? (
                                <div className="w-full">
                                    <Badge variant="default" className="mb-4 bg-green-600">Connected</Badge>
                                    <div className="flex gap-2">
                                        <Button variant="outline" onClick={() => handleEditClick(connectionDetails)}>
                                            <Edit className="mr-2 h-4 w-4"/>Edit Connection
                                        </Button>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button variant="destructive" disabled={deleteIntegrationMutation.isPending}>
                                                    {deleteIntegrationMutation.isPending && deleteIntegrationMutation.variables === connectionDetails.id ? (
                                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <Trash2 className="mr-2 h-4 w-4" />
                                                    )}
                                                    Delete
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        This will disconnect your {platform.name} integration. You will need to re-enter your credentials to connect again.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                    <AlertDialogAction onClick={() => deleteIntegrationMutation.mutate(connectionDetails.id)} disabled={deleteIntegrationMutation.isPending}>
                                                        Disconnect
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </div>
                            ) : (
                                <Button onClick={() => handleConnectClick(platform.name)}>
                                    <LinkIcon className="mr-2 h-4 w-4"/> Connect to {platform.name}
                                </Button>
                            )}
                            </CardFooter>
                        </Card>
                    );
                })}
            </div>
        )}

        <Dialog open={isDialogOpen} onOpenChange={(isOpen) => { setIsDialogOpen(isOpen); if (!isOpen) resetForm(); }}>
            <DialogContent>
            <DialogHeader>
                <DialogTitle>Connect to {selectedPlatform}</DialogTitle>
                <DialogDescription>
                Enter your credentials to connect. These are stored securely after verification.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-4">
                {selectedPlatform === 'Webflow' && (
                    <>
                        <div className="space-y-2">
                            <Label htmlFor="webflow-api-key">API Key</Label>
                            <Input id="webflow-api-key" placeholder="Enter your Webflow API Key" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="webflow-site-id">Site ID</Label>
                            <Input id="webflow-site-id" placeholder="Enter your Webflow Site ID" value={siteId} onChange={(e) => setSiteId(e.target.value)} />
                        </div>
                    </>
                )}
                {selectedPlatform === 'WordPress' && (
                    <>
                        <div className="space-y-2">
                            <Label htmlFor="wp-url">Your WordPress Site URL</Label>
                            <Input id="wp-url" placeholder="https://example.com" value={wpSiteUrl} onChange={e => setWpSiteUrl(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="wp-user">Username or Email</Label>
                            <Input id="wp-user" placeholder="Enter your WordPress username" value={wpUsername} onChange={e => setWpUsername(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="wp-password">Application Password</Label>
                            <Input id="wp-password" type="password" placeholder="Enter your application password" value={wpAppPassword} onChange={e => setWpAppPassword(e.target.value)} />
                        </div>
                    </>
                )}
                {selectedPlatform === 'Wix' && (
                    <>
                        <div className="space-y-2">
                            <Label htmlFor="wix-api-key">API Key</Label>
                            <Input id="wix-api-key" placeholder="Enter your Wix API Key" value={wixApiKey} onChange={(e) => setWixApiKey(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="wix-collection-id">Collection ID</Label>
                            <Input id="wix-collection-id" placeholder="Enter your Wix Collection ID" value={wixCollectionId} onChange={(e) => setWixCollectionId(e.target.value)} />
                        </div>
                    </>
                )}
            </div>
            <DialogFooter>
                <DialogClose asChild>
                <Button type="button" variant="secondary">Cancel</Button>
                </DialogClose>
                <Button onClick={handleSaveConnection} disabled={isMutationPending}>
                    {isMutationPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {editingIntegration ? 'Update Connection' : 'Verify & Save'}
                </Button>
            </DialogFooter>
            </DialogContent>
        </Dialog>
      </div>
  );
}
