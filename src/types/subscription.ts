
export type Subscription = {
    id: string;
    userId: string;
    planId: string;
    planName: string;
    paypalSubscriptionId: string;
    status: 'active' | 'cancelled' | 'paused';
    createdAt: Date;
};
