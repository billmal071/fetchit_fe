export interface User {
  id: string;
  name: string;
  avatar: string;
  role: string;
  location: string;
  distance?: number;
  rating?: number;
  isOnline?: boolean;
}

export interface Request {
  id: string;
  user: User;
  jobDescription: string;
  estimatedBudget: {
    min: number;
    max: number;
  };
  images: string[];
  status: 'new' | 'ongoing' | 'completed';
  createdAt: Date;
}

export interface DashboardState {
  isVerified: boolean;
  activeTab: 'new' | 'ongoing' | 'completed';
}
