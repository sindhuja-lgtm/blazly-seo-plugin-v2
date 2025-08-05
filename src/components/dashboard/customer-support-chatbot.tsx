
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, X, Send, User, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { askSupportAgent } from '@/ai/flows/customer-support-flow';
import { cn } from '@/lib/utils';
import { Logo } from '../icons/logo';

type Message = {
  role: 'user' | 'model';
  content: string;
};

export function CustomerSupportChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'model',
      content: "Hello! I'm the Blazly SEO support assistant. How can I help you understand our features today?",
    },
  ]);
  const [input, setInput] = useState('');
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const supportMutation = useMutation({
    mutationFn: (messageHistory: Message[]) => {
      const lastMessage = messageHistory[messageHistory.length - 1];
      if (lastMessage.role !== 'user') throw new Error('Last message must be from user');
      
      // Pass the new message and the history leading up to it
      return askSupportAgent({ 
        message: lastMessage.content, 
        history: messageHistory.slice(0, -1) // Send all messages except the last one as history
      });
    },
    onSuccess: (data) => {
      setMessages((prev) => [...prev, { role: 'model', content: data.response }]);
    },
    onError: (error) => {
      setMessages((prev) => [
        ...prev,
        { role: 'model', content: `Sorry, I ran into an error. Please try again. ${error.message}` },
      ]);
    },
  });

  const handleSend = () => {
    if (input.trim() === '') return;

    const newMessage: Message = { role: 'user', content: input };
    const updatedMessages = [...messages, newMessage];
    setMessages(updatedMessages);
    setInput('');

    supportMutation.mutate(updatedMessages);
  };

  const scrollToBottom = () => {
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  return (
    <>
      <div className="fixed bottom-6 right-6 z-50">
        <motion.div
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ duration: 0.5, type: 'spring' }}
        >
          <Button
            size="icon"
            className="w-16 h-16 rounded-full shadow-lg cta-button"
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Toggle support chatbot"
          >
            {isOpen ? <X className="h-8 w-8" /> : <Bot className="h-8 w-8" />}
          </Button>
        </motion.div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-24 right-6 z-40"
          >
            <Card className="w-96 shadow-2xl border-2 border-primary/50">
              <CardHeader className="text-center">
                <CardTitle className="flex items-center justify-center gap-2">
                    <Logo width={24} height={24} variant="dark"/>
                    Blazly SEO Support
                </CardTitle>
                <CardDescription>Ask me anything about the app!</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-96 pr-4" ref={scrollAreaRef}>
                  <div className="space-y-4">
                    {messages.map((message, index) => (
                      <div
                        key={index}
                        className={cn(
                          'flex items-start gap-3',
                          message.role === 'user' ? 'justify-end' : 'justify-start'
                        )}
                      >
                        {message.role === 'model' && (
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-primary text-primary-foreground">
                              <Bot className="h-5 w-5" />
                            </AvatarFallback>
                          </Avatar>
                        )}
                        <div
                          className={cn(
                            'max-w-[80%] rounded-lg p-3 text-sm',
                            message.role === 'user'
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted'
                          )}
                        >
                          {message.content}
                        </div>
                        {message.role === 'user' && (
                          <Avatar className="h-8 w-8">
                            <AvatarFallback>
                              <User className="h-5 w-5" />
                            </AvatarFallback>
                          </Avatar>
                        )}
                      </div>
                    ))}
                    {supportMutation.isPending && (
                        <div className="flex items-start gap-3 justify-start">
                             <Avatar className="h-8 w-8">
                                <AvatarFallback className="bg-primary text-primary-foreground">
                                    <Bot className="h-5 w-5" />
                                </AvatarFallback>
                            </Avatar>
                            <div className="bg-muted rounded-lg p-3 text-sm">
                                <Loader2 className="h-5 w-5 animate-spin"/>
                            </div>
                        </div>
                    )}
                  </div>
                </ScrollArea>
                <div className="mt-4 flex items-center gap-2">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Type your message..."
                    disabled={supportMutation.isPending}
                  />
                  <Button onClick={handleSend} disabled={supportMutation.isPending}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
