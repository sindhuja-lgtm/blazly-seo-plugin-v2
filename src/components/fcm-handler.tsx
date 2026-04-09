
'use client';

import { useEffect } from 'react';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';
import { app } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';

export function FcmHandler() {
  const { toast } = useToast();

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      const messaging = getMessaging(app);

      const requestPermission = async () => {
        try {
          const permission = await Notification.requestPermission();
          if (permission === 'granted') {
            console.log('Notification permission granted.');
            
            const currentToken = await getToken(messaging, {
              vapidKey: 'BKvmGf7vs9Hn8O7lyAsSOnllCP8t1fXLzEgK9iWNYVUW-Wbn5ZGeu66vUa9rOlyhniWVTVzqHHIiIG2D4XkDwXM',
            });

            if (currentToken) {
              console.log('FCM Token:', currentToken);
              // Here you would typically send this token to your server
              // to store it against the user's profile.
            } else {
              console.log('No registration token available. Request permission to generate one.');
            }
          } else {
            console.log('Unable to get permission to notify.');
          }
        } catch (error) {
          console.error('An error occurred while requesting permission or getting the token.', error);
        }
      };

      requestPermission();

      const unsubscribe = onMessage(messaging, (payload) => {
        console.log('Message received. ', payload);
        toast({
          title: payload.notification?.title,
          description: payload.notification?.body,
        });
      });

      return () => {
        unsubscribe();
      };
    }
  }, []);

  return null; // This component doesn't render anything
}
