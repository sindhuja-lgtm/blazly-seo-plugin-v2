import { NextResponse } from 'next/server';
import { deleteGSCConnection } from '@/lib/firebase/firestoreService';

export async function POST(request: Request) {
  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    await deleteGSCConnection(userId);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error disconnecting GSC:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
