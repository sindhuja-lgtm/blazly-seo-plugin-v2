
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { manageUserSubscription } from '@/lib/firebase/firestoreService';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const body = await request.text();
  const signature = (await headers()).get('Stripe-Signature') ?? '';

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (error: any) {
    console.error(`Webhook signature verification failed: ${error.message}`);
    return new NextResponse(`Webhook Error: ${error.message}`, { status: 400 });
  }

  const session = event.data.object as any;

  if (event.type === 'checkout.session.completed') {
    if (!session?.metadata?.userId) {
      console.error('Webhook Error: Missing userId in checkout session metadata.');
      return new NextResponse('Webhook Error: Missing userId metadata', { status: 400 });
    }

    if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
        console.log('Checkout session completed but payment not confirmed.');
        return new NextResponse('Payment not confirmed', { status: 200 });
    }

    try {
      const subscription = await stripe.subscriptions.retrieve(session.subscription);
      
      await manageUserSubscription({
        userId: session.metadata.userId,
        stripeCustomerId: subscription.customer as string,
        stripeSubscriptionId: subscription.id,
        isSubscribed: true,
        planId: subscription.items.data[0]?.price?.id,
      });

    } catch (error: any) {
      console.error(`Error handling checkout session: ${error.message}`);
      return new NextResponse(`Webhook Handler Error: ${error.message}`, { status: 500 });
    }
  }

  if (event.type === 'customer.subscription.deleted' || event.type === 'customer.subscription.updated') {
    try {
      await manageUserSubscription({
        stripeSubscriptionId: session.id,
        isSubscribed: ['active', 'trialing'].includes(session.status),
        planId: session.items.data[0]?.price?.id,
      });
    } catch (error: any) {
      console.error(`Error handling subscription update/delete: ${error.message}`);
      return new NextResponse(`Webhook Handler Error: ${error.message}`, { status: 500 });
    }
  }


  return NextResponse.json({ received: true });
}
