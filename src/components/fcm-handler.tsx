'use client';

import { useEffect, useRef } from 'react';
import { app } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';

export function FcmHandler() {
  const { toast } = useToast();
  const initialized = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || initialized.current) return;
    initialized.current = true;

    const initFcm = async () => {
      try {
        // Dynamically import to avoid SSR issues
        const { getMessaging, getToken, onMessage } = await import('firebase/messaging');

        // Check if the service worker file exists before initializing
        const swResponse = await fetch('/firebase-messaging-sw.js', { method: 'HEAD' }).catch(() => null);
        if (!swResponse || !swResponse.ok) {
          console.log('FCM service worker not found, skipping FCM initialization.');
          return;
        }

        const messaging = getMessaging(app);

        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          console.log('Notification permission not granted.');
          return;
        }

        const currentToken = await getToken(messaging, {
          vapidKey: 'BKvmGf7vs9Hn8O7lyAsSOnllCP8t1fXLzEgK9iWNYVUW-Wbn5ZGeu66vUa9rOlyhniWVTVzqHHIiIG2D4XkDwXM',
        });

        if (currentToken) {
          console.log('FCM Token:', currentToken);
        }

        onMessage(messaging, (payload) => {
          toast({
            title: payload.notification?.title,
            description: payload.notification?.body,
          });
        });
      } catch (error) {
        // Silently handle FCM errors - push notifications are non-critical
        console.warn('FCM initialization skipped:', error instanceof Error ? error.message : error);
      }
    };

    initFcm();
  }, [toast]);

  return null;
}
