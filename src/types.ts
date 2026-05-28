export interface EmailHeader {
  id: string;
  from: string;
  senderName: string;
  senderEmail: string;
  date: string;
  subject: string;
  category?: 'Newsletter' | 'Promotion' | 'Alert/System' | 'Social' | 'Personal' | 'Other';
}

export interface SenderMetric {
  address: string;
  name: string;
  count: number;
  percentage: number;
}

export interface CategoryMetric {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

export interface TimeMetric {
  label: string;
  count: number;
}

export interface HealthReport {
  id: string;
  timestamp: string;
  totalAudited: number;
  topSenders: SenderMetric[];
  executiveSummary: string;
  categories: CategoryMetric[];
  noiseScore: number; // 0 to 100
  humanRate: number; // 0 to 100
  recommendations: string[];
  hourlyDistribution: TimeMetric[];
  unsubscribeSuggestions: string[];
  isMockMode?: boolean;
  apiWarning?: string | null;
}

export interface UserSession {
  email: string;
  displayName: string;
  photoURL?: string;
  createdAt?: string;
}
