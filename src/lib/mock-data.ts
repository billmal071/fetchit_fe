import { Request } from "@/types/dashboard";

export const mockRequests: Request[] = [
  {
    id: '1',
    user: {
      id: 'user1',
      name: 'JumJum Adelosoye',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop',
      role: 'Electrician',
      location: 'Ondo',
      distance: 3.25,
      rating: 4.8,
      isOnline: true,
    },
    jobDescription:
      'My living room socket has suddenly stopped working, and I suspect it might be due to a wiring issue. I would like a professional to come and check the outlet to identify the problem. If necessary, the socket may also need to be repaired or replaced to ensure it works properly and safely.',
    estimatedBudget: {
      min: 5000,
      max: 10000,
    },
    images: [
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop',
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop',
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop',
    ],
    status: 'new',
    createdAt: new Date(),
  },
  {
    id: '2',
    user: {
      id: 'user2',
      name: 'Victor Williams',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop',
      role: 'Mechanic',
      location: 'Lekki, Lagos',
      distance: 3.5,
      rating: 4.6,
      isOnline: false,
    },
    jobDescription: 'Car needs routine maintenance and inspection.',
    estimatedBudget: {
      min: 15000,
      max: 25000,
    },
    images: [
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop',
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop',
    ],
    status: 'new',
    createdAt: new Date(),
  },
  {
    id: '3',
    user: {
      id: 'user3',
      name: 'Kemisola Oleyinka',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop',
      role: 'Designer',
      location: 'VI, Lagos',
      distance: 1.8,
      rating: 4.9,
      isOnline: true,
    },
    jobDescription: 'Need a logo redesign for my business.',
    estimatedBudget: {
      min: 20000,
      max: 50000,
    },
    images: [
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop',
    ],
    status: 'ongoing',
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
  },
  {
    id: '4',
    user: {
      id: 'user4',
      name: 'Ahmed Hassan',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop',
      role: 'Plumber',
      location: 'Ikoyi, Lagos',
      distance: 2.1,
      rating: 4.7,
      isOnline: false,
    },
    jobDescription: 'Bathroom renovation project',
    estimatedBudget: {
      min: 100000,
      max: 200000,
    },
    images: [
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop',
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop',
    ],
    status: 'completed',
    createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
  },
];
