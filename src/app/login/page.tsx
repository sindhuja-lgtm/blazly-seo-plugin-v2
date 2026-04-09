'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import React, { useEffect, useState, Suspense, useCallback, useMemo } from 'react';
import { Logo } from '@/components/icons/logo';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';

const loginSchema = z.object({
  email: z.string().email({ message: 'Invalid email address.' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const forgotPasswordSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
});
type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;


function ForgotPasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const { sendPasswordReset } = useAuth();
    const { toast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);
  
    const form = useForm<ForgotPasswordFormValues>({
      resolver: zodResolver(forgotPasswordSchema),
      defaultValues: { email: '' },
    });
  
    const onSubmit = async (values: ForgotPasswordFormValues) => {
      setIsSubmitting(true);
      try {
        await sendPasswordReset(values.email);
        toast({
          title: 'Password Reset Email Sent',
          description: 'Please check your inbox for instructions to reset your password.',
        });
        onOpenChange(false);
        form.reset();
      } catch (error: any) {
        toast({
          title: 'Error',
          description: error.message || 'Failed to send password reset email.',
          variant: 'destructive',
        });
      } finally {
        setIsSubmitting(false);
      }
    };
  
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Your Password</DialogTitle>
            <DialogDescription>
              Enter your email address, and we'll send you a link to get back into your account.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input placeholder="you@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="secondary">Cancel</Button>
                </DialogClose>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Send Reset Link
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    );
  }


function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, signInWithGoogle, currentUser, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);

  useEffect(() => {
    const licenseKey = searchParams.get('license_key');
    const tier = searchParams.get('tier');
    if (licenseKey && tier) {
      sessionStorage.setItem('blazly_license_key', licenseKey);
      sessionStorage.setItem('blazly_tier', tier);
    }
  }, [searchParams]);

  const handleSuccessfulLogin = useCallback(() => {
    const licenseKey = sessionStorage.getItem('blazly_license_key');
    const tier = sessionStorage.getItem('blazly_tier');

    let redirectUrl = '/dashboard';
    if (licenseKey && tier) {
      const params = new URLSearchParams({ license_key: licenseKey, tier: tier });
      redirectUrl = `/dashboard?${params.toString()}`;
      sessionStorage.removeItem('blazly_license_key');
      sessionStorage.removeItem('blazly_tier');
    }
    router.push(redirectUrl);
  }, [router]);

  useEffect(() => {
    if (!authLoading && currentUser) {
      handleSuccessfulLogin();
    }
  }, [currentUser, authLoading, handleSuccessfulLogin]);
  
  const signupHref = React.useMemo(() => {
    const licenseKey = sessionStorage.getItem('blazly_license_key');
    const tier = sessionStorage.getItem('blazly_tier');
    if (licenseKey && tier) {
        const params = new URLSearchParams({ license_key: licenseKey, tier });
        return `/signup?${params.toString()}`;
    }
    return '/signup';
  }, []);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setIsSubmitting(true);
    try {
      await login(values.email, values.password);
      toast({ title: 'Login Successful', description: 'Redirecting to dashboard...' });
      handleSuccessfulLogin();
    } catch (error: any) {
      toast({
        title: 'Login Failed',
        description: error.message || 'An unexpected error occurred.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setIsGoogleSubmitting(true);
    try {
      await signInWithGoogle();
      toast({ title: 'Login Successful', description: 'Redirecting to dashboard...' });
      handleSuccessfulLogin();
    } catch (error: any) {
      // Don't show toast for user closing popup
      if (error.code !== 'auth/popup-closed-by-user') {
        toast({
          title: 'Google Login Failed',
          description: error.message || 'An unexpected error occurred.',
          variant: 'destructive',
        });
      }
    } finally {
      setIsGoogleSubmitting(false);
    }
  }

  if (authLoading || (!authLoading && currentUser)) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background bg-gradient-obsidian-depth-dark">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
    <div className="flex min-h-screen items-center justify-center bg-background p-4 bg-gradient-obsidian-depth-dark">
        <Card className="w-full max-w-md shadow-xl bg-card text-card-foreground border-border">
            <CardHeader className="text-center space-y-4">
                <Logo width={48} height={48} variant="dark" className="mx-auto"/>
                <CardTitle className="text-3xl font-headline">Blazly SEO</CardTitle>
                <CardDescription>Log in to continue to your account.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <Button className="w-full cta-button" onClick={handleGoogleSignIn} disabled={isGoogleSubmitting || isSubmitting}>
                        {isGoogleSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <svg className="mr-2 h-4 w-4" aria-hidden="true" focusable="false" data-prefix="fab" data-icon="google" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 512"><path fill="currentColor" d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 126 21.2 173.3 54.8l-45.3 45.3C342.3 118.8 298.5 99.5 248 99.5c-84.3 0-152.3 68.3-152.3 156.5s68 156.5 152.3 156.5c97.8 0 130.2-74.5 133.8-108.6H248v-55h239.5c1.4 12.1 2.2 24.2 2.2 36.3z"></path></svg>}
                        Continue with Google
                    </Button>

                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <span className="w-full border-t" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
                        </div>
                    </div>

                    <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                                <Input placeholder="you@example.com" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                        <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                            <FormItem>
                            <div className="flex items-center justify-between">
                                <FormLabel>Password</FormLabel>
                                <Button
                                    type="button"
                                    variant="link"
                                    className="h-auto p-0 text-sm"
                                    onClick={() => setIsForgotPasswordOpen(true)}
                                >
                                    Forgot password?
                                </Button>
                            </div>
                            <FormControl>
                                <Input type="password" placeholder="••••••••" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                        <Button type="submit" className="w-full cta-button" disabled={isSubmitting || isGoogleSubmitting}>
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Log In with Email
                        </Button>
                    </form>
                    </Form>
                </div>

                <p className="mt-6 text-center text-sm text-muted-foreground">
                Don't have an account?{' '}
                <Link href={signupHref} className="font-medium text-primary hover:underline">
                    Sign Up
                </Link>
                </p>
            </CardContent>
        </Card>
    </div>
    <ForgotPasswordDialog open={isForgotPasswordOpen} onOpenChange={setIsForgotPasswordOpen} />
    </>
  );
}


export default function LoginPage() {
  return (
    <Suspense fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-background">
            <Loader2 className="h-16 w-16 animate-spin text-primary" />
        </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
