
'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, Award, Rocket, Star, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { getUserProfile } from '@/lib/firebase/firestoreService';
import type { UserProfile } from '@/types/user';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { PRO_USERS } from '@/lib/constants';

declare global {
  interface Window {
    dataLayer: any[];
  }
}

const plans = {
    monthly: [
        {
            name: 'Free',
            price: '$0',
            description: 'Perfect for getting started and exploring the core features.',
            features: [
              '3 AI blogs per day',
              'AI Text Humanizer',
              'On-Page SEO Enhancer',
              'Plagiarism Checker',
              'No CMS Integration',
              'No Strategy Tools',
              'No Bulk Generation',
            ],
            cta: 'Your Current Plan',
            isCurrent: true,
        },
        {
            name: 'Standard',
            planId: 'standard',
            priceId: 'price_1SoJa2Bb9vurwv8FschJLMYV',
            price: '$49',
            description: 'For content creators and marketers scaling their output.',
            features: [
              '30 SEO optimized blog generation / Month',
              'Tone Selection',
              'Keyword Density Filter',
              'AI-Enabled Keyword Research',
              'Blog competitor Comparison Table',
              'Pillar & Cluster Blog Generation (50+ ranking probability)',
              'AI Content Detector',
              'Plagiarism Checker',
              'Plagiarism-Free Writing',
              'SEO Checker',
              'SEO Optimization',
              'Direct blog publishing',
            ],
            cta: 'Subscribe Standard',
        },
        {
            name: 'Pro',
            planId: 'pro',
            priceId: 'price_1SoLGYBb9vurwv8Fhu51r5Wd',
            price: '$99',
            description: 'The ultimate hack to grow faster and save plenty of time',
            features: [
                '90 SEO optimized blog generation / Month / Website',
                'NLP Recommendations',
                'Tone Selection',
                'Keyword Density Filter',
                'AI-Enabled Keyword Research',
                'Blog competitor Comparison Table',
                'Pillar & Cluster Blog Generation (90+ ranking probability)',
                'Blog Bulk Generator (CSV): Generate up to 100 blogs per run, up to 10 runs per month',
                'Image Generation for all Blogs',
                'AI Content Detector',
                'Humanization',
                'Plagiarism Checker',
                'Plagiarism-Free Writing',
                'SEO Checker',
                'SEO Optimization',
                'Brain – Train Your Own AI (Knwoledge base)',
                'WordPress Integration up to 3 websites',
                'Woebflow Integration up to 3 websites',
                'Direct blog publishing',
                'Direct blog scheduling',
            ],
            cta: 'Subscribe Pro',
            isPrimary: true,
        },
        {
            name: 'Enterprise',
            planId: 'enterprise',
            price: 'Custom',
            description: 'For large teams with custom integration and support needs.',
            features: [
              'Everything in Pro, plus:',
              'Bulk Article Generation from CSV (up to 500 blogs)',
              'Custom CMS Integration',
              'Unlimited Domain Integrations',
              'Dedicated Account Manager',
              'Priority Support',
            ],
            cta: 'Contact Sales',
        }
    ],
    annually: [
        {
            name: 'Free',
            price: '$0',
            description: 'Perfect for getting started and exploring the core features.',
            features: [
              '3 AI blogs per day',
              'AI Text Humanizer',
              'On-Page SEO Enhancer',
              'Plagiarism Checker',
              'No CMS Integration',
              'No Strategy Tools',
              'No Bulk Generation',
            ],
            cta: 'Your Current Plan',
            isCurrent: true,
        },
        {
            name: 'Standard',
            planId: 'standard',
            priceId: 'price_1SoJayBb9vurwv8FAZzqTTqL',
            price: '$40',
            description: 'Billed annually. Save 20%!',
            features: [
              '30 SEO optimized blog generation / Month',
              'Tone Selection',
              'Keyword Density Filter',
              'AI-Enabled Keyword Research',
              'Blog competitor Comparison Table',
              'Pillar & Cluster Blog Generation (50+ ranking probability)',
              'AI Content Detector',
              'Plagiarism Checker',
              'Plagiarism-Free Writing',
              'SEO Checker',
              'SEO Optimization',
              'Direct blog publishing',
            ],
            cta: 'Subscribe Standard',
        },
        {
            name: 'Pro',
            planId: 'pro',
            priceId: 'price_1SoJcMBb9vurwv8Ftm7EIhYp',
            price: '$90',
            description: 'The ultimate hack to grow faster and save plenty of time',
            features: [
                '90 SEO optimized blog generation / Month / Website',
                'NLP Recommendations',
                'Tone Selection',
                'Keyword Density Filter',
                'AI-Enabled Keyword Research',
                'Blog competitor Comparison Table',
                'Pillar & Cluster Blog Generation (90+ ranking probability)',
                'Blog Bulk Generator (CSV): Generate up to 100 blogs per run, up to 10 runs per month',
                'Image Generation for all Blogs',
                'AI Content Detector',
                'Humanization',
                'Plagiarism Checker',
                'Plagiarism-Free Writing',
                'SEO Checker',
                'SEO Optimization',
                'Brain – Train Your Own AI (Knwoledge base)',
                'WordPress Integration up to 3 websites',
                'Woebflow Integration up to 3 websites',
                'Direct blog publishing',
                'Direct blog scheduling',
            ],
            cta: 'Subscribe Pro',
            isPrimary: true,
        },
        {
            name: 'Enterprise',
            planId: 'enterprise',
            price: 'Custom',
            description: 'For large teams with custom integration and support needs.',
            features: [
              'Everything in Pro, plus:',
              'Bulk Article Generation from CSV (up to 500 blogs)',
              'Custom CMS Integration',
              'Unlimited Domain Integrations',
              'Dedicated Account Manager',
              'Priority Support',
            ],
            cta: 'Contact Sales',
        }
    ]
};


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

const PricingCard = ({ plan, userPlanId, onSubscribe, isSubscribing, billingCycle, isTrialActive, trialPlan }: { plan: (typeof plans.monthly[0]), userPlanId?: string, onSubscribe: (params: {priceId: string, transaction_id: string}) => void, isSubscribing: boolean, billingCycle: 'monthly' | 'annually', isTrialActive: boolean, trialPlan?: string }) => {
    const isCurrentPlan = plan.planId === userPlanId;
    const isFreePlanAndUserHasNoPlan = plan.name === 'Free' && !userPlanId && !trialPlan;
    const isActiveTrialPlan = isTrialActive && plan.planId === trialPlan;

    const handleCtaClick = () => {
        if (plan.priceId) {
            const isAnnual = billingCycle === 'annually';
            const transaction_id = `T_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            
            let eventData;
            
            if (plan.name === 'Standard' || plan.name === 'Pro') {
                const monthlyPrice = parseInt(plan.price.replace('$', ''));
                const value = isAnnual ? monthlyPrice * 12 : monthlyPrice;
                let itemId;
                let price;

                if(plan.name === 'Standard') {
                    itemId = isAnnual ? 'plan_blazly_seo_standard_annual' : 'plan_blazly_seo_std_monthly';
                    price = isAnnual ? 480.00 : 49.00;
                } else { // Pro
                    itemId = isAnnual ? 'plan_blazly_seo_pro_annual' : 'plan_blazly_seo_pro_monthly';
                    price = isAnnual ? 980.00 : 99.00;
                }

                eventData = {
                    event: "purchase",
                    ecommerce: {
                        transaction_id: transaction_id,
                        currency: "USD",
                        value: value,
                        items: [{
                            item_id: itemId,
                            item_name: `Blazly SEO ${plan.name}`,
                            item_variant: isAnnual ? "Annual" : "Monthly",
                            item_category: "SEO",
                            price: price,
                            quantity: 1
                        }]
                    }
                };

                if (typeof window !== 'undefined' && window.dataLayer) {
                    window.dataLayer.push(eventData);
                }
            }

            onSubscribe({priceId: plan.priceId, transaction_id});

        } else if (plan.name === 'Enterprise') {
            window.open('https://calendly.com/jerry-blazly/30min', '_blank');
        }
    };

    return (
        <Card
            className={cn(
            'transition-all duration-300 flex flex-col relative overflow-hidden',
            plan.isPrimary && 'border-primary/50 border-2 shadow-glow'
            )}
        >
            {plan.isPrimary && (
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-primary" />
            )}
            <CardHeader className="p-8">
                {plan.name === 'Free' && (
                    <div className="flex justify-center">
                        <div className="inline-flex items-center gap-2 bg-secondary text-secondary-foreground font-semibold px-4 py-1 rounded-sm mb-4 text-xs uppercase tracking-wider">
                            <Rocket className="h-3.5 w-3.5" />
                            {isTrialActive && !trialPlan ? 'Free Trial' : 'Get Started'}
                        </div>
                    </div>
                )}
                {isActiveTrialPlan && (
                    <div className="flex justify-center">
                        <div className="inline-flex items-center gap-2 bg-gradient-subtle text-primary font-semibold px-4 py-1 rounded-sm mb-4 text-xs uppercase tracking-wider">
                            <Rocket className="h-3.5 w-3.5" />
                            Active Trial
                        </div>
                    </div>
                )}
                
                <CardTitle className="text-2xl text-center font-bold">{plan.name}</CardTitle>
                <div className="text-center mt-3">
                    <span className="text-5xl font-extrabold tracking-tight">{plan.price}</span>
                    {plan.price !== 'Custom' && plan.price !== '$0' && <span className="text-base text-muted-foreground">/month</span>}
                </div>
                <CardDescription className="text-center mt-4 h-12">{plan.description}</CardDescription>
            </CardHeader>
            <CardContent className="p-8 pt-0 flex-grow">
                <ul className="space-y-3">
                    {plan.features.map((feature, index) => {
                    const isGuaranteed = feature.toLowerCase().includes('guaranteed');
                    return (
                        <Feature key={index} included={!feature.toLowerCase().startsWith('no ')}>
                            {isGuaranteed ? (
                            <span className="flex items-center gap-2">
                                {feature}
                                <Badge variant="default"><Award className="h-3 w-3 mr-1"/>PRO</Badge>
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
                <Button 
                    className={cn('w-full text-base py-6 font-bold', !plan.isPrimary && 'bg-foreground text-background hover:bg-foreground/90 rounded-none shadow-none')} 
                    disabled={isCurrentPlan || isFreePlanAndUserHasNoPlan || isActiveTrialPlan || isSubscribing}
                    onClick={handleCtaClick}
                >
                    {isSubscribing && plan.priceId ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                    {isCurrentPlan || isFreePlanAndUserHasNoPlan || isActiveTrialPlan ? (isTrialActive && (plan.name === 'Free' || isActiveTrialPlan) ? 'Active Free Trial' : 'Your Current Plan') : plan.cta}
                </Button>
            </CardFooter>
        </Card>
    );
};

export default function UpgradePage() {
    const { currentUser } = useAuth();
    const [billingCycle, setBillingCycle] = useState<'monthly' | 'annually'>('annually');
    const { toast } = useToast();
    const router = useRouter();
    
    const { data: profile, isLoading } = useQuery<UserProfile | null, Error>({
        queryKey: ['userProfile', currentUser?.uid],
        queryFn: () => getUserProfile(currentUser!.uid),
        enabled: !!currentUser,
    });
    
    useEffect(() => {
        if (typeof window !== 'undefined' && window.dataLayer) {
            window.dataLayer.push({
                event: "view_item",
                ecommerce: {
                    currency: "USD",
                    value: 139,
                    items: [
                      {
                        item_id: "plan_blazly_seo_std_monthly",
                        item_name: "Blazly SEO Standard",
                        item_category: "SEO",
                        price: 49.00,
                        quantity: 1
                      },
                      {
                        item_id: "plan_blazly_seo_pro_monthly",
                        item_name: "Blazly SEO Pro",
                        item_category: "SEO",
                        price: 99.00,
                        quantity: 1
                      }
                    ]
                }
            });
        }
    }, []);

    const checkoutMutation = useMutation({
        mutationFn: async ({priceId, transaction_id}: {priceId: string, transaction_id: string}) => {
            if (!currentUser) throw new Error('You must be logged in to subscribe.');
            
            const response = await fetch('/api/create-checkout-session', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ priceId, userId: currentUser.uid, transaction_id }),
            });

            if (!response.ok) {
                const errorBody = await response.json();
                throw new Error(errorBody.message || 'Failed to create checkout session.');
            }

            return response.json();
        },
        onSuccess: (data) => {
            window.location.href = data.url;
        },
        onError: (error: any) => {
            toast({
                title: 'Subscription Error',
                description: error.message || 'Could not initiate the subscription process.',
                variant: 'destructive',
            });
        }
    });

    const hasLifetimeDeal = !!profile?.lifetimeTier;

    useEffect(() => {
        if (!isLoading && hasLifetimeDeal) {
            toast({
                title: "You have a lifetime plan!",
                description: "This page is not applicable for you. Redirecting to your profile.",
            });
            router.replace('/dashboard/profile');
        }
    }, [hasLifetimeDeal, isLoading, router, toast]);

    if (isLoading || hasLifetimeDeal) {
        return (
            <div className="flex justify-center items-center min-h-[calc(100vh-120px)]">
                <Loader2 className="w-12 h-12 animate-spin text-primary" />
            </div>
        );
    }
    
    const isProUserByEmail = PRO_USERS.includes(currentUser?.email || '');
    const userPlanId = isProUserByEmail ? 'pro' : profile?.planId;
    const plansToShow = billingCycle === 'monthly' ? plans.monthly : plans.annually;
    const isTrialActive = profile?.trialStatus === 'free_trial' || profile?.trialStatus === 'pro' || profile?.trialStatus === 'standard';
    const trialPlan = (profile?.trialStatus === 'pro' || profile?.trialStatus === 'free_trial') ? 'pro' : (profile?.trialStatus === 'standard' ? 'standard' : undefined);

    return (
        <div className="container mx-auto py-12 px-4 md:px-6 lg:px-8">
            <div className="text-center mb-8">
                <h1 className="text-4xl md:text-5xl font-extrabold">
                <span className="gradient-text">Find the Perfect Plan</span>
                </h1>
                {profile?.trialStatus && (
                    <div className="mt-4 flex flex-col items-center gap-2">
                        <Badge variant={isTrialActive ? "default" : "destructive"} className="text-sm px-4 py-1">
                            Trial Status: {isTrialActive ? "Active" : "Expired"} ({profile.trialStatus})
                        </Badge>
                        {isTrialActive && profile.trialEndDate && (
                            <p className="text-sm text-muted-foreground">
                                Your free trial ends on {format(profile.trialEndDate, 'PPP')}.
                            </p>
                        )}
                    </div>
                )}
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
            
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-stretch">
                {plansToShow.map((plan) => (
                    <PricingCard 
                        key={plan.name} 
                        plan={plan} 
                        userPlanId={userPlanId}
                        onSubscribe={checkoutMutation.mutate}
                        isSubscribing={checkoutMutation.isPending}
                        billingCycle={billingCycle}
                        isTrialActive={isTrialActive}
                        trialPlan={trialPlan}
                    />
                ))}
            </div>

        </div>
    );
}
