'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { PlusCircle, Share2, Trash2, Loader2, Link as LinkIcon, Edit, Globe, Server, Lock, Zap, Search, CheckCircle2, ExternalLink } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { addIntegration, getIntegrations, deleteIntegration, updateIntegration, getUserProfile, getGSCConnection } from '@/lib/firebase/firestoreService';
import { verifyWebflowCredentials } from '@/ai/flows/verify-webflow-credentials';
import { verifyWordPressCredentials } from '@/ai/flows/verify-wordpress-credentials';
import type { UserProfile } from '@/types/user';
import type { Integration } from '@/types/integration';
import type { GSCConnection } from '@/types/gsc';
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
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { PRO_USERS } from '@/lib/constants';

function WebflowConnectDialog({ existingIntegration, onOpenChange }: { existingIntegration?: Integration, onOpenChange: (open: boolean) => void }) {
    const { currentUser } = useAuth();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const [apiKey, setApiKey] = useState(existingIntegration?.credentials.apiKey || '');
    const [siteId, setSiteId] = useState(existingIntegration?.credentials.siteId || '');
    const [isVerifying, setIsVerifying] = useState(false);

    const verifyAndSaveMutation = useMutation({
        mutationFn: async () => {
            if (!currentUser) throw new Error("User not logged in.");
            if (!apiKey) throw new Error("API Key is required.");
            
            setIsVerifying(true);
            const verificationResult = await verifyWebflowCredentials({ apiKey });

            if (!verificationResult.success) {
                throw new Error(verificationResult.error || 'Failed to verify Webflow API key.');
            }

            const credentials = { apiKey, siteId };
            if (existingIntegration) {
                await updateIntegration(existingIntegration.id, credentials);
            } else {
                await addIntegration({
                    userId: currentUser.uid,
                    provider: 'Webflow',
                    credentials,
                });
            }
        },
        onSuccess: () => {
            toast({ title: 'Webflow Connected!', description: `Your Webflow site ${siteId ? `(ID: ${siteId})` : ''} is successfully connected.` });
            queryClient.invalidateQueries({ queryKey: ['integrations', currentUser?.uid] });
            onOpenChange(false);
        },
        onError: (error: Error) => {
            toast({ title: 'Connection Failed', description: error.message, variant: 'destructive' });
        },
        onSettled: () => {
            setIsVerifying(false);
        }
    });
    
    return (
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{existingIntegration ? 'Update' : 'Connect'} Webflow Site</DialogTitle>
                <DialogDescription>
                    Enter your Webflow API Key and an optional Site ID to connect your account.
                </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
                <div className="space-y-2">
                    <Label htmlFor="webflow-api-key">API Key</Label>
                    <Input id="webflow-api-key" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Enter your Webflow API Key" />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="webflow-site-id">Site ID (Optional)</Label>
                    <Input id="webflow-site-id" value={siteId} onChange={(e) => setSiteId(e.target.value)} placeholder="Enter your Site ID" />
                </div>
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="item-1">
                    <AccordionTrigger>How to find your API Key and Site ID</AccordionTrigger>
                    <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                        <p>1. Log in to your Webflow dashboard.</p>
                        <p>2. Go to your Site’s settings.</p>
                        <p>3. Click on the 'Apps & Integrations' tab.</p>
                        <p>4. Scroll down to the 'API Access' section and click 'Generate new API token'.</p>
                        <p>5. Ensure the token has `sites:read` and `cms:write` permissions.</p>
                        <p>6. Your Site ID can be found in the 'General' tab of your site settings.</p>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
            </div>
            <DialogFooter>
                <DialogClose asChild>
                    <Button variant="secondary">Cancel</Button>
                </DialogClose>
                <Button onClick={() => verifyAndSaveMutation.mutate()} disabled={isVerifying}>
                    {isVerifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {existingIntegration ? 'Update Connection' : 'Save & Connect'}
                </Button>
            </DialogFooter>
        </DialogContent>
    );
}

function WordPressConnectDialog({ existingIntegration, onOpenChange }: { existingIntegration?: Integration, onOpenChange: (open: boolean) => void }) {
    const { currentUser } = useAuth();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const [siteUrl, setSiteUrl] = useState(existingIntegration?.credentials.siteUrl || '');
    const [username, setUsername] = useState(existingIntegration?.credentials.username || '');
    const [applicationPassword, setApplicationPassword] = useState(existingIntegration?.credentials.applicationPassword || '');
    const [isVerifying, setIsVerifying] = useState(false);

    const verifyAndSaveMutation = useMutation({
        mutationFn: async () => {
            if (!currentUser) throw new Error("User not logged in.");
            if (!siteUrl || !username || !applicationPassword) throw new Error("All fields are required.");
            
            setIsVerifying(true);
            const credentials = { siteUrl, username, applicationPassword };
            const verificationResult = await verifyWordPressCredentials(credentials);
            if (!verificationResult.success) {
                throw new Error(verificationResult.error || 'Failed to verify WordPress credentials.');
            }
            if (existingIntegration) {
                await updateIntegration(existingIntegration.id, credentials);
            } else {
                await addIntegration({
                    userId: currentUser.uid,
                    provider: 'WordPress',
                    credentials,
                });
            }
        },
        onSuccess: () => {
            toast({ title: 'WordPress Connected!', description: 'Your WordPress site is successfully connected.' });
            queryClient.invalidateQueries({ queryKey: ['integrations', currentUser?.uid] });
            onOpenChange(false);
        },
        onError: (error: Error) => {
            toast({ title: 'Connection Failed', description: error.message, variant: 'destructive' });
        },
        onSettled: () => {
            setIsVerifying(false);
        }
    });

    return (
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{existingIntegration ? 'Update' : 'Connect'} WordPress Site</DialogTitle>
                <DialogDescription>
                     Enter your Site URL, Username, and an Application Password. 
                </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
                <div className="space-y-2">
                    <Label htmlFor="wp-site-url">Site URL</Label>
                    <Input id="wp-site-url" value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} placeholder="https://yourblog.com" />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="wp-username">WordPress Username</Label>
                    <Input id="wp-username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your WordPress username" />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="wp-app-password">Application Password</Label>
                    <Input id="wp-app-password" type="password" value={applicationPassword} onChange={(e) => setApplicationPassword(e.target.value)} placeholder="Enter your Application Password" />
                </div>
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="item-1">
                    <AccordionTrigger>How to create an Application Password</AccordionTrigger>
                    <AccordionContent className="space-y-2 text-sm text-muted-foreground">
                      <p>1. Log in to your WordPress admin dashboard.</p>
                      <p>2. Go to 'Users' &gt; 'Profile'.</p>
                      <p>3. Scroll down to the 'Application Passwords' section.</p>
                      <p>4. Enter a name for the new password (e.g., "BlazlySEO") and click 'Add New Application Password'.</p>
                      <p>5. Copy the generated password. You will not see it again.</p>
                      <p>Note: If you don't see this section, you may need to install a plugin like "Application Passwords" or check if your hosting provider has disabled it.</p>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
            </div>
            <DialogFooter>
                <DialogClose asChild>
                    <Button variant="secondary">Cancel</Button>
                </DialogClose>
                <Button onClick={() => verifyAndSaveMutation.mutate()} disabled={isVerifying}>
                    {isVerifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {existingIntegration ? 'Update Connection' : 'Save & Connect'}
                </Button>
            </DialogFooter>
        </DialogContent>
    );
}

const IntegrationCard = ({ integration, onDelete, onUpdate }: { integration: Integration, onDelete: () => void, onUpdate: () => void }) => {
    const isWebflow = integration.provider === 'Webflow';
    const siteIdentifier = isWebflow 
        ? integration.credentials.siteId || 'Unnamed Webflow Site'
        : integration.credentials.siteUrl || 'Unnamed WordPress Site';

    return (
        <div className="flex items-center justify-between p-4 rounded-lg bg-card/50 border border-border shadow-sm hover:shadow-md transition-shadow duration-200">
            <div className="flex items-center gap-4 overflow-hidden">
                <div className="flex-shrink-0 bg-primary/10 p-3 rounded-full">
                    {isWebflow ? <Globe className="w-6 h-6 text-primary"/> : <Server className="w-6 h-6 text-primary"/>}
                </div>
                <div className="flex-grow overflow-hidden">
                    <p className="font-semibold text-card-foreground truncate">{siteIdentifier}</p>
                    <p className="text-xs text-muted-foreground">{isWebflow ? 'Webflow Site' : 'WordPress Site'}</p>
                </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
                 <Button variant="ghost" size="sm" onClick={onUpdate}><Edit className="h-4 w-4"/></Button>
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4"/></Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This will disconnect this {integration.provider} integration. You can reconnect it at any time.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={onDelete}>Disconnect</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </div>
    );
};

function IntegrationsPageContent() {
    const { currentUser } = useAuth();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const searchParams = useSearchParams();
    const [dialogContent, setDialogContent] = useState<React.ReactNode | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isGscConnecting, setIsGscConnecting] = useState(false);

    // Handle GSC OAuth callback params
    useEffect(() => {
        const gscSuccess = searchParams.get('gsc_success');
        const gscError = searchParams.get('gsc_error');
        if (gscSuccess) {
            toast({ title: 'Google Search Console Connected!', description: 'Your GSC account has been linked successfully.' });
            queryClient.invalidateQueries({ queryKey: ['gscConnection', currentUser?.uid] });
            window.history.replaceState({}, '', '/dashboard/integrations');
        } else if (gscError) {
            const errorMessages: Record<string, string> = {
                access_denied: 'Access was denied. Please try again and grant the required permissions.',
                missing_params: 'Missing authorization parameters. Please try again.',
                config_error: 'Google OAuth is not configured. Please contact support.',
                token_exchange_failed: 'Failed to exchange authorization code. Please try again.',
                no_tokens: 'No tokens received from Google. Please try again.',
                unknown: 'An unknown error occurred. Please try again.',
            };
            toast({ title: 'GSC Connection Failed', description: errorMessages[gscError] || errorMessages.unknown, variant: 'destructive' });
            window.history.replaceState({}, '', '/dashboard/integrations');
        }
    }, [searchParams, toast, queryClient, currentUser?.uid]);

    const { data: integrations, isLoading: isLoadingIntegrations } = useQuery<Integration[], Error>({
        queryKey: ['integrations', currentUser?.uid],
        queryFn: () => {
            if (!currentUser?.uid) return Promise.resolve([]);
            return getIntegrations(currentUser.uid);
        },
        enabled: !!currentUser,
    });

    const { data: profile, isLoading: isLoadingProfile } = useQuery<UserProfile | null, Error>({
        queryKey: ['userProfile', currentUser?.uid],
        queryFn: () => getUserProfile(currentUser!.uid),
        enabled: !!currentUser,
    });

    const { data: gscConnection, isLoading: isLoadingGsc } = useQuery<GSCConnection | null, Error>({
        queryKey: ['gscConnection', currentUser?.uid],
        queryFn: () => {
            if (!currentUser?.uid) return Promise.resolve(null);
            return getGSCConnection(currentUser.uid);
        },
        enabled: !!currentUser,
    });

    const connectGscMutation = useMutation({
        mutationFn: async () => {
            if (!currentUser) throw new Error('User not logged in.');
            setIsGscConnecting(true);
            const res = await fetch('/api/gsc/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: currentUser.uid }),
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to start GSC connection');
            }
            const { url } = await res.json();
            window.location.href = url;
        },
        onError: (error: Error) => {
            toast({ title: 'Connection Failed', description: error.message, variant: 'destructive' });
            setIsGscConnecting(false);
        },
    });

    const disconnectGscMutation = useMutation({
        mutationFn: async () => {
            if (!currentUser) throw new Error('User not logged in.');
            const res = await fetch('/api/gsc/disconnect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: currentUser.uid }),
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to disconnect');
            }
        },
        onSuccess: () => {
            toast({ title: 'GSC Disconnected', description: 'Your Google Search Console has been disconnected.' });
            queryClient.invalidateQueries({ queryKey: ['gscConnection', currentUser?.uid] });
        },
        onError: (error: Error) => {
            toast({ title: 'Disconnection Failed', description: error.message, variant: 'destructive' });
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

    const webflowIntegrations = integrations?.filter(i => i.provider === 'Webflow') || [];
    const wordpressIntegrations = integrations?.filter(i => i.provider === 'WordPress') || [];
    
    const isProUserByEmail = PRO_USERS.includes(currentUser?.email?.toLowerCase() || '');
    const isEnterprise = profile?.planId === 'enterprise';
    const isTrialActive = profile?.trialStatus === 'free_trial' || profile?.trialStatus === 'pro' || profile?.trialStatus === 'standard';
    const isPro = profile?.planId === 'pro' || isProUserByEmail || isEnterprise || isTrialActive || !!profile?.lifetimeTier;
    const hasLifetimeDeal = !!profile?.lifetimeTier;
    
    const unlimitedWpUser = currentUser?.email === 'suffian.ahmed@gmail.com';

    let integrationLimit = 1; // Default for free plan
    if (isEnterprise || unlimitedWpUser) {
      integrationLimit = Infinity;
    } else if (hasLifetimeDeal) {
      switch(profile?.lifetimeTier) {
        case 'lifetimeTier1':
          integrationLimit = 3;
          break;
        case 'lifetimeTier2':
          integrationLimit = 10;
          break;
        case 'lifetimeTier3':
          integrationLimit = 20;
          break;
        case 'lifetimeTier4':
          integrationLimit = 50;
          break;
        default:
          integrationLimit = 3; // Fallback for any other lifetime tier if it exists
      }
    } else if (isPro) {
      integrationLimit = 3;
    }
    
    const wpIntegrationLimit = integrationLimit;
    // Webflow is a Pro/Lifetime feature
    const webflowIntegrationLimit = isPro || hasLifetimeDeal ? integrationLimit : 0;
    
    const canAddWebflow = webflowIntegrations.length < webflowIntegrationLimit;
    const canAddWordPress = wordpressIntegrations.length < wpIntegrationLimit;
    
    const openDialog = (content: React.ReactNode) => {
        setDialogContent(content);
        setIsDialogOpen(true);
    };

    const renderSkeletonLoader = () => (
        <>
            <div className="flex justify-between items-center mb-8">
                <Skeleton className="h-9 w-64" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                    <Skeleton className="h-8 w-40 mb-4" />
                    <Skeleton className="h-10 w-48 mb-6" />
                    <div className="space-y-4">
                        <Skeleton className="h-24 w-full" />
                    </div>
                </div>
                <div>
                    <Skeleton className="h-8 w-40 mb-4" />
                    <Skeleton className="h-10 w-48 mb-6" />
                     <div className="space-y-4">
                        <Skeleton className="h-24 w-full" />
                    </div>
                </div>
            </div>
        </>
    );

    const isLoading = isLoadingIntegrations || isLoadingProfile || isLoadingGsc;

    if (isLoading) {
        return <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">{renderSkeletonLoader()}</div>;
    }
    
    const getWebflowButtonContent = () => {
        if (!isPro && !hasLifetimeDeal) {
            return (
                <Link href="/dashboard/upgrade" className="w-full">
                    <Button className="w-full cta-button">
                        <Zap className="mr-2 h-4 w-4"/> Upgrade to Pro
                    </Button>
                </Link>
            );
        }
        if (!canAddWebflow) {
            return (
                <Button className="w-full" disabled>
                    <Lock className="mr-2 h-4 w-4"/> Limit Reached
                </Button>
            );
        }
        return (
            <Button className="w-full" onClick={() => openDialog(<WebflowConnectDialog onOpenChange={setIsDialogOpen} />)}>
                <PlusCircle className="mr-2 h-4 w-4"/> Add Site
            </Button>
        );
    };


    const getWordPressButtonContent = () => {
        if (!canAddWordPress) {
             if (!isPro && !unlimitedWpUser && !isEnterprise && !hasLifetimeDeal) {
                return (
                    <Link href="/dashboard/upgrade" className="w-full">
                        <Button className="w-full cta-button">
                            <Zap className="mr-2 h-4 w-4"/> Upgrade to Add More
                        </Button>
                    </Link>
                );
             }
             return (
                <Button className="w-full" disabled>
                    <Lock className="mr-2 h-4 w-4"/> Limit Reached
                </Button>
             );
        }
        return (
             <Button className="w-full" onClick={() => openDialog(<WordPressConnectDialog onOpenChange={setIsDialogOpen}/>)}>
                <PlusCircle className="mr-2 h-4 w-4"/> Add Site
             </Button>
        );
    };

    return (
        <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-bold flex items-center gap-3"><Share2 className="w-8 h-8" /> Integrations</h1>
            </div>

            {/* Google Search Console Section */}
            <div className="mb-10">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-semibold flex items-center gap-2"><Search className="w-6 h-6"/> Google Search Console</h2>
                    {gscConnection ? (
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10">
                                    {disconnectGscMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    <Trash2 className="mr-2 h-4 w-4"/> Disconnect
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>Disconnect Google Search Console?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        This will remove your GSC connection. You can reconnect at any time.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => disconnectGscMutation.mutate()}>Disconnect</AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    ) : (
                        <Button onClick={() => connectGscMutation.mutate()} disabled={isGscConnecting || connectGscMutation.isPending}>
                            {(isGscConnecting || connectGscMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            <PlusCircle className="mr-2 h-4 w-4"/> Connect GSC
                        </Button>
                    )}
                </div>
                {gscConnection ? (
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                            Connected as <span className="font-medium text-foreground">{gscConnection.email}</span>
                        </div>
                        {gscConnection.properties && gscConnection.properties.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {gscConnection.properties.map((property) => (
                                    <div
                                        key={property.propertyUrl}
                                        className="flex items-center gap-3 p-4 rounded-lg bg-card/50 border border-border shadow-sm hover:shadow-md transition-shadow duration-200"
                                    >
                                        <div className="flex-shrink-0 bg-primary/10 p-2.5 rounded-full">
                                            {property.propertyType === 'domain' ? (
                                                <Globe className="w-5 h-5 text-primary" />
                                            ) : (
                                                <ExternalLink className="w-5 h-5 text-primary" />
                                            )}
                                        </div>
                                        <div className="overflow-hidden">
                                            <p className="font-medium text-sm text-card-foreground truncate">{property.propertyUrl}</p>
                                            <p className="text-xs text-muted-foreground capitalize">{property.propertyType === 'domain' ? 'Domain Property' : 'URL Prefix'}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center text-muted-foreground p-6 border-2 border-dashed rounded-lg">
                                <p>No properties found in your Search Console account.</p>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="text-center text-muted-foreground p-8 border-2 border-dashed rounded-lg">
                        <Search className="w-10 h-10 mx-auto mb-3 opacity-40" />
                        <p className="font-medium">Connect your Google Search Console</p>
                        <p className="text-sm mt-1">View search performance, keywords, and more directly in Blazly SEO.</p>
                    </div>
                )}
            </div>

            <hr className="mb-10 border-border" />

            {/* CMS Integrations Heading */}
            <h2 className="text-2xl font-bold mb-6">CMS Integrations</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Webflow Section */}
                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-2xl font-semibold flex items-center gap-2"><Globe className="w-6 h-6"/> Webflow</h2>
                         <div className="w-48">
                           {getWebflowButtonContent()}
                        </div>
                    </div>
                    <div className="space-y-4">
                        {webflowIntegrations.length > 0 ? (
                            webflowIntegrations.map(integ => (
                                <IntegrationCard 
                                    key={integ.id}
                                    integration={integ}
                                    onDelete={() => deleteIntegrationMutation.mutate(integ.id)}
                                    onUpdate={() => openDialog(<WebflowConnectDialog existingIntegration={integ} onOpenChange={setIsDialogOpen}/>)}
                                />
                            ))
                        ) : renderNoIntegrations('Webflow')}
                    </div>
                </div>

                {/* WordPress Section */}
                <div className="space-y-6">
                     <div className="flex items-center justify-between">
                        <h2 className="text-2xl font-semibold flex items-center gap-2"><Server className="w-6 h-6"/> WordPress</h2>
                        <div className="w-48">
                          {getWordPressButtonContent()}
                        </div>
                    </div>
                    <div className="space-y-4">
                        {wordpressIntegrations.length > 0 ? (
                             wordpressIntegrations.map(integ => (
                                <IntegrationCard 
                                    key={integ.id}
                                    integration={integ}
                                    onDelete={() => deleteIntegrationMutation.mutate(integ.id)}
                                    onUpdate={() => openDialog(<WordPressConnectDialog existingIntegration={integ} onOpenChange={setIsDialogOpen}/>)}
                                />
                            ))
                        ) : renderNoIntegrations('WordPress')}
                    </div>
                </div>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>{dialogContent}</Dialog>
        </div>
    );
}

const renderNoIntegrations = (provider: 'Webflow' | 'WordPress') => (
    <div className="text-center text-muted-foreground p-8 border-2 border-dashed rounded-lg">
        <p>No {provider} sites connected yet.</p>
    </div>
);

export default function IntegrationsPage() {
    return (
        <Suspense fallback={
            <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
                <Skeleton className="h-9 w-64 mb-8" />
                <Skeleton className="h-48 w-full mb-10" />
                <Skeleton className="h-48 w-full" />
            </div>
        }>
            <IntegrationsPageContent />
        </Suspense>
    );
}
