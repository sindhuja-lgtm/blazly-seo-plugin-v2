
'use client';

import React, { useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, MailCheck, LogOut } from 'lucide-react';
import { Logo } from '@/components/icons/logo';
import { useToast } from '@/hooks/use-toast';

export default function VerifyEmailPage() {
    const { currentUser, loading, logout, resendVerificationEmail } = useAuth();
    const router = useRouter();
    const { toast } = useToast();

    useEffect(() => {
        if (window.location.hash === '#authverification') {
            router.replace('/dashboard');
            return;
        }
        if (!loading && (!currentUser || currentUser.emailVerified)) {
            router.replace('/dashboard');
        }
    }, [currentUser, loading, router]);

    const handleLogout = async () => {
        await logout();
        router.push('/login');
    };

    const handleResendEmail = async () => {
        if(currentUser && !currentUser.emailVerified) {
            try {
                await resendVerificationEmail();
                toast({
                    title: 'Verification Email Sent',
                    description: 'A new verification link has been sent to your email address.',
                });
            } catch (error: any) {
                toast({
                    title: 'Error Sending Email',
                    description: error.message,
                    variant: 'destructive',
                });
            }
        }
    };

    if (loading || !currentUser || currentUser.emailVerified) {
        return (
            <div className="flex h-screen w-screen items-center justify-center bg-background bg-gradient-obsidian-depth-dark">
                <Loader2 className="h-16 w-16 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4 bg-gradient-obsidian-depth-dark">
            <Card className="w-full max-w-lg shadow-xl bg-card text-card-foreground border-border">
                <CardHeader className="text-center space-y-4">
                    <Logo width={48} height={48} variant="dark" className="mx-auto" />
                    <CardTitle className="text-3xl font-headline">Verify Your Email</CardTitle>
                    <CardDescription>
                        A verification link has been sent to your email address:
                        <span className="font-bold text-primary block mt-1">{currentUser.email}</span>
                    </CardDescription>
                </CardHeader>
                <CardContent className="text-center space-y-6">
                    <MailCheck className="mx-auto h-24 w-24 text-green-500" />
                    <p className="text-muted-foreground">
                        Please check your inbox (and spam folder) and click the verification link to activate your account. This page will automatically redirect after you've verified your email.
                    </p>
                    <div className="space-y-2">
                         <Button onClick={handleResendEmail} className="w-full" variant="outline">
                            Resend Verification Email
                        </Button>
                        <Button onClick={handleLogout} className="w-full">
                            <LogOut className="mr-2 h-4 w-4" /> Go back to Login
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
