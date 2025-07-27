
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, Award, Rocket, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer } from '@paypal/react-paypal-js';
import type { PayPalButtonsComponentProps } from '@paypal/react-paypal-js';
import { Loader2 } from 'lucide-react';


const monthlyPlans = [
  {
    name: 'Free',
    price: '$0',
    description: 'Perfect for getting started and exploring the core features.',
    features: [
      '10 keyword searches per day',
      '10 AI blogs per month',
      '3 Content Strategies per month',
      'No CMS integration',
    ],
    cta: 'Your Current Plan',
    isCurrent: true,
  },
  {
    name: 'Standard',
    price: '$49',
    description: 'For content creators and marketers scaling their output.',
    features: [
      'Unlimited keyword searches',
      'Unlimited AI blog generation',
      '10 Enhanced Strategies per month',
      'WordPress CMS integration',
    ],
    cta: 'Start Trial',
    paypalPlanId: 'P-2B631322RW341842ANCC6QZI',
    style: {
        shape: 'rect',
        color: 'blue',
        layout: 'horizontal',
        label: 'paypal',
    },
    useCustomButton: true,
  },
  {
    name: 'Pro',
    price: '$99',
    description: 'The ultimate hack to grow faster and save plenty of time',
    features: [
      'Unlimited keyword searches',
      'Unlimited AI blog generation',
      'Unlimited Enhanced Strategies',
      '1:1 onboarding call with SEO suggestions',
      'Webflow & WordPress CMS integration',
      'Dedicated support for guaranteed ranking',
    ],
    cta: 'Upgrade to Pro',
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
          '3 Content Strategies per month',
          'No CMS integration',
        ],
        cta: 'Your Current Plan',
        isCurrent: true,
    },
    {
        name: 'Standard',
        price: '$40',
        description: 'Billed annually. Save 20%!',
        features: [
          'Unlimited keyword searches',
          'Unlimited AI blog generation',
          '10 Enhanced Strategies per month',
          'WordPress CMS integration',
        ],
        cta: 'Upgrade to Standard',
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
        price: '$90',
        description: 'The ultimate hack to grow faster and save plenty of time',
        features: [
          'Unlimited keyword searches',
          'Unlimited AI blog generation',
          'Unlimited Enhanced Strategies',
          '1:1 onboarding call with SEO suggestions',
          'Webflow & WordPress CMS integration',
          'Dedicated support for guaranteed ranking',
        ],
        cta: 'Upgrade to Pro',
        isPrimary: true,
        paypalPlanId: 'P-8HJ05371PW672811LNCC6VWI',
        style: {
            shape: 'rect',
            color: 'blue',
            layout: 'horizontal',
            label: 'paypal'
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
    planId: string;
    ctaText: string;
    isPrimary?: boolean;
    disabled?: boolean;
    style?: PayPalButtonsComponentProps['style'];
    useCustomButton?: boolean;
}
  
const PayPalSubscriptionButton = ({ planId, ctaText, isPrimary = false, disabled = false, style, useCustomButton = false }: PayPalSubscriptionButtonProps) => {
    const [{ isPending }] = usePayPalScriptReducer();
    const paypalButtonContainerRef = useRef<HTMLDivElement>(null);
  
    useEffect(() => {
        if (useCustomButton || disabled || !paypalButtonContainerRef.current || isPending || !window.paypal?.Buttons) return;
  
        // Clear container before rendering new button
        paypalButtonContainerRef.current.innerHTML = '';
        
        // Manually render PayPal button if not using custom one
        window.paypal.Buttons({
            style: {
            layout: 'vertical',
            label: 'subscribe',
            ...style
            },
            createSubscription: (data, actions) => {
            return actions.subscription.create({
                plan_id: planId,
            });
            },
            onApprove: (data, actions) => {
            alert(`Subscription successful! Subscription ID: ${data.subscriptionID}`);
            console.log('Subscription successful:', data);
            return Promise.resolve();
            },
        }).render(paypalButtonContainerRef.current);
  
    }, [isPending, planId, style, useCustomButton, disabled]);
  
    if (disabled) {
      return (
        <Button className={cn('w-full text-lg py-6 font-bold')} disabled>
          Your Current Plan
        </Button>
      );
    }
  
    if (useCustomButton) {
      return (
        <div className="relative w-full">
          <Button
            className={cn('w-full text-lg py-6 font-bold', isPrimary ? 'cta-button' : '')}
            variant={isPrimary ? 'default' : 'outline'}
            onClick={() => {
                const paypalButton = document.querySelector<HTMLElement>(`#paypal-button-container-${planId} [role="button"]`);
                paypalButton?.click();
            }}
          >
            {ctaText}
          </Button>
          <div id={`paypal-button-container-${planId}`} className="hidden">
            <PayPalButtons
              style={{ layout: 'vertical' }}
              createSubscription={(data, actions) => actions.subscription.create({ plan_id: planId })}
              onApprove={(data, actions) => {
                alert(`Subscription successful! Subscription ID: ${data.subscriptionID}`);
                console.log('Subscription successful:', data);
                return Promise.resolve();
              }}
              key={planId} // Ensure re-render on planId change
            />
          </div>
        </div>
      );
    }
  
    // Default rendering in a div
    return <div ref={paypalButtonContainerRef} className="w-full"></div>;
};


const PricingCard = ({ plan, useCustomButton = false }: { plan: (typeof monthlyPlans[0] | typeof annualPlans[0]) & { paypalPlanId?: string; style?: PayPalButtonsComponentProps['style'], useCustomButton?: boolean }, useCustomButton?: boolean }) => (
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
                planId={plan.paypalPlanId || ''} 
                ctaText={plan.cta} 
                isPrimary={plan.isPrimary}
                disabled={plan.isCurrent}
                style={plan.style}
                useCustomButton={plan.useCustomButton}
             />
        </CardFooter>
    </Card>
);

function PricingContent() {
    const [billingCycle, setBillingCycle] = useState<'monthly' | 'annually'>('annually');
    const [{ isPending }] = usePayPalScriptReducer();

    return (
        <div className="container mx-auto py-12 px-4 md:px-6 lg:px-8">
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
                         <PricingCard key={plan.name} plan={plan} />
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
                    {annualPlans.map((plan) => (
                        <PricingCard key={plan.name} plan={plan} />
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
