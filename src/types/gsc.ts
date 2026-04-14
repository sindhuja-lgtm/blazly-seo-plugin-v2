export interface GSCProperty {
  propertyUrl: string;
  propertyType: 'domain' | 'url-prefix';
  verified: boolean;
  connectedAt: Date;
  originalPropertyUrl?: string;
}

export interface GSCConnection {
  id?: string;
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  properties: GSCProperty[];
  selectedProperty?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface GSCPerformanceRow {
  query?: string;
  page?: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  device?: string;
  country?: string;
}
