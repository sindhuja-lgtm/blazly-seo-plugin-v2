
'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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
} from '@/components/ui/sidebar';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { Loader2, PenTool, LayoutList, LogOut, Search, Bookmark, Zap, Network, FolderClock, BookText, Share2, Rocket, BrainCircuit, User } from 'lucide-react';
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

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  useEffect(() => {
    if (loading) return; // Don't do anything while loading

    if (!currentUser) {
      router.replace('/login');
      return;
    }

    if (!currentUser.emailVerified) {
      router.replace('/verify-email');
      return;
    }

  }, [currentUser, loading, router]);


  if (loading || !currentUser || !currentUser.emailVerified) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  const handleLogout = async () => {
    try {
      await logout();
      toast({ title: 'Logged Out', description: 'You have been successfully logged out.' });
      router.push('/login');
    } catch (error: any) {
      toast({
        title: 'Logout Failed',
        description: error.message || 'An unexpected error occurred.',
        variant: 'destructive',
      });
    }
  };

  return (
    <SidebarProvider>
      <Sidebar side="left" collapsible="icon" className="border-r bg-sidebar text-sidebar-foreground">
        <SidebarHeader className="p-4">
          <Link href="/dashboard" className="flex items-center gap-2">
            <Logo width={24} height={24} variant="dark" />
            <span className="text-xl font-bold font-headline text-sidebar-foreground group-data-[collapsible=icon]:hidden">
              Blazly SEO
            </span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname === '/dashboard'}
                tooltip="AI Blog Writer"
                className="transition-colors duration-150 ease-in-out focus:bg-sidebar-primary focus:text-sidebar-primary-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent"
              >
                <Link href="/dashboard">
                  <PenTool />
                  <span className="group-data-[collapsible=icon]:hidden">AI Blog Writer</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
             <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/dashboard/brain')}
                tooltip="Brain"
                className="transition-colors duration-150 ease-in-out focus:bg-sidebar-primary focus:text-sidebar-primary-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent"
              >
                <Link href="/dashboard/brain">
                  <BrainCircuit />
                  <span className="group-data-[collapsible=icon]:hidden">Brain</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/dashboard/blogs')}
                tooltip="My Blogs"
                className="transition-colors duration-150 ease-in-out focus:bg-sidebar-primary focus:text-sidebar-primary-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent"
              >
                <Link href="/dashboard/blogs">
                  <LayoutList />
                  <span className="group-data-[collapsible=icon]:hidden">My Blogs</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/dashboard/discover-keywords') || pathname.startsWith('/dashboard/saved-keywords')}
                tooltip="Discover Keywords"
                className="transition-colors duration-150 ease-in-out focus:bg-sidebar-primary focus:text-sidebar-primary-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent"
              >
                <Link href="/dashboard/discover-keywords">
                  <Search />
                  <span className="group-data-[collapsible=icon]:hidden">Discover Keywords</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/dashboard/strategy-builder')}
                tooltip="Strategy Builder"
                className="transition-colors duration-150 ease-in-out focus:bg-sidebar-primary focus:text-sidebar-primary-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent"
              >
                <Link href="/dashboard/strategy-builder">
                  <Network />
                  <span className="group-data-[collapsible=icon]:hidden">Strategy Builder</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
             <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/dashboard/saved-strategies') || pathname.startsWith('/dashboard/deploy')}
                tooltip="Saved Strategies"
                className="transition-colors duration-150 ease-in-out focus:bg-sidebar-primary focus:text-sidebar-primary-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent"
              >
                <Link href="/dashboard/saved-strategies">
                  <FolderClock />
                  <span className="group-data-[collapsible=icon]:hidden">Saved Strategies</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/dashboard/integrations')}
                tooltip="Integrations"
                className="transition-colors duration-150 ease-in-out focus:bg-sidebar-primary focus:text-sidebar-primary-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent"
              >
                <Link href="/dashboard/integrations">
                  <Share2 />
                  <span className="group-data-[collapsible=icon]:hidden">Integrations</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
             <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/dashboard/profile')}
                tooltip="Profile"
                className="transition-colors duration-150 ease-in-out focus:bg-sidebar-primary focus:text-sidebar-primary-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent"
              >
                <Link href="/dashboard/profile">
                  <User />
                  <span className="group-data-[collapsible=icon]:hidden">Profile</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter className="p-4 mt-auto border-t border-sidebar-border">
          <SidebarMenu>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/dashboard/upgrade')}
                tooltip="Upgrade"
                className={cn('cta-button transition-all duration-300 ease-in-out group-data-[collapsible=icon]:!p-2 group-data-[collapsible=icon]:w-auto', {
                  'bg-sidebar-primary text-sidebar-primary-foreground': pathname.startsWith('/dashboard/upgrade')
                })}
              >
                <Link href="/dashboard/upgrade">
                  <Zap className="h-4 w-4" />
                  <span className="group-data-[collapsible=icon]:hidden">Upgrade</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem className="mb-2">
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/dashboard/docs')}
                tooltip="Docs"
                className="transition-colors duration-150 ease-in-out focus:bg-sidebar-primary focus:text-sidebar-primary-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground hover:bg-sidebar-accent"
              >
                <Link href="/dashboard/docs">
                  <BookText />
                  <span className="group-data-[collapsible=icon]:hidden">Docs</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <SidebarMenuButton
                    tooltip="Logout"
                    className="w-full transition-colors duration-150 ease-in-out focus:bg-sidebar-accent hover:bg-sidebar-accent"
                  >
                    <LogOut />
                    <span className="group-data-[collapsible=icon]:hidden">Logout</span>
                  </SidebarMenuButton>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure you want to logout?</AlertDialogTitle>
                    <AlertDialogDescription>
                      You will be returned to the login page.
                    </AlertDialogDescription>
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
          <AppHeader />
          <main className="flex-1 bg-background">{children}</main>
          <CustomerSupportChatbot />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
