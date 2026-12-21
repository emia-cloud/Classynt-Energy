import { useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import schemaSql from '../../../supabase/schema.sql?raw';
import createCheckoutFn from '../../../supabase/functions/create-flutterwave-checkout/index.ts?raw';
import verifyPaymentFn from '../../../supabase/functions/verify-flutterwave-payment/index.ts?raw';
import webhookFn from '../../../supabase/functions/flutterwave-webhook/index.ts?raw';
import htaccessContent from '../../../public/.htaccess?raw';

interface SetupPanelProps {
  isSupabaseConfigured: boolean;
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
    description: 'Calculates prices and shipping on the server and opens a Flutterwave payment link.',
    content: createCheckoutFn,
    hint: 'Turn OFF "Verify JWT" so guest shoppers can check out.',
  },
  {
    id: 'verify-payment',
    label: 'verify-flutterwave-payment',
    filename: 'verify-flutterwave-payment-index.ts',
    description: 'Confirms completed Flutterwave payments before marking orders paid.',
    content: verifyPaymentFn,
    hint: 'Turn OFF "Verify JWT" so payment return callbacks verify cleanly.',
  },
  {
    id: 'webhook',
    label: 'flutterwave-webhook',
    filename: 'flutterwave-webhook-index.ts',
    description: 'Listens for Flutterwave webhook events and updates paid orders securely.',
    content: webhookFn,
    hint: 'Turn OFF "Verify JWT" in Edge Function settings for this webhook.',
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

export function SetupPanel({ isSupabaseConfigured, onResetPreview, onToast }: SetupPanelProps) {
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
      <section className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6">
        <h2 className="font-display text-base font-semibold text-[#121417]">
          1. Add Flutterwave secrets in Supabase (no terminal needed)
        </h2>
        <p className="mt-1.5 text-sm text-[#5C6268]">
          Go to <strong>Supabase Dashboard → Edge Functions → Secrets</strong> and add these three
          entries:
        </p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-[#E4E6E3]">
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead className="border-b border-[#E4E6E3] bg-[#F8F9F8] text-[#5C6268]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Secret name</th>
                <th className="px-4 py-2.5 font-medium">What to paste</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6E3]">
              <tr>
                <td className="px-4 py-2.5 font-mono text-[#121417]">FLUTTERWAVE_SECRET_KEY</td>
                <td className="px-4 py-2.5 text-[#5C6268]">Your Flutterwave secret key (FLWSECK-...)</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-[#121417]">FLUTTERWAVE_WEBHOOK_HASH</td>
                <td className="px-4 py-2.5 text-[#5C6268]">
                  A private passphrase that matches Flutterwave → Settings → Webhooks
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-[#121417]">STORE_SITE_URL</td>
                <td className="px-4 py-2.5 text-[#5C6268]">
                  Your live website URL (e.g. https://yourdomain.com)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Step 2: Edge Functions copy/download */}
      <section className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6">
        <h2 className="font-display text-base font-semibold text-[#121417]">
          2. Create the 3 Flutterwave Edge Functions in your browser
        </h2>
        <p className="mt-1.5 text-sm text-[#5C6268]">
          In <strong>Supabase Dashboard → Edge Functions → Deploy a new function → Via Editor</strong>,
          create each function using the exact name below, paste the copied code, and click Deploy.
        </p>

        <div className="mt-4 divide-y divide-[#E4E6E3]">
          {EDGE_FUNCTIONS.map((fn) => (
            <div
              key={fn.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-mono text-sm font-medium text-[#121417]">{fn.label}</p>
                <p className="mt-0.5 text-xs text-[#5C6268]">{fn.description}</p>
                {fn.hint && <p className="mt-1 text-xs font-medium text-[#B87314]">{fn.hint}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopy(fn.id, fn.label, fn.content)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#121417] px-4 text-xs font-medium text-[#F8F9F8] hover:bg-[#2A2F35] cursor-pointer"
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
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E4E6E3] px-3.5 text-xs font-medium text-[#3B4046] hover:border-[#121417] cursor-pointer"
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
      <section className="rounded-2xl border border-[#E4E6E3] bg-[#FFFFFF] p-6">
        <h2 className="font-display text-base font-semibold text-[#121417]">
          3. Database SQL &amp; cPanel routing file
        </h2>
        <div className="mt-4 divide-y divide-[#E4E6E3]">
          <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-sm font-medium text-[#121417]">schema.sql</p>
              <p className="mt-0.5 text-xs text-[#5C6268]">
                Full Postgres tables, security policies, image storage bucket, and starter catalog.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopy('schema', 'schema.sql', schemaSql)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E4E6E3] px-4 text-xs font-medium text-[#121417] hover:border-[#121417] cursor-pointer"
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
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E4E6E3] px-3.5 text-xs font-medium text-[#3B4046] hover:border-[#121417] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-sm font-medium text-[#121417]">.htaccess</p>
              <p className="mt-0.5 text-xs text-[#5C6268]">
                Routes app pages on cPanel while keeping privacy.html, terms.html, and PHP relays intact.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopy('htaccess', '.htaccess', htaccessContent)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E4E6E3] px-4 text-xs font-medium text-[#121417] hover:border-[#121417] cursor-pointer"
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
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E4E6E3] px-3.5 text-xs font-medium text-[#3B4046] hover:border-[#121417] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-[#F8F9F8] p-4 text-xs leading-relaxed text-[#3B4046]">
          <p className="font-semibold text-[#121417]">
            Automatic cPanel ZIP (no coding or terminal required)
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[#5C6268]">
            <li>
              Sync this project to GitHub using the <strong>GitHub</strong> button in AI Studio.
            </li>
            <li>
              In your GitHub repo, open <strong>Settings → Secrets and variables → Actions</strong>{' '}
              and add <span className="font-mono text-[#121417]">VITE_SUPABASE_URL</span> and{' '}
              <span className="font-mono text-[#121417]">VITE_SUPABASE_ANON_KEY</span>.
            </li>
            <li>
              Open the <strong>Actions</strong> tab → <strong>Build cPanel Upload ZIP</strong> and
              download <span className="font-mono text-[#121417]">classynt-cpanel</span>.
            </li>
            <li>
              Upload that ZIP into cPanel <span className="font-mono text-[#121417]">public_html</span>{' '}
              and click <strong>Extract</strong> (it already includes <span className="font-mono text-[#121417]">.htaccess</span>).
            </li>
          </ol>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-5 flex items-center justify-between border-t border-[#E4E6E3] pt-4">
            <p className="text-xs text-[#5C6268]">
              Reset local preview products, orders, and shipping rules back to defaults.
            </p>
            <button
              type="button"
              onClick={onResetPreview}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E4E6E3] px-4 text-xs font-medium text-[#3B4046] hover:border-[#121417] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Preview Data</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
