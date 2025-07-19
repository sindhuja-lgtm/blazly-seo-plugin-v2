export type Blog = {
  id: string;
  userId: string;
  title: string;
  content: string;
  aiScore?: number;
  humanizationCount?: number;
  createdAt: Date;
  updatedAt: Date;
  writerName?: string;
  tone?: string;
};
