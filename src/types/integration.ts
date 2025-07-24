
export type IntegrationProvider = 'Webflow' | 'WordPress';

export interface Integration {
    id: string;
    userId: string;
    provider: IntegrationProvider;
    credentials: {
        apiKey: string;
        siteId?: string; // For Webflow
        username?: string; // For WordPress
        appPassword?: string; // For WordPress
        siteUrl?: string; // For WordPress
    };
    createdAt: Date;
}
