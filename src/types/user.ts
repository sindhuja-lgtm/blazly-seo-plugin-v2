
export type UserProfile = {
  name?: string;
  licenseKey?: string;
  isPaid?: boolean;
  planId?: 'pro' | 'standard';
  updatedAt?: Date;
};
