
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, Award, Rocket, Star, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer } from '@paypal/react-paypal-js';
import type { PayPalButtonsComponentProps } from '@paypal/react-paypal-js';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { addUserSubscription, getUserProfile } from '@/lib/firebase/firestoreService';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import type { UserProfile } from '@/types/user';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';


const monthlyPlans = [
  {
    name: 'Free',
    price: '$0',
    description: 'Perfect for getting started and exploring the core features.',
    features: [
      '10 keyword searches per day',
      '10 AI blogs per month',
      'AI text humanization',
      'SEO optimization',
      '3 Content Strategies per month',
      'No CMS integration',
    ],
    cta: 'Your Current Plan',
    isCurrent: true,
  },
  {
    name: 'Standard',
    planId: 'standard',
    price: '$49',
    description: 'For content creators and marketers scaling their output.',
    features: [
      'Unlimited keyword searches',
      'Unlimited AI blog generation',
      'AI text humanization',
      'SEO optimization',
      '10 Enhanced Strategies per month',
      'WordPress CMS integration',
    ],
    cta: 'Subscribe',
    paypalPlanId: 'P-2B631322RW341842ANCC6QZI',
    style: {
        shape: 'rect',
        color: 'blue',
        layout: 'horizontal',
        label: 'subscribe',
    },
  },
  {
    name: 'Pro',
    planId: 'pro',
    price: '$99',
    description: 'The ultimate hack to grow faster and save plenty of time',
    features: [
      'Unlimited keyword searches',
      'Unlimited AI blog generation',
      'AI text humanization',
      'SEO optimization',
      'Unlimited Enhanced Strategies',
      '1:1 onboarding call with SEO suggestions',
      'Webflow & WordPress CMS integration',
      'Dedicated support for guaranteed ranking',
    ],
    cta: 'Subscribe',
    isPrimary: true,
    paypalPlanId: 'P-2WN41697HL879971LNCC6SZQ',
    style: {
        shape: 'rect',
        color: 'blue',
        layout: 'horizontal',
        label: 'paypal'
    }
  },
];

const annualPlans = [
    {
        name: 'Free',
        price: '$0',
        description: 'Perfect for getting started and exploring the core features.',
        features: [
          '10 keyword searches per day',
          '10 AI blogs per month',
          'AI text humanization',
          'SEO optimization',
          '3 Content Strategies per month',
          'No CMS integration',
        ],
        cta: 'Your Current Plan',
        isCurrent: true,
    },
    {
        name: 'Standard',
        planId: 'standard',
        price: '$40',
        description: 'Billed annually. Save 20%!',
        features: [
          'Unlimited keyword searches',
          'Unlimited AI blog generation',
          'AI text humanization',
          'SEO optimization',
          '10 Enhanced Strategies per month',
          'WordPress CMS integration',
        ],
        cta: 'Subscribe',
        paypalPlanId: 'P-93550320Y0709293PNCC6UTY',
        style: {
            shape: 'rect',
            color: 'blue',
            layout: 'horizontal',
            label: 'paypal'
        }
    },
    {
        name: 'Pro',
        planId: 'pro',
        price: '$90',
        description: 'The ultimate hack to grow faster and save plenty of time',
        features: [
          'Unlimited keyword searches',
          'Unlimited AI blog generation',
          'AI text humanization',
          'SEO optimization',
          'Unlimited Enhanced Strategies',
          '1:1 onboarding call with SEO suggestions',
          'Webflow & WordPress CMS integration',
          'Dedicated support for guaranteed ranking',
        ],
        cta: 'Subscribe',
        isPrimary: true,
        paypalPlanId: 'P-8HJ05371PW672811LNCC6VWI',
        style: {
            shape: 'rect',
            color: 'blue',
            layout: 'horizontal',
            label: 'subscribe'
        }
    },
];


const Feature = ({ children, included = true }: { children: React.ReactNode, included?: boolean }) => (
  <li className="flex items-center gap-3">
    {included ? (
      <CheckCircle2 className="h-5 w-5 text-green-500 flex-shrink-0" />
    ) : (
      <CheckCircle2 className="h-5 w-5 text-muted-foreground flex-shrink-0" />
    )}
    <span className={cn(!included && 'text-muted-foreground')}>
      {children}
    </span>
  </li>
);

interface PayPalSubscriptionButtonProps {
    paypalPlanId: string;
    planName: string;
    ctaText: string;
    isPrimary?: boolean;
    disabled?: boolean;
    style?: PayPalButtonsComponentProps['style'];
    useCustomButton?: boolean;
}
  
const PayPalSubscriptionButton = ({ paypalPlanId, planName, ctaText, isPrimary = false, disabled = false, style }: PayPalSubscriptionButtonProps) => {
    const { currentUser } = useAuth();
    const { toast } = useToast();
    const router = useRouter();

    const addSubscriptionMutation = useMutation({
        mutationFn: addUserSubscription,
        onSuccess: () => {
          toast({
            title: 'Subscription Successful!',
            description: 'Your plan has been upgraded. Redirecting to dashboard...',
          });
          router.push('/dashboard');
        },
        onError: (error) => {
          toast({
            title: 'Failed to Save Subscription',
            description: error.message,
            variant: 'destructive',
          });
        },
    });

    if (disabled) {
      return (
        <Button className={cn('w-full text-lg py-6 font-bold')} disabled>
          Your Current Plan
        </Button>
      );
    }
  
    return (
        <div className="w-full">
            <PayPalButtons
                style={{ layout: 'vertical', label: 'subscribe', ...style }}
                createSubscription={(data, actions) => actions.subscription.create({ plan_id: paypalPlanId })}
                onApprove={async (data, actions) => {
                    if (!currentUser) {
                        toast({ title: 'Error', description: 'You must be logged in to subscribe.', variant: 'destructive' });
                        router.push('/login');
                        return;
                    }
                    console.log('Subscription successful:', data);
                    await addSubscriptionMutation.mutateAsync({
                        userId: currentUser.uid,
                        paypalSubscriptionId: data.subscriptionID,
                        planId: paypalPlanId,
                        planName: planName,
                        status: 'active',
                    });
                }}
                key={paypalPlanId}
            />
        </div>
    );
};


const PricingCard = ({ plan, userPlanId }: { plan: (typeof monthlyPlans[0] | typeof annualPlans[0]) & { paypalPlanId?: string; planId?: string; style?: PayPalButtonsComponentProps['style'] }, userPlanId?: string | null }) => {
    const isCurrentPlan = plan.isCurrent || (plan.planId && plan.planId === userPlanId);

    return (
        <Card
            className={cn(
            'shadow-lg hover:shadow-2xl transition-shadow duration-300 flex flex-col',
            plan.isPrimary && 'border-primary border-2 ring-4 ring-primary/20'
            )}
        >
            <CardHeader className="p-8">
                {plan.name === 'Free' && (
                    <div className="flex justify-center">
                        <div className="inline-flex items-center gap-2 bg-secondary text-secondary-foreground font-semibold px-4 py-1 rounded-full mb-4">
                            <Rocket className="h-4 w-4" />
                            Get Started
                        </div>
                    </div>
                )}
                {plan.name === 'Standard' && (
                    <div className="flex justify-center">
                        <div className="inline-flex items-center gap-2 bg-primary/10 text-primary font-semibold px-4 py-1 rounded-full mb-4">
                            <Award className="h-4 w-4" />
                            Best Value
                        </div>
                    </div>
                )}
                {plan.isPrimary && plan.name === 'Pro' && (
                    <div className="flex justify-center">
                        <div className="inline-flex items-center gap-2 bg-primary/10 text-primary font-semibold px-4 py-1 rounded-full mb-4">
                            <Star className="h-4 w-4" />
                            Most Popular
                        </div>
                    </div>
                )}
                
                <CardTitle className="text-3xl text-center font-bold">{plan.name}</CardTitle>
                <div className="text-center mt-2">
                    <span className="text-5xl font-extrabold">{plan.price}</span>
                    <span className="text-lg text-muted-foreground">/month</span>
                </div>
                <CardDescription className="text-center mt-4 h-12">{plan.description}</CardDescription>
            </CardHeader>
            <CardContent className="p-8 pt-0 flex-grow">
                <ul className="space-y-4">
                    {plan.features.map((feature, index) => {
                    const isGuaranteed = feature.toLowerCase().includes('guaranteed');
                    return (
                        <Feature key={index} included={!feature.toLowerCase().startsWith('no ')}>
                            {isGuaranteed ? (
                            <span className="flex items-center gap-2">
                                {feature}
                                <Badge variant="default" className="bg-gradient-electric-sapphire text-white"><Award className="h-3 w-3 mr-1"/>PRO</Badge>
                            </span>
                            ) : (
                            feature
                            )}
                        </Feature>
                    );
                    })}
                </ul>
            </CardContent>
            <CardFooter className="p-8 pt-0 w-full justify-center">
                <PayPalSubscriptionButton 
                    paypalPlanId={plan.paypalPlanId || ''} 
                    planName={plan.name}
                    ctaText={plan.cta} 
                    isPrimary={plan.isPrimary}
                    disabled={isCurrentPlan}
                    style={plan.style}
                />
            </CardFooter>
        </Card>
    );
};

function PricingContent() {
    const { currentUser } = useAuth();
    const [billingCycle, setBillingCycle] = useState<'monthly' | 'annually'>('annually');
    const [{ isPending }] = usePayPalScriptReducer();

    const { data: profile, isLoading } = useQuery<UserProfile | null, Error>({
        queryKey: ['userProfile', currentUser?.uid],
        queryFn: () => getUserProfile(currentUser!.uid),
        enabled: !!currentUser,
    });

    if (isLoading) {
        return (
            <div className="flex justify-center items-center h-64">
                <Loader2 className="w-12 h-12 animate-spin text-primary" />
            </div>
        );
    }
    
    return (
        <div className="container mx-auto py-12 px-4 md:px-6 lg:px-8">
            {profile?.isPaid && (
                <Alert className="mb-8 max-w-4xl mx-auto border-green-500/50 bg-green-500/10 text-green-200">
                    <ShieldCheck className="h-5 w-5 text-green-400" />
                    <AlertTitle className="font-bold text-lg text-green-300">
                        You have a Lifetime {profile.planId === 'pro' ? 'Pro' : 'Standard'} Plan!
                    </AlertTitle>
                    <AlertDescription>
                        Thank you for your support. All features of your plan are permanently unlocked.
                    </AlertDescription>
                </Alert>
            )}

            <div className="text-center mb-8">
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">
                Find the Perfect Plan
                </h1>
                <p className="mt-4 max-w-2xl mx-auto text-lg text-muted-foreground">
                Unlock more power and take your content strategy to the next level. Choose the plan that fits your needs.
                </p>
            </div>
            
            <div className="flex items-center justify-center space-x-4 mb-10">
                <Label htmlFor="billing-cycle" className={cn("font-semibold", billingCycle === 'monthly' ? 'text-primary' : 'text-muted-foreground')}>
                    Monthly
                </Label>
                <Switch
                    id="billing-cycle"
                    checked={billingCycle === 'annually'}
                    onCheckedChange={(checked) => setBillingCycle(checked ? 'annually' : 'monthly')}
                />
                <Label htmlFor="billing-cycle" className={cn("font-semibold", billingCycle === 'annually' ? 'text-primary' : 'text-muted-foreground')}>
                    Annually
                </Label>
            </div>

            {isPending ? (
                <div className="flex justify-center items-center h-64">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                </div>
            ) : billingCycle === 'monthly' ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
                    {monthlyPlans.map((plan) => (
                         <PricingCard key={plan.name} plan={plan} userPlanId={profile?.planId}/>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
                    {annualPlans.map((plan) => (
                        <PricingCard key={plan.name} plan={plan} userPlanId={profile?.planId} />
                    ))}
                </div>
            )}
        </div>
    );
}

export default function UpgradePage() {
  const paypalClientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || 'AbbEsqiwwZcIW6f8GsxO62UPQ2ifN6-O0GVZlFUy_biXlrlwF0fR-JaYvDoqC3Wm_DFBHdHJbGEnJTA2';

  if (!paypalClientId) {
    return (
        <div className="container mx-auto py-12 px-4 md:px-6 lg:px-8 text-center">
            <h2 className="text-2xl font-bold text-destructive">Configuration Error</h2>
            <p className="text-muted-foreground">PayPal Client ID is not configured. Please set NEXT_PUBLIC_PAYPAL_CLIENT_ID in your environment variables.</p>
        </div>
    )
  }

  return (
    <PayPalScriptProvider options={{ clientId: paypalClientId, intent: 'subscription', vault: true }}>
        <PricingContent />
    </PayPalScriptProvider>
  );
}
