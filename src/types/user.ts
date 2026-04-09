
export type UserProfile = {
  id?: string;
  name?: string;
  email?: string;
  licenseKey?: string;
  isPaid?: boolean;
  planId?: 'pro' | 'standard' | 'enterprise';
  lifetimeTier?: 'lifetimeTier1' | 'lifetimeTier2' | 'lifetimeTier3' | 'lifetimeTier4';
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  updatedAt?: Date;
  trialStatus?: 'free_trial' | 'trial_expired' | 'pro' | 'standard';
  trialStartDate?: Date;
  trialEndDate?: Date;
  lifetimeTierHistory?: Array<{
    tier: string;
    activatedAt: any;
    licenseKey: string;
  }>;
};
