'use client';

import React, { useEffect, useState, Suspense, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AppHeader } from '@/components/layout/app-header';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarRail,
} from '@/components/ui/sidebar';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { Loader2, PenTool, LayoutList, LogOut, Search, FolderClock, Share2, Rocket, BrainCircuit, User, Zap, ScanText, LayoutGrid, History, Gauge, ShieldCheck, Link2 } from 'lucide-react';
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
import { CustomerSupportChatbot } from '@/components/dashboard/customer-support-chatbot';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/icons/logo';
import { useQuery } from '@tanstack/react-query';
import { getUserProfile } from '@/lib/firebase/firestoreService';
import type { UserProfile } from '@/types/user';
import { FcmHandler } from '@/components/fcm-handler';
import { DynamicLayoutHandler } from '@/components/layout/dynamic-layout-handler';
import {
  mergeWpEmbedIntoParams,
  persistWpEmbedFromSearchParams,
  isWpEmbedSession,
  WP_EMBED_QUERY,
} from '@/lib/wp-embed';

function AuthRedirectHandler() {
  const { currentUser, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => { setIsMounted(true); }, []);

  useEffect(() => {
    if (!isMounted || loading) return;
    if (!currentUser) {
      persistWpEmbedFromSearchParams(searchParams);
      const licenseKey = searchParams.get('license_key');
      const tier = searchParams.get('tier');
      const p = new URLSearchParams();
      if (licenseKey && tier) {
        p.set('license_key', licenseKey);
        p.set('tier', tier);
      }
      const merged = mergeWpEmbedIntoParams(p);
      router.replace(merged.toString() ? `/login?${merged}` : '/login');
    }
  }, [isMounted, currentUser, loading, router, searchParams]);

  return null;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser, loading, logout } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isMounted, setIsMounted] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const { data: profile } = useQuery<UserProfile | null>({
    queryKey: ['userProfile', currentUser?.uid],
    queryFn: () => getUserProfile(currentUser!.uid),
    enabled: !!currentUser,
  });


  useEffect(() => {
    if (!loading && !currentUser) {
      if (typeof window !== 'undefined') {
        const locParams = new URLSearchParams(window.location.search);
        persistWpEmbedFromSearchParams(locParams);
        const licenseKey = locParams.get('license_key');
        const tier = locParams.get('tier');
        const p = new URLSearchParams();
        if (licenseKey && tier) {
          p.set('license_key', licenseKey);
          p.set('tier', tier);
        }
        const merged = mergeWpEmbedIntoParams(p);
        router.replace(merged.toString() ? `/login?${merged}` : '/login');
        return;
      }
      router.replace('/login');
    }
  }, [loading, currentUser, router]);

  useEffect(() => {
    if (!currentUser || typeof window === 'undefined') return;
    persistWpEmbedFromSearchParams(new URLSearchParams(window.location.search));
  }, [currentUser, pathname]);

  if (loading || !currentUser) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground font-medium">Loading...</span>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    try {
      await logout();
      toast({ title: 'Logged Out', description: 'You have been successfully logged out.' });
      const p = new URLSearchParams();
      if (isWpEmbedSession()) p.set(WP_EMBED_QUERY, '1');
      router.push(p.toString() ? `/login?${p}` : '/login');
    } catch (error: any) {
      toast({
        title: 'Logout Failed',
        description: error.message || 'An unexpected error occurred.',
        variant: 'destructive',
      });
    }
  };
  
  const renderTrialBanner = () => {
    if (!profile || profile.isPaid) {
        return null;
    }

    const trialEndDate = profile.trialEndDate;
    if (!trialEndDate || profile.trialStatus !== 'free_trial') {
        return null;
    }

    const now = new Date();
    const endDate = new Date(trialEndDate);
    const diffTime = endDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffTime > 0) {
        const bannerClasses = diffDays >= 3 ? 'bg-gradient-primary text-white' : (diffDays === 2 ? 'bg-amber-500 text-white' : 'bg-red-600 text-white');
        return (
             <div className={cn('sticky top-0 z-50 flex h-9 items-center justify-center px-4 text-center text-xs font-semibold tracking-wide', bannerClasses)}>
                <p>You have {diffDays} day{diffDays > 1 ? 's' : ''} left in your trial.</p>
            </div>
        )
    } else {
        return (
             <div className="sticky top-0 z-50 flex h-9 items-center justify-center bg-red-600 px-4 text-center text-xs font-semibold tracking-wide text-white">
                Trial expired –&nbsp;<Link href="/dashboard/upgrade" className="font-bold underline hover:opacity-80">Upgrade now</Link>
            </div>
        )
    }
  };

  const hasLifetimeDeal = !!profile?.lifetimeTier;

  return (
    <SidebarProvider>
      <Sidebar side="left" collapsible="icon" className="border-r border-sidebar-border">
        <SidebarRail />
        <SidebarHeader className="p-4 pb-6">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <Logo width={24} height={24} variant="dark" />
            <span className="text-lg font-bold font-headline text-sidebar-foreground tracking-tight group-data-[collapsible=icon]:hidden">
              Blazly SEO
            </span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname === '/dashboard'} tooltip="AI Blog Writer">
                <Link href="/dashboard"><PenTool /><span>AI Blog Writer</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/blogs')} tooltip="My Blogs">
                <Link href="/dashboard/blogs"><LayoutList /><span>My Blogs</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/workspaces')} tooltip="Workspaces">
                <Link href="/dashboard/workspaces"><LayoutGrid /><span>Workspaces</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/ai-humanizer')} tooltip="AI Humanizer">
                <Link href="/dashboard/ai-humanizer"><ScanText /><span>AI Humanizer</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
             <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/brain')} tooltip="Brain">
                <Link href="/dashboard/brain"><BrainCircuit /><span>Brain</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/discover-keywords')} tooltip="Discover Keywords">
                <Link href="/dashboard/discover-keywords"><Search /><span>Discover Keywords</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
             <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname === '/dashboard/strategy-builder'} tooltip="Strategy Builder">
                <Link href="/dashboard/strategy-builder"><FolderClock /><span>Strategy Builder</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/saved-strategies')} tooltip="Saved Strategies">
                <Link href="/dashboard/saved-strategies"><History /><span>Saved Strategies</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/bulk-generator')} tooltip="Bulk Generator">
                <Link href="/dashboard/bulk-generator"><Rocket /><span>Bulk Generator</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/page-speed')} tooltip="Page Speed">
                <Link href="/dashboard/page-speed"><Gauge /><span>Page Speed</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/seo-audit')} tooltip="SEO Audit">
                <Link href="/dashboard/seo-audit"><ShieldCheck /><span>SEO Audit</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/backlink-audit')} tooltip="Backlink Audit">
                <Link href="/dashboard/backlink-audit"><Link2 /><span>Backlink Audit</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/integrations')} tooltip="Integrations">
                <Link href="/dashboard/integrations"><Share2 /><span>Integrations</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter className="p-4 mt-auto border-t border-sidebar-border/50">
          <SidebarMenu>
            {!hasLifetimeDeal && (
              <SidebarMenuItem className="mb-2">
                <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/upgrade')} tooltip="Upgrade" className="upgrade-button">
                  <Link href="/dashboard/upgrade"><Zap className="h-4 w-4" /><span>Upgrade</span></Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
             <SidebarMenuItem className="mb-2">
              <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/profile')} tooltip="Profile">
                <Link href="/dashboard/profile"><User /><span>Profile</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <SidebarMenuButton tooltip="Logout"><LogOut /><span>Logout</span></SidebarMenuButton>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure you want to logout?</AlertDialogTitle>
                    <AlertDialogDescription>You will be returned to the login page.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleLogout}>Logout</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <div className="flex min-h-screen flex-col">
          {isMounted && renderTrialBanner()}
          <AppHeader />
          <main className="flex-1 bg-muted/30">{children}</main>
          <Suspense fallback={null}><DynamicLayoutHandler /></Suspense>
          <Suspense fallback={null}><AuthRedirectHandler /></Suspense>
          <CustomerSupportChatbot />
          <FcmHandler />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
