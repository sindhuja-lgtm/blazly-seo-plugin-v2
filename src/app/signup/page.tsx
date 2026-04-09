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
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import React, { useEffect, useState, Suspense, useMemo, useCallback } from 'react';
import { Logo } from '@/components/icons/logo';
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';


const signupSchema = z.object({
  email: z.string().email({ message: 'Invalid email address.' }),
  password: z.string()
    .min(8, { message: 'Password must be at least 8 characters.' })
    .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter.' })
    .regex(/[a-z]/, { message: 'Password must contain at least one lowercase letter.' })
    .regex(/[0-9]/, { message: 'Password must contain at least one number.' })
    .regex(/[^A-Za-z0-9]/, { message: 'Password must contain at least one special character.' }),
});

type SignupFormValues = z.infer<typeof signupSchema>;

const PasswordRequirement = ({ text, met }: { text: string; met: boolean }) => (
    <div className={cn("flex items-center text-sm", met ? "text-green-500" : "text-muted-foreground")}>
        {met ? <CheckCircle2 className="h-4 w-4 mr-2" /> : <XCircle className="h-4 w-4 mr-2" />}
        {text}
    </div>
);

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signup, signInWithGoogle, currentUser, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);

  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: '',
      password: '',
    },
    mode: 'onTouched',
  });
  
  const passwordValue = form.watch('password');

  const passwordChecks = {
    length: passwordValue?.length >= 8,
    uppercase: /[A-Z]/.test(passwordValue),
    lowercase: /[a-z]/.test(passwordValue),
    number: /[0-9]/.test(passwordValue),
    special: /[^A-Za-z0-9]/.test(passwordValue),
  };

  useEffect(() => {
    const licenseKey = searchParams.get('license_key');
    const tier = searchParams.get('tier');
    if (licenseKey && tier) {
      sessionStorage.setItem('blazly_license_key', licenseKey);
      sessionStorage.setItem('blazly_tier', tier);
    }
  }, [searchParams]);

  const handleSuccessfulSignup = useCallback(() => {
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
      handleSuccessfulSignup();
    }
  }, [currentUser, authLoading, handleSuccessfulSignup]);


  const loginHref = React.useMemo(() => {
    const licenseKey = sessionStorage.getItem('blazly_license_key');
    const tier = sessionStorage.getItem('blazly_tier');
    if (licenseKey && tier) {
        const params = new URLSearchParams({ license_key: licenseKey, tier });
        return `/login?${params.toString()}`;
    }
    return '/login';
  }, []);

  async function onSubmit(values: SignupFormValues) {
    setIsSubmitting(true);
    try {
      await signup(values.email, values.password);
      toast({ title: 'Sign Up Successful', description: 'Redirecting to your dashboard...' });
      handleSuccessfulSignup();
    } catch (error: any) {
      toast({
        title: 'Sign Up Failed',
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
      toast({ title: 'Sign Up Successful', description: 'Redirecting to your dashboard...' });
      handleSuccessfulSignup();
    } catch (error: any) {
      // Don't show toast for user closing popup
      if (error.code !== 'auth/popup-closed-by-user') {
        toast({
          title: 'Google Sign Up Failed',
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
    <div className="flex min-h-screen items-center justify-center bg-background p-4 bg-gradient-obsidian-depth-dark">
        <Card className="w-full max-w-md shadow-xl bg-card text-card-foreground border-border">
            <CardHeader className="text-center space-y-4">
                <Logo width={48} height={48} variant="dark" className="mx-auto"/>
                <CardTitle className="text-3xl font-headline">Blazly SEO</CardTitle>
                <CardDescription>Create your account to get started.</CardDescription>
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
                            <span className="bg-card px-2 text-muted-foreground">Or continue with email</span>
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
                            <FormLabel>Password</FormLabel>
                            <FormControl>
                                <Input type="password" placeholder="••••••••" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />

                        {passwordValue && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 p-3 bg-muted rounded-md">
                                <PasswordRequirement text="At least 8 characters" met={passwordChecks.length} />
                                <PasswordRequirement text="One uppercase letter" met={passwordChecks.uppercase} />
                                <PasswordRequirement text="One lowercase letter" met={passwordChecks.lowercase} />
                                <PasswordRequirement text="One number" met={passwordChecks.number} />
                                <PasswordRequirement text="One special character" met={passwordChecks.special} />
                            </div>
                        )}


                        <Button type="submit" className="w-full cta-button" disabled={isSubmitting || isGoogleSubmitting}>
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Sign Up with Email
                        </Button>
                    </form>
                    </Form>
                </div>

                <p className="mt-6 text-center text-sm text-muted-foreground">
                Already have an account?{' '}
                <Link href={loginHref} className="font-medium text-primary hover:underline">
                    Log In
                </Link>
                </p>
            </CardContent>
        </Card>
    </div>
  );
}

export default function SignupPage() {
    return (
      <Suspense fallback={
          <div className="flex h-screen w-screen items-center justify-center bg-background bg-gradient-obsidian-depth-dark">
              <Loader2 className="h-16 w-16 animate-spin text-primary" />
          </div>
      }>
        <SignupForm />
      </Suspense>
    );
  }
