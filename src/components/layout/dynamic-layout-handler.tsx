'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { getUserProfile, activateAppSumoLicense } from '@/lib/firebase/firestoreService';
import type { UserProfile } from '@/types/user';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Zap } from 'lucide-react';
import { PRO_USERS } from '@/lib/constants';

function UpgradeDialog({ isOpen, onOpenChange, onUpgradeClick, onDialogClose }: { isOpen: boolean; onOpenChange: (open: boolean) => void; onUpgradeClick: () => void; onDialogClose: () => void; }) {
    
    const handleOpenChange = (open: boolean) => {
        if (!open) {
            onDialogClose();
        }
        onOpenChange(open);
    };
    
    return (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Zap className="text-yellow-400" />
                        Upgrade to Unlock This Feature
                    </DialogTitle>
                    <DialogDescription>
                        This feature is available for paid subscribers. Please upgrade your plan to get access.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter className="sm:justify-center">
                    <Button onClick={onUpgradeClick}>Upgrade Now</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

const proPaths = [
    '/dashboard/deploy',
    '/dashboard/integrations',
    '/dashboard/bulk-generator',
    '/dashboard/text-analyzer',
];

const standardPaths = [
    '/dashboard/seo-enhancer',
    '/dashboard/brain',
    '/dashboard/discover-keywords',
    '/dashboard/saved-keywords',
    '/dashboard/strategy-builder',
    '/dashboard/saved-strategies',
];

const lifetimeTier1Restricted = ['/dashboard/bulk-generator'];
const lifetimeTier2Restricted: string[] = []; // Tier 2 has access to everything Tier 3/4 has.

export function DynamicLayoutHandler() {
    const { currentUser } = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const queryClient = useQueryClient();
    const { toast } = useToast();

    const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
    const [licenseChecked, setLicenseChecked] = useState(false);

    const { data: profile } = useQuery<UserProfile | null>({
        queryKey: ['userProfile', currentUser?.uid],
        queryFn: () => getUserProfile(currentUser!.uid),
        enabled: !!currentUser,
    });

    useEffect(() => {
        const handleLicenseCheck = async () => {
            if (!currentUser || licenseChecked || profile === undefined) return;
    
            const licenseKey = searchParams.get('license_key');
            const tier = searchParams.get('tier');

            if (!licenseKey || !tier) {
                setLicenseChecked(true);
                return;
            }

            const isUpgrade = profile?.lifetimeTier && profile.lifetimeTier !== tier;
            const isFirstActivation = !profile?.isPaid;

            if (isUpgrade || isFirstActivation) {
                try {
                    setLicenseChecked(true); 
                    const oldTier = profile?.lifetimeTier || 'a previous plan';
                    const toastDescription = isFirstActivation
                        ? `Your plan has been activated to ${tier}.`
                        : `You have successfully upgraded from ${oldTier} to ${tier}.`;
                    
                    await activateAppSumoLicense(currentUser.uid, licenseKey, tier);
                    
                    toast({ title: 'Plan Updated!', description: toastDescription });
                    
                    await queryClient.invalidateQueries({ queryKey: ['userProfile', currentUser.uid] });
                    router.replace('/dashboard');
                } catch (error: any) {
                    toast({ title: 'License Error', description: error.message, variant: 'destructive' });
                    router.replace('/dashboard');
                }
            } else {
                setLicenseChecked(true);
                router.replace('/dashboard');
            }
        };
    
        handleLicenseCheck();
    }, [currentUser, profile, licenseChecked, searchParams, queryClient, router, toast]);

    useEffect(() => {
        if (profile !== undefined) {
            const isProUserByEmail = PRO_USERS.includes(currentUser?.email?.toLowerCase() || '');
      
            const isProTrial = profile?.trialStatus === 'free_trial' || profile?.trialStatus === 'pro';
            const isStandardTrial = profile?.trialStatus === 'standard';
            
            const userLifetimeTier = profile?.lifetimeTier;
            const isPro = profile?.planId === 'pro' || isProUserByEmail || isProTrial || userLifetimeTier === 'lifetimeTier3' || userLifetimeTier === 'lifetimeTier4' || userLifetimeTier === 'lifetimeTier2' || userLifetimeTier === 'lifetimeTier1';
            const isStandard = profile?.isPaid === true || isPro || isStandardTrial;

            const isTryingToAccessProPath = proPaths.some(path => pathname.startsWith(path));
            const isTryingToAccessStandardPath = standardPaths.some(path => pathname.startsWith(path));
            const isTryingToAccessTier1Path = lifetimeTier1Restricted.some(p => pathname.startsWith(p));
            const iTryingToAccessTier2Path = lifetimeTier2Restricted.some(p => pathname.startsWith(p));

            if (userLifetimeTier === 'lifetimeTier1' && isTryingToAccessTier1Path) {
                setIsUpgradeModalOpen(true);
            } else if (userLifetimeTier === 'lifetimeTier2' && iTryingToAccessTier2Path) {
                setIsUpgradeModalOpen(true);
            } else if (isTryingToAccessProPath && !isPro) {
                setIsUpgradeModalOpen(true);
            } else if (isTryingToAccessStandardPath && !isStandard) {
                setIsUpgradeModalOpen(true);
            } else {
                setIsUpgradeModalOpen(false);
            }
        }
    }, [profile, pathname, currentUser?.email]);

    const handleUpgradeClick = () => {
        router.push('/dashboard/upgrade');
        setIsUpgradeModalOpen(false);
    };
    
    const handleDialogClose = () => {
        router.push('/dashboard');
        setIsUpgradeModalOpen(false);
    };
    
    return (
        <UpgradeDialog 
            isOpen={isUpgradeModalOpen} 
            onOpenChange={setIsUpgradeModalOpen}
            onUpgradeClick={handleUpgradeClick}
            onDialogClose={handleDialogClose}
        />
    );
}
