
export type IntegrationProvider = 'Webflow' | 'WordPress';

export interface Integration {
    id: string;
    userId: string;
    provider: IntegrationProvider;
    credentials: {
        // Common
        apiKey?: string; 
        
        // Webflow
        siteId?: string; 

        // WordPress
        username?: string; 
        applicationPassword?: string; 
        siteUrl?: string;
    };
    createdAt: Date;
}
