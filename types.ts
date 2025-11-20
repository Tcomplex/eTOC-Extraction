
export interface Paper {
  title: string;
  authors: string;
  journal: string;
  relevance: string;
  doi?: string | null;
  url?: string | null;
}

export interface SavedProfile {
  id: string;
  name: string;
  profile: string;
  createdAt: string;
}
