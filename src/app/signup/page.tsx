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
import {
  mergeWpEmbedIntoParams,
  persistWpEmbedFromSearchParams,
  WP_EMBED_QUERY,
  WP_EMBED_SESSION_KEY,
} from '@/lib/wp-embed';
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
    persistWpEmbedFromSearchParams(searchParams);
  }, [searchParams]);

  const handleSuccessfulSignup = useCallback(() => {
    const licenseKey = sessionStorage.getItem('blazly_license_key');
    const tier = sessionStorage.getItem('blazly_tier');
    const params = new URLSearchParams();
    if (licenseKey && tier) {
      params.set('license_key', licenseKey);
      params.set('tier', tier);
      sessionStorage.removeItem('blazly_license_key');
      sessionStorage.removeItem('blazly_tier');
    }
    const merged = mergeWpEmbedIntoParams(params);
    const redirectUrl =
      merged.toString() === '' ? '/dashboard' : `/dashboard?${merged.toString()}`;
    router.push(redirectUrl);
  }, [router]);
  
  useEffect(() => {
    if (!authLoading && currentUser) {
      handleSuccessfulSignup();
    }
  }, [currentUser, authLoading, handleSuccessfulSignup]);


  const loginHref = React.useMemo(() => {
    const params = new URLSearchParams();
    const licenseKey =
      searchParams.get('license_key') ??
      (typeof window !== 'undefined' ? sessionStorage.getItem('blazly_license_key') : null);
    const tier =
      searchParams.get('tier') ??
      (typeof window !== 'undefined' ? sessionStorage.getItem('blazly_tier') : null);
    if (licenseKey && tier) {
      params.set('license_key', licenseKey);
      params.set('tier', tier);
    }
    if (
      searchParams.get(WP_EMBED_QUERY) === '1' ||
      searchParams.get(WP_EMBED_QUERY) === 'true'
    ) {
      params.set(WP_EMBED_QUERY, '1');
    } else if (
      typeof window !== 'undefined' &&
      sessionStorage.getItem(WP_EMBED_SESSION_KEY) === '1'
    ) {
      params.set(WP_EMBED_QUERY, '1');
    }
    return params.toString() ? `/login?${params.toString()}` : '/login';
  }, [searchParams]);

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
            <div className="flex h-screen w-screen items-center justify-center bg-gradient-obsidian-depth-dark">
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-10 w-10 animate-spin text-white/70" />
                  <span className="text-sm text-white/50 font-medium">Loading...</span>
                </div>
            </div>
        );
    }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-obsidian-depth-dark p-4">
        <div className="w-full max-w-md animate-fade-in">
          <Card className="border-white/10 bg-white/[0.03] backdrop-blur-xl shadow-2xl">
            <CardHeader className="text-center space-y-4 pb-2">
                <Logo width={40} height={40} variant="dark" className="mx-auto"/>
                <div>
                  <CardTitle className="text-2xl font-bold text-white tracking-tight">Create Account</CardTitle>
                  <CardDescription className="text-white/50 mt-1">Get started with Blazly SEO.</CardDescription>
                </div>
            </CardHeader>
            <CardContent className="pt-4">
                <div className="space-y-4">
                    <Button className="w-full h-11" variant="outline" onClick={handleGoogleSignIn} disabled={isGoogleSubmitting || isSubmitting}>
                        {isGoogleSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <svg className="mr-2 h-4 w-4" aria-hidden="true" focusable="false" data-prefix="fab" data-icon="google" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 512"><path fill="currentColor" d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 126 21.2 173.3 54.8l-45.3 45.3C342.3 118.8 298.5 99.5 248 99.5c-84.3 0-152.3 68.3-152.3 156.5s68 156.5 152.3 156.5c97.8 0 130.2-74.5 133.8-108.6H248v-55h239.5c1.4 12.1 2.2 24.2 2.2 36.3z"></path></svg>}
                        Continue with Google
                    </Button>
                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <span className="w-full border-t border-white/10" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-transparent px-3 text-white/40 text-[11px] tracking-widest">Or continue with email</span>
                        </div>
                    </div>
                    <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel className="text-white/70 text-xs font-semibold uppercase tracking-wider">Email</FormLabel>
                            <FormControl>
                                <Input placeholder="you@example.com" className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:border-primary/50" {...field} />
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
                            <FormLabel className="text-white/70 text-xs font-semibold uppercase tracking-wider">Password</FormLabel>
                            <FormControl>
                                <Input type="password" placeholder="••••••••" className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:border-primary/50" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />

                        {passwordValue && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 p-3 bg-white/5 rounded-sm border border-white/10">
                                <PasswordRequirement text="At least 8 characters" met={passwordChecks.length} />
                                <PasswordRequirement text="One uppercase letter" met={passwordChecks.uppercase} />
                                <PasswordRequirement text="One lowercase letter" met={passwordChecks.lowercase} />
                                <PasswordRequirement text="One number" met={passwordChecks.number} />
                                <PasswordRequirement text="One special character" met={passwordChecks.special} />
                            </div>
                        )}


                        <Button type="submit" className="w-full h-11 mt-2" disabled={isSubmitting || isGoogleSubmitting}>
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Create Account
                        </Button>
                    </form>
                    </Form>
                </div>

                <p className="mt-6 text-center text-sm text-white/40">
                Already have an account?{' '}
                <Link href={loginHref} className="font-semibold text-primary hover:text-primary/80 transition-colors">
                    Log In
                </Link>
                </p>
            </CardContent>
          </Card>
        </div>
    </div>
  );
}

export default function SignupPage() {
    return (
      <Suspense fallback={
          <div className="flex h-screen w-screen items-center justify-center bg-gradient-obsidian-depth-dark">
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-10 w-10 animate-spin text-white/70" />
              </div>
          </div>
      }>
        <SignupForm />
      </Suspense>
    );
  }
