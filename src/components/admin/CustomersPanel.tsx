import { useMemo, useState } from 'react';
import { Download, Mail, MessageCircle, Search } from 'lucide-react';
import type { Order } from '../../types';
import { exportRowsToCsv, formatDate, formatRawCurrency } from '../../lib/format';

interface CustomersPanelProps {
  orders: Order[];
  onToast: (message: string) => void;
}

interface CustomerRow {
  email: string;
  name: string;
  phone: string;
  countryCode: string;
  orderCount: number;
  paidOrders: number;
  totalSpentNgn: number;
  lastOrderAt: string;
}

export function CustomersPanel({ orders, onToast }: CustomersPanelProps) {
  const [search, setSearch] = useState('');

  const customers = useMemo<CustomerRow[]>(() => {
    const map = new Map<string, CustomerRow>();
    for (const o of orders) {
      const key = o.customerEmail.trim().toLowerCase();
      const cur = map.get(key);
      const paidAdd = o.paymentStatus === 'paid' ? o.totalNgn : 0;
      if (!cur) {
        map.set(key, {
          email: key,
          name: o.customerName,
          phone: o.customerPhone,
          countryCode: o.countryCode,
          orderCount: 1,
          paidOrders: o.paymentStatus === 'paid' ? 1 : 0,
          totalSpentNgn: paidAdd,
          lastOrderAt: o.createdAt,
        });
      } else {
        cur.orderCount += 1;
        if (o.paymentStatus === 'paid') cur.paidOrders += 1;
        cur.totalSpentNgn += paidAdd;
        if (o.createdAt > cur.lastOrderAt) cur.lastOrderAt = o.createdAt;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalSpentNgn - a.totalSpentNgn);
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }, [customers, search]);

  const handleExport = () => {
    exportRowsToCsv(
      `classynt-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'Email', 'Phone', 'Country', 'Orders', 'PaidOrders', 'TotalSpentNGN', 'LastOrder'],
      filtered.map((c) => [
        c.name,
        c.email,
        c.phone,
        c.countryCode,
        c.orderCount,
        c.paidOrders,
        c.totalSpentNgn,
        c.lastOrderAt,
      ]),
    );
    onToast(`Exported ${filtered.length} customers to CSV.`);
  };

  return (
    <div className="mt-6 space-y-5 animate-fade-rise">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone..."
            className="min-h-[40px] w-full rounded-full border border-line bg-surface pl-10 pr-4 text-xs text-ink"
          />
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink hover:border-ink cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>Export Customers CSV</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted">No customers recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-line bg-well text-xs font-medium text-muted">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Market</th>
                  <th className="px-5 py-3 text-right">Orders</th>
                  <th className="px-5 py-3 text-right">Lifetime Spend (NGN)</th>
                  <th className="px-5 py-3">Last Order</th>
                  <th className="px-5 py-3 text-right">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((c) => {
                  const waDigits = c.phone.replace(/[^\d]/g, '');
                  return (
                    <tr key={c.email} className="hover:bg-well/40">
                      <td className="px-5 py-3">
                        <p className="font-medium text-ink">{c.name}</p>
                        <p className="text-xs text-muted">{c.email}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">{c.countryCode}</td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-ink tabular-nums">
                        {c.orderCount} ({c.paidOrders} paid)
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-medium text-ink tabular-nums">
                        {formatRawCurrency(c.totalSpentNgn, 'NGN')}
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">{formatDate(c.lastOrderAt)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <a
                            href={`mailto:${c.email}`}
                            aria-label={`Email ${c.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:text-ink"
                          >
                            <Mail className="h-3.5 w-3.5" />
                          </a>
                          {waDigits && (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp ${c.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-[#16A34A] hover:border-[#16A34A]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
