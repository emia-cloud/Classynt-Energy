import { useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import schemaSql from '../../../supabase/schema.sql?raw';
import createCheckoutFn from '../../../supabase/functions/create-flutterwave-checkout/index.ts?raw';
import verifyPaymentFn from '../../../supabase/functions/verify-flutterwave-payment/index.ts?raw';
import webhookFn from '../../../supabase/functions/flutterwave-webhook/index.ts?raw';
import manageStaffFn from '../../../supabase/functions/manage-staff/index.ts?raw';
import notifyWhatsappFn from '../../../supabase/functions/notify-whatsapp/index.ts?raw';
import htaccessContent from '../../../public/.htaccess?raw';
import type { AuditLogEntry } from '../../types';
import { AuditLogsPanel } from './OperationsPanels';

interface SetupPanelProps {
  isSupabaseConfigured: boolean;
  auditLogs: AuditLogEntry[];
  onResetPreview: () => void;
  onToast: (message: string) => void;
}

interface AssetItem {
  id: string;
  label: string;
  filename: string;
  description: string;
  content: string;
  hint?: string;
}

const EDGE_FUNCTIONS: AssetItem[] = [
  {
    id: 'create-checkout',
    label: 'create-flutterwave-checkout',
    filename: 'create-flutterwave-checkout-index.ts',
    description:
      'Validates promos, computes NG/GH zone shipping & VAT, supports Bank Transfer, and creates Flutterwave links.',
    content: createCheckoutFn,
    hint: 'Turn OFF "Verify JWT" so guest shoppers can check out.',
  },
  {
    id: 'verify-payment',
    label: 'verify-flutterwave-payment',
    filename: 'verify-flutterwave-payment-index.ts',
    description:
      'Confirms completed Flutterwave payments, deducts stock atomically, and sends optional confirmation emails.',
    content: verifyPaymentFn,
    hint: 'Turn OFF "Verify JWT" so payment return callbacks verify cleanly.',
  },
  {
    id: 'webhook',
    label: 'flutterwave-webhook',
    filename: 'flutterwave-webhook-index.ts',
    description: 'Handles Flutterwave webhook events, deducts stock, and emails receipts.',
    content: webhookFn,
    hint: 'Turn OFF "Verify JWT" in Edge Function settings for this webhook.',
  },
  {
    id: 'manage-staff',
    label: 'manage-staff',
    filename: 'manage-staff-index.ts',
    description:
      'Lets admins add/invite staff, change roles, disable/enable accounts, and send password resets from the Team tab.',
    content: manageStaffFn,
    hint: 'Keep "Verify JWT" ON (required so only signed-in admins can manage staff).',
  },
  {
    id: 'notify-whatsapp',
    label: 'notify-whatsapp',
    filename: 'notify-whatsapp-index.ts',
    description:
      'Optional helper function that sends instant WhatsApp order alerts via Meta Cloud API or free CallMeBot.',
    content: notifyWhatsappFn,
    hint: 'Keep "Verify JWT" ON. Optional — deploy only if you want WhatsApp order alerts.',
  },
];

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SetupPanel({
  isSupabaseConfigured,
  auditLogs,
  onResetPreview,
  onToast,
}: SetupPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, label: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      onToast(`Copied ${label}.`);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      onToast('Copy failed. Use the Download button instead.');
    }
  };

  return (
    <div className="mt-6 space-y-6 animate-fade-rise">
      {/* Step 1: Secrets */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="font-display text-base font-semibold text-ink">
          1. Supabase Edge Function Secrets
        </h2>
        <p className="mt-1.5 text-sm text-muted">
          Go to <strong>Supabase Dashboard → Edge Functions → Secrets</strong>. The first 3 are
          required; the Resend keys (email) and WhatsApp keys (order alerts) are optional.
        </p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead className="border-b border-line bg-well text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Secret name</th>
                <th className="px-4 py-2.5 font-medium">What to paste</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">FLUTTERWAVE_SECRET_KEY</td>
                <td className="px-4 py-2.5 text-muted">
                  Your Flutterwave secret key (FLWSECK-...)
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">FLUTTERWAVE_WEBHOOK_HASH</td>
                <td className="px-4 py-2.5 text-muted">
                  Matches Flutterwave → Settings → Webhooks secret hash
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">STORE_SITE_URL</td>
                <td className="px-4 py-2.5 text-muted">https://energy.classynt.com</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">RESEND_API_KEY (optional)</td>
                <td className="px-4 py-2.5 text-muted">
                  For automatic order confirmation emails via Resend
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">RESEND_FROM_EMAIL (optional)</td>
                <td className="px-4 py-2.5 text-muted">e.g. orders@energy.classynt.com</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">WHATSAPP_CLOUD_TOKEN (optional)</td>
                <td className="px-4 py-2.5 text-muted">
                  Meta WhatsApp Cloud API permanent access token for order alerts
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">WHATSAPP_PHONE_NUMBER_ID (optional)</td>
                <td className="px-4 py-2.5 text-muted">
                  Meta WhatsApp Business Phone Number ID
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">ADMIN_WHATSAPP_NUMBER (optional)</td>
                <td className="px-4 py-2.5 text-muted">
                  Your WhatsApp number with country code, digits only (e.g. 2348012345678)
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">CALLMEBOT_PHONE (optional)</td>
                <td className="px-4 py-2.5 text-muted">
                  Free alternative alert: your registered WhatsApp number with country code
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-ink">CALLMEBOT_API_KEY (optional)</td>
                <td className="px-4 py-2.5 text-muted">
                  Free alternative alert: API key sent by CallMeBot on WhatsApp
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Step 2: Edge Functions */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="font-display text-base font-semibold text-ink">
          2. Deploy / Redeploy Edge Functions
        </h2>
        <p className="mt-1.5 text-sm text-muted">
          To update an existing function, open{' '}
          <strong>Supabase Dashboard → Edge Functions → Edit</strong>. To add a new one (like{' '}
          <code className="font-mono text-xs text-ink">manage-staff</code> or{' '}
          <code className="font-mono text-xs text-ink">notify-whatsapp</code>), click{' '}
          <strong>Deploy a new function → Via Editor</strong>, give it the exact name below, paste
          the code, and click Deploy. Check each function&apos;s <strong>Verify JWT</strong> note.
        </p>

        <div className="mt-4 divide-y divide-line">
          {EDGE_FUNCTIONS.map((fn) => (
            <div
              key={fn.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-mono text-sm font-medium text-ink">{fn.label}</p>
                <p className="mt-0.5 text-xs text-muted">{fn.description}</p>
                {fn.hint && <p className="mt-1 text-xs font-medium text-accent">{fn.hint}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy(fn.id, fn.label, fn.content)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-medium text-canvas hover:opacity-90 cursor-pointer"
                >
                  {copiedId === fn.id ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === fn.id ? 'Copied' : 'Copy code'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(fn.filename, fn.content)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink-secondary hover:border-ink cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Step 3: SQL & .htaccess */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="font-display text-base font-semibold text-ink">
          3. Run updated schema.sql &amp; cPanel .htaccess
        </h2>
        <div className="mt-4 divide-y divide-line">
          <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-sm font-medium text-ink">schema.sql (safe to re-run)</p>
              <p className="mt-0.5 text-xs text-muted">
                Creates all tables (including staff-only product_suppliers for Alibaba links &amp;
                wholesale costs), adds China → Nigeria procurement tracking on orders, guarantees
                store_settings row id=1, and keeps stock deduction &amp; RLS up to date.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy('schema', 'schema.sql', schemaSql)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line px-4 text-xs font-medium text-ink hover:border-ink cursor-pointer"
              >
                {copiedId === 'schema' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedId === 'schema' ? 'Copied' : 'Copy SQL'}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile('classynt-schema.sql', schemaSql)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink-secondary hover:border-ink cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-sm font-medium text-ink">.htaccess</p>
              <p className="mt-0.5 text-xs text-muted">
                Routes app pages on cPanel while keeping privacy.html, terms.html, and PHP relays intact.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy('htaccess', '.htaccess', htaccessContent)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line px-4 text-xs font-medium text-ink hover:border-ink cursor-pointer"
              >
                {copiedId === 'htaccess' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedId === 'htaccess' ? 'Copied' : 'Copy file'}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile('htaccess.txt', htaccessContent)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-medium text-ink-secondary hover:border-ink cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
            <p className="text-xs text-muted">
              Reset local preview products, orders, and shipping rules back to defaults.
            </p>
            <button
              type="button"
              onClick={onResetPreview}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line px-4 text-xs font-medium text-ink-secondary hover:border-ink cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Preview Data</span>
            </button>
          </div>
        )}
      </section>

      <AuditLogsPanel logs={auditLogs} />
    </div>
  );
}
