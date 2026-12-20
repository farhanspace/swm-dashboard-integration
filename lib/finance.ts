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
  pairId: string;
  memo: string;
};

export type CashMovement = {
  pairId: string;
  workDate: string;
  memo: string;
  direction: "in" | "out";
  amount: number;
  contra: string;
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

export function buildReport(lines: LedgerRow[], from: string, to: string) {
  const inPeriod = lines.filter((line) => line.workDate >= from && line.workDate <= to);
  const until = lines.filter((line) => line.workDate <= to);
  const revenue = net(inPeriod, "revenue");
  const cogs = net(inPeriod, "cogs");
  const expense = net(inPeriod, "expense");
  const cash = net(until, "cash");
  const receivable = net(until, "receivable");
  const inventory = net(until, "inventory");
  const payable = net(until, "payable");
  const capital = net(until, "capital");
  const earnings = net(until, "revenue") - net(until, "cogs") - net(until, "expense");
  const assets = cash + receivable + inventory;
  const liabilities = payable;
  const equity = capital + earnings;
  const opening = net(
    lines.filter((line) => line.workDate < from),
    "cash",
  );
  const pairs = new Map<string, LedgerRow[]>();
  for (const line of lines) {
    const group = pairs.get(line.pairId) ?? [];
    group.push(line);
    pairs.set(line.pairId, group);
  }
  const movements: CashMovement[] = inPeriod
    .filter((line) => line.account === "cash")
    .map((line) => {
      const other = (pairs.get(line.pairId) ?? []).find((row) => row !== line);
      return {
        pairId: line.pairId,
        workDate: line.workDate,
        memo: line.memo,
        direction: line.direction === "debit" ? "in" : "out",
        amount: line.amount,
        contra: other?.account ?? "",
      };
    });
  const inflow = movements.filter((row) => row.direction === "in").reduce((sum, row) => sum + row.amount, 0);
  const outflow = movements.filter((row) => row.direction === "out").reduce((sum, row) => sum + row.amount, 0);
  return {
    from,
    to,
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
    cashflow: {
      opening,
      inflow,
      outflow,
      closing: opening + inflow - outflow,
      movements,
    },
  };
}
