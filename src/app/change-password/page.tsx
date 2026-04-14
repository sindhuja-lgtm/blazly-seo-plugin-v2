
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ShieldCheck, ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/icons/logo';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters.'),
  confirmPassword: z.string(),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'New passwords do not match.',
  path: ['confirmPassword'],
});

type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export default function ChangePasswordPage() {
  const router = useRouter();
  const { changeUserPassword, currentUser } = useAuth();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    if (!currentUser) {
        toast({ title: 'Not Authenticated', description: 'You must be logged in to change your password.', variant: 'destructive'});
        return;
    }
    
    setIsSubmitting(true);
    try {
        await changeUserPassword(values.currentPassword, values.newPassword);
        toast({
            title: 'Password Updated!',
            description: 'Your password has been successfully changed.',
            className: 'bg-green-600 border-green-600 text-white'
        });
        router.push('/dashboard/profile');
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Failed to update password. Please check your current password.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-obsidian-depth-dark p-4">
      <div className="w-full max-w-md animate-fade-in">
        <Card className="border-white/10 bg-white/[0.03] backdrop-blur-xl shadow-2xl relative">
          <Button variant="ghost" size="icon" className="absolute top-4 left-4 text-white/50 hover:text-white" onClick={() => router.back()}>
            <ArrowLeft />
          </Button>
          <CardHeader className="text-center space-y-4 pt-16 pb-2">
            <Logo width={40} height={40} variant="dark" className="mx-auto" />
            <div>
              <CardTitle className="text-2xl font-bold text-white tracking-tight">Change Password</CardTitle>
              <CardDescription className="text-white/50 mt-1">Enter your current and new password below.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                 <FormField
                  control={form.control}
                  name="currentPassword"
                  render={({ field }) => (
                      <FormItem>
                      <FormLabel className="text-white/70 text-xs font-semibold uppercase tracking-wider">Current Password</FormLabel>
                      <FormControl>
                          <Input type="password" placeholder="••••••••" className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:border-primary/50" {...field} />
                      </FormControl>
                      <FormMessage />
                      </FormItem>
                  )}
                  />
                <FormField
                  control={form.control}
                  name="newPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-white/70 text-xs font-semibold uppercase tracking-wider">New Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="••••••••" className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:border-primary/50" {...field} />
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
                      <FormLabel className="text-white/70 text-xs font-semibold uppercase tracking-wider">Confirm New Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="••••••••" className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:border-primary/50" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full h-11 mt-2" disabled={isSubmitting}>
                  {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4"/>}
                  Update Password
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
