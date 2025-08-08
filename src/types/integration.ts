
export type IntegrationProvider = 'Webflow' | 'WordPress' | 'Wix';

export interface Integration {
    id: string;
    userId: string;
    provider: IntegrationProvider;
    credentials: {
        apiKey?: string; // For Webflow & Wix
        siteId?: string; // For Webflow
        collectionId?: string; // For Wix
        username?: string; // For WordPress
        applicationPassword?: string; // For WordPress
        siteUrl?: string; // For WordPress
    };
    createdAt: Date;
}
