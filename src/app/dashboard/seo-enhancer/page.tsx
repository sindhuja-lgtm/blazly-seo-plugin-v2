'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Obsolete route. SEO enhancement is now built directly into the AI Blog Writer workflow.
 */
export default function SeoEnhancerRedirect() {
  const router = useRouter();
  
  useEffect(() => {
    router.replace('/dashboard');
  }, [router]);

  return null;
}
