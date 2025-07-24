
'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { PlusCircle, Share2, Trash2, Loader2, Link as LinkIcon, Edit } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { addIntegration, getIntegrations, deleteIntegration, type Integration } from '@/lib/firebase/firestoreService';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose,
  } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';


// Placeholder for integration platforms
const integrationPlatforms = [
  {
    name: 'Webflow',
    logo: '/webflow-logo.svg', // Assuming you have a logo in public
    description: 'Connect your Webflow account to publish blogs directly to your CMS collections.',
  },
  {
    name: 'WordPress',
    logo: '/wordpress-logo.svg',
    description: 'Connect your WordPress site to publish blogs directly as new posts.',
  }
];

export default function IntegrationsPage() {
    const { currentUser } = useAuth();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);

    const [apiKey, setApiKey] = useState('');
    const [siteId, setSiteId] = useState('');

    const { data: integrations, isLoading, error } = useQuery<Integration[], Error>({
        queryKey: ['integrations', currentUser?.uid],
        queryFn: () => {
            if (!currentUser?.uid) return Promise.resolve([]);
            return getIntegrations(currentUser.uid);
        },
        enabled: !!currentUser,
    });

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

    const handleConnectClick = (platformName: string) => {
        setSelectedPlatform(platformName);
        setIsDialogOpen(true);
    };

    const resetForm = () => {
        setApiKey('');
        setSiteId('');
    };

    const handleSaveConnection = () => {
        if (!currentUser || !selectedPlatform) return;

        if (selectedPlatform === 'Webflow') {
            if (!apiKey.trim() || !siteId.trim()) {
                toast({ title: 'Missing Information', description: 'Please provide both an API Key and a Site ID.', variant: 'destructive' });
                return;
            }
            addIntegrationMutation.mutate({
                userId: currentUser.uid,
                provider: 'Webflow',
                credentials: { apiKey, siteId }
            });
        }
        // Logic for other platforms can be added here
    };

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
                const isConnected = integrations?.some(integ => integ.provider === platform.name);
                const connectionDetails = integrations?.find(integ => integ.provider === platform.name);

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
                                     <Button variant="outline"><Edit className="mr-2 h-4 w-4"/>Edit Connection</Button>
                                    <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4"/>Delete</Button>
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
              Enter your credentials to connect. These are stored securely.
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
                        <Input id="wp-url" placeholder="https://example.com" />
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="wp-user">Username or Email</Label>
                        <Input id="wp-user" placeholder="Enter your WordPress username" />
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="wp-password">Application Password</Label>
                        <Input id="wp-password" type="password" placeholder="Enter your application password" />
                    </div>
                </>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">Cancel</Button>
            </DialogClose>
            <Button onClick={handleSaveConnection} disabled={addIntegrationMutation.isPending}>
                {addIntegrationMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save Connection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
