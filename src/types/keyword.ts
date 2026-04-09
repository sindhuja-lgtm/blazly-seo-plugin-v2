
export type SavedKeyword = {
  id: string;
  userId: string;
  keyword: string;
  avgMonthlySearches: string;
  competition: 'Low' | 'Medium' | 'High';
  createdAt: Date;
};
