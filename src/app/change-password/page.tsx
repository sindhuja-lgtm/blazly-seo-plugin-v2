
'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ShieldCheck, ShieldAlert } from 'lucide-react';
import { Logo } from '@/components/icons/logo';

const changePasswordSchema = z.object({
  newPassword: z.string().min(6, 'Password must be at least 6 characters.'),
  confirmPassword: z.string(),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match.',
  path: ['confirmPassword'],
});

type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

function ChangePasswordComponent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { confirmPasswordReset, login, currentUser } = useAuth();
  const { toast } = useToast();
  
  const [oobCode, setOobCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    const code = searchParams.get('oobCode');
    if (!code) {
      setError('Invalid password reset link. Please request a new one.');
      toast({
        title: 'Invalid Link',
        description: 'No password reset code found. Please try again.',
        variant: 'destructive',
      });
    } else {
      setOobCode(code);
    }
  }, [searchParams, toast]);
  
  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    if (!oobCode) return;
    
    setIsSubmitting(true);
    try {
      // The user's email is not directly available here after page reload.
      // We need to verify the code first to get it, or have passed it in the continueUrl.
      // For now, we assume the user might need to log in manually after reset.
      await confirmPasswordReset(oobCode, values.newPassword);
      toast({
        title: 'Password Updated!',
        description: 'Your password has been successfully changed. Please log in with your new password.',
      });
      router.push('/login');

    } catch (err: any) {
      setError('Failed to reset password. The link may have expired or is invalid.');
      toast({
        title: 'Error',
        description: err.message || 'Failed to update password. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (error) {
    return (
        <Card className="w-full max-w-md shadow-xl bg-card text-card-foreground border-border">
            <CardHeader className="text-center space-y-4">
                <Logo width={48} height={48} variant="dark" className="mx-auto" />
                <CardTitle className="text-3xl font-headline">Error</CardTitle>
            </CardHeader>
            <CardContent className="text-center space-y-4">
                <ShieldAlert className="mx-auto h-24 w-24 text-destructive" />
                <p className="text-muted-foreground">{error}</p>
                <Button onClick={() => router.push('/login')}>Back to Login</Button>
            </CardContent>
        </Card>
    );
  }

  if (!oobCode) {
    return (
        <div className="flex h-screen w-screen items-center justify-center bg-background">
            <Loader2 className="h-16 w-16 animate-spin text-primary" />
        </div>
    );
  }


  return (
    <Card className="w-full max-w-md shadow-xl bg-card text-card-foreground border-border">
      <CardHeader className="text-center space-y-4">
        <Logo width={48} height={48} variant="dark" className="mx-auto" />
        <CardTitle className="text-3xl font-headline">Change Your Password</CardTitle>
        <CardDescription>Enter a new secure password for your account.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New Password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm New Password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full cta-button" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Set New Password
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}


export default function ChangePasswordPage() {
    return (
        <Suspense fallback={
            <div className="flex h-screen w-screen items-center justify-center bg-background">
                <Loader2 className="h-16 w-16 animate-spin text-primary" />
            </div>
        }>
            <div className="flex min-h-screen items-center justify-center bg-background p-4 bg-gradient-obsidian-depth-dark">
                <ChangePasswordComponent />
            </div>
        </Suspense>
    );
}
