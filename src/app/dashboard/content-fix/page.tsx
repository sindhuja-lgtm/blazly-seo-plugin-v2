'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Obsolete route. Redirecting to the new AI Humanizer tool.
 */
export default function ContentFixRedirect() {
  const router = useRouter();
  
  useEffect(() => {
    router.replace('/dashboard/ai-humanizer');
  }, [router]);

  return null;
}
