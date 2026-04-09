
import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { auth } from '@/lib/firebase';

export async function POST(request: Request) {
  const { priceId, userId, transaction_id } = await request.json();

  if (!userId) {
    return new NextResponse('Unauthorized: User ID is required', { status: 401 });
  }

  if (!priceId) {
    return new NextResponse('Bad Request: Price ID is required', { status: 400 });
  }

  if (!transaction_id) {
    return new NextResponse('Bad Request: Transaction ID is required', { status: 400 });
  }

  try {
    const checkoutSession = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      // Pass the user ID and transaction ID in metadata for webhook handling.
      metadata: {
        userId,
        transaction_id,
      },
      success_url: `${request.headers.get('origin')}/dashboard/upgrade?payment=success&session_id={CHECKOUT_SESSION_ID}&transaction_id=${transaction_id}`,
      cancel_url: `${request.headers.get('origin')}/dashboard/upgrade`,
    });

    if (!checkoutSession.url) {
      return new NextResponse('Internal Server Error: Could not create checkout session', { status: 500 });
    }

    return NextResponse.json({ url: checkoutSession.url });

  } catch (error: any) {
    console.error('Error creating Stripe checkout session:', error);
    return new NextResponse(`Internal Server Error: ${error.message}`, { status: 500 });
  }
}
