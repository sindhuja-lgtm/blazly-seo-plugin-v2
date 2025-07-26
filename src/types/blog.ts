
export type Blog = {
  id: string;
  userId: string;
  title: string;
  content: string;
  metaTitle?: string;
  metaDescription?: string;
  primaryKeyword?: string;
  secondaryKeywords?: string[];
  aiScore?: number;
  seoScore?: number;
  humanizationCount?: number;
  createdAt: Date;
  updatedAt: Date;
  writerName?: string;
  tone?: string;
  status: 'Published' | 'Draft' | 'Generated' | 'Not Published';
};
