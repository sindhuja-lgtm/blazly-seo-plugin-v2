
export interface KnowledgeBaseItem {
  id: string;
  userId: string;
  title: string;
  content: string; // Stored as HTML
  sourceUrl: string;
  createdAt: Date;
  updatedAt: Date;
}
