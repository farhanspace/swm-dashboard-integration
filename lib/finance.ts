export const ACCOUNTS = [
  { code: "cash", side: "asset" },
  { code: "receivable", side: "asset" },
  { code: "inventory", side: "asset" },
  { code: "payable", side: "liability" },
  { code: "capital", side: "equity" },
  { code: "revenue", side: "revenue" },
  { code: "cogs", side: "expense" },
  { code: "expense", side: "expense" },
] as const;

export type AccountCode = (typeof ACCOUNTS)[number]["code"];

export type LedgerRow = {
  account: string;
  direction: string;
  amount: number;
  workDate: string;
};

const ACCOUNT_SET = new Set<string>(ACCOUNTS.map((account) => account.code));

export function isAccount(value: string): value is AccountCode {
  return ACCOUNT_SET.has(value);
}

export function monthEnd(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return `${month}-${String(last).padStart(2, "0")}`;
}

function net(lines: LedgerRow[], code: AccountCode) {
  const side = ACCOUNTS.find((account) => account.code === code)?.side;
  let debit = 0;
  let credit = 0;
  for (const line of lines) {
    if (line.account !== code) continue;
    if (line.direction === "debit") debit += line.amount;
    else credit += line.amount;
  }
  const debitNormal = side === "asset" || side === "expense";
  return debitNormal ? debit - credit : credit - debit;
}

export function buildStatements(lines: LedgerRow[], month: string) {
  const start = `${month}-01`;
  const end = monthEnd(month);
  const inMonth = lines.filter((line) => line.workDate >= start && line.workDate <= end);
  const until = lines.filter((line) => line.workDate <= end);
  const revenue = net(inMonth, "revenue");
  const cogs = net(inMonth, "cogs");
  const expense = net(inMonth, "expense");
  const cash = net(until, "cash");
  const receivable = net(until, "receivable");
  const inventory = net(until, "inventory");
  const payable = net(until, "payable");
  const capital = net(until, "capital");
  const earnings = net(until, "revenue") - net(until, "cogs") - net(until, "expense");
  const assets = cash + receivable + inventory;
  const liabilities = payable;
  const equity = capital + earnings;
  return {
    month,
    income: { revenue, cogs, expense, profit: revenue - cogs - expense },
    balance: {
      cash,
      receivable,
      inventory,
      assets,
      payable,
      liabilities,
      capital,
      earnings,
      equity,
      balanced: assets === liabilities + equity,
    },
  };
}
