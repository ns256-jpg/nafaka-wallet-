export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  username: string;
  role: string;
}

export interface Transaction {
  id: string;
  type: string;
  amount: number;
  fee: number;
  description: string;
  status: string;
  mpesaRef?: string;
  counterparty?: string;
  createdAt: string;
  flagged?: boolean;
  categoryId?: string;
  referenceCode?: string;
  user?: {
    fullName: string;
    username: string;
    email?: string;
  };
}

export interface Notification {
  id: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  type?: string;
  link?: string;
}

export interface Reward {
  id: string;
  redeemed: boolean;
  reward: {
    name: string;
    description: string;
    points: number;
    type: string;
  };
}

export interface Limits {
  dailyLimit: number | null;
  monthlyLimit: number | null;
}

export interface Category {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface Group {
  id: string;
  name: string;
  adminId: string;
  contributionAmount: number;
  frequency: string;
  poolBalance: number;
  interestRate: number;
  status: string;
  nextContributionDate?: string;
  nextPayoutDate?: string;
  currentRotationIndex: number;
  createdAt: string;
  admin: { username: string; fullName: string };
  members: GroupMember[];
  notices?: GroupNotice[];
  loans?: Loan[];
}

export interface GroupMember {
  id: string;
  groupId: string;
  userId: string;
  rotationOrder: number;
  status: string;
  hasReceivedPayout: boolean;
  joinedAt?: string;
  user: { username: string; fullName: string };
}

export interface GroupNotice {
  id: string;
  message: string;
  createdAt: string;
  poster: { username: string };
}

export interface Loan {
  id: string;
  groupId: string;
  borrowerId: string;
  amount: number;
  interestRate: number;
  totalRepayable: number;
  amountRepaid: number;
  reason?: string;
  status: string;
  createdAt: string;
  approvedAt?: string;
  borrower: { username: string; fullName: string };
  approver?: { username: string };
  repayments: LoanRepayment[];
}

export interface LoanRepayment {
  id: string;
  amount: number;
  dueDate: string;
  paidDate?: string;
  status: string;
}

export interface BillSplit {
  id: string;
  description: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  creator: { username: string; fullName: string };
  participants: BillSplitParticipant[];
}

export interface BillSplitParticipant {
  id: string;
  userId: string;
  shareAmount: number;
  hasPaid: boolean;
  paidAt?: string;
  user: { username: string; fullName: string };
}

export interface ScheduledPayment {
  id: string;
  recipientUsername: string;
  amount: number;
  frequency: string;
  nextRunDate: string;
  isActive: boolean;
  categoryId?: string;
  createdAt: string;
}

export interface AdminStats {
  totalUsers: number;
  totalTransactions: number;
  totalWalletBalance: number;
  totalVolume: number;
  totalFees: number;
  flaggedCount: number;
  recentTransactions: Transaction[];
}

export interface VaultData {
  balance: number;
  goal: number | null;
  goalName: string;
}

export interface Analytics {
  summary: Record<string, number | string>;
  dailySpending: { date: string; amount: number }[];
  monthlySpending: { month: string; amount: number }[];
}