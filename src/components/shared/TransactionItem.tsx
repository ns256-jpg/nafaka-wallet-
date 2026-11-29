import { clsx } from "clsx";
import {
  ArrowDownLeft, ArrowUpRight, Landmark, PiggyBank,
  Users, CreditCard, Printer,
} from "lucide-react";
import { Badge } from "../ui/index";
import type { Transaction } from "../../types";

interface TransactionItemProps {
  transaction: Transaction;
  onPrint?: (tx: Transaction) => void;
  showUser?: boolean;
}

const typeConfig: Record<string, {
  label: string;
  icon: React.ReactNode;
  credit: boolean;
  color: string;
}> = {
  DEPOSIT: { label: "Deposit", icon: <Landmark size={16} />, credit: true, color: "text-success" },
  WITHDRAWAL: { label: "Withdrawal", icon: <ArrowUpRight size={16} />, credit: false, color: "text-danger" },
  SEND: { label: "Sent", icon: <ArrowUpRight size={16} />, credit: false, color: "text-danger" },
  RECEIVE: { label: "Received", icon: <ArrowDownLeft size={16} />, credit: true, color: "text-success" },
  VAULT_DEPOSIT: { label: "Vault Save", icon: <PiggyBank size={16} />, credit: false, color: "text-primary" },
  VAULT_WITHDRAWAL: { label: "Vault Withdraw", icon: <PiggyBank size={16} />, credit: true, color: "text-primary" },
  GROUP_CONTRIBUTION: { label: "Group Contribution", icon: <Users size={16} />, credit: false, color: "text-warning" },
  GROUP_PAYOUT: { label: "Group Payout", icon: <Users size={16} />, credit: true, color: "text-success" },
  LOAN_DISBURSEMENT: { label: "Loan Received", icon: <CreditCard size={16} />, credit: true, color: "text-success" },
  LOAN_REPAYMENT: { label: "Loan Repayment", icon: <CreditCard size={16} />, credit: false, color: "text-danger" },
  BILL_SPLIT_IN: { label: "Split Received", icon: <ArrowDownLeft size={16} />, credit: true, color: "text-success" },
  BILL_SPLIT_OUT: { label: "Split Payment", icon: <ArrowUpRight size={16} />, credit: false, color: "text-danger" },
};

export function TransactionItem({ transaction: tx, onPrint, showUser }: TransactionItemProps) {
  const config = typeConfig[tx.type] || {
    label: tx.type, icon: <CreditCard size={16} />, credit: false, color: "text-muted",
  };

  return (
    <div className="flex items-center gap-3 py-3 border-b border-border last:border-0 hover:bg-surface/50 px-1 rounded-xl transition-colors group">
      {/* Icon */}
      <div className={clsx(
        "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0",
        config.credit ? "bg-success/10 text-success" : "bg-danger/10 text-danger",
        tx.type.includes("VAULT") && "bg-primary/10 text-primary",
        tx.type.includes("GROUP") && "bg-warning/10 text-warning",
        tx.type.includes("LOAN") && "bg-accent/10 text-accent",
      )}>
        {config.icon}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-white truncate">{config.label}</p>
          {tx.flagged && <Badge variant="danger" size="sm">Flagged</Badge>}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          {showUser && tx.user && (
            <span className="text-xs text-primary">@{tx.user.username}</span>
          )}
          {tx.counterparty && (
            <span className="text-xs text-muted truncate">{tx.counterparty}</span>
          )}
          {!tx.counterparty && !showUser && (
            <span className="text-xs text-muted truncate">{tx.description}</span>
          )}
          <span className="text-xs text-muted flex-shrink-0">
            · {new Date(tx.createdAt).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}
          </span>
        </div>
      </div>

      {/* Amount */}
      <div className="text-right flex-shrink-0 flex items-center gap-2">
        <div>
          <p className={clsx("text-sm font-bold", config.color)}>
            {config.credit ? "+" : "-"}KES {tx.amount.toLocaleString()}
          </p>
          {tx.fee > 0 && (
            <p className="text-xs text-muted">Fee: {tx.fee.toLocaleString()}</p>
          )}
        </div>
        {onPrint && (
          <button
            onClick={() => onPrint(tx)}
            className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg hover:bg-card text-muted hover:text-white"
          >
            <Printer size={14} />
          </button>
        )}
      </div>
    </div>
  );
}