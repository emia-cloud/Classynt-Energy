import type { ReactNode } from 'react';
import type { StoreSettings } from '../types';

export type LegalPolicySlug =
  | 'terms'
  | 'privacy'
  | 'shipping'
  | 'cookies'
  | 'disclaimer'
  | 'returns';

interface LegalPolicyContentProps {
  slug: LegalPolicySlug;
  settings: StoreSettings;
  onGoTrack: () => void;
}

const SITE_URL = 'https://energy.classynt.com';

function resolveSupportEmail(settings: StoreSettings): string {
  const email = (settings.supportEmail || '').trim();
  if (!email || email.toLowerCase() === 'support@jeohelios.com') {
    return 'support@energy.classynt.com';
  }
  return email;
}

function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className="pt-4 font-display text-base font-semibold text-ink">{children}</h2>;
}

function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="pt-2 font-display text-sm font-semibold text-ink">{children}</h3>;
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-secondary">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function ContactFooterBlock({
  brandName,
  email,
  waDigits,
  closing,
  includeWhatsApp = true,
}: {
  brandName: string;
  email: string;
  waDigits: string;
  closing: string;
  includeWhatsApp?: boolean;
}) {
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-well p-5 text-sm text-ink-secondary">
      <p className="font-display font-semibold text-ink">{brandName}</p>
      <p>
        Website:{' '}
        <a
          href={SITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-accent underline"
        >
          {SITE_URL}
        </a>
      </p>
      <p>
        Support Email:{' '}
        <a href={`mailto:${email}`} className="font-medium text-accent underline">
          {email}
        </a>
      </p>
      {includeWhatsApp && waDigits && (
        <p>
          WhatsApp:{' '}
          <a
            href={`https://wa.me/${waDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-accent underline"
          >
            Chat with Customer Support
          </a>
        </p>
      )}
      <p className="pt-1 text-xs leading-relaxed text-muted">{closing}</p>
    </div>
  );
}

export function LegalPolicyContent({ slug, settings, onGoTrack }: LegalPolicyContentProps) {
  const brand = settings.brandName?.trim() || 'Classynt Energy';
  const email = resolveSupportEmail(settings);
  const waDigits = (settings.whatsappNumber || '').replace(/[^\d]/g, '');

  if (slug === 'terms') {
    return (
      <div className="space-y-4 text-sm leading-relaxed text-ink-secondary">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="font-semibold uppercase tracking-widest text-accent">Legal</span>
          <span aria-hidden="true">·</span>
          <span>Last Updated: July 2026</span>
        </div>
        <h1 className="font-display text-3xl font-semibold text-ink">
          {settings.pageContents?.terms?.headline?.trim() || 'Terms and Conditions'}
        </h1>
        {settings.pageContents?.terms?.body?.trim() ? (
          <div className="whitespace-pre-line">{settings.pageContents.terms.body}</div>
        ) : (
          <>
            <p>
              Welcome to <strong className="text-ink">{brand}</strong>. These Terms and Conditions
              (&ldquo;Terms&rdquo;) govern your access to and use of the {brand} website,
              products, and services. By accessing our website or placing an order, you agree to
              comply with these Terms. If you do not agree, please do not use our website.
            </p>

            <SectionHeading>1. About {brand}</SectionHeading>
            <p>
              {brand} is an online solar technology retailer based in Nigeria, serving customers
              across Africa. We currently source quality solar products from trusted global
              manufacturers and suppliers.
            </p>
            <p>
              Our long-term mission is to empower Africa through innovative, reliable, and
              sustainable solar solutions.
            </p>
            <p>
              Website:{' '}
              <a href={SITE_URL} className="font-medium text-accent underline">
                {SITE_URL}
              </a>{' '}
              · Support Email:{' '}
              <a href={`mailto:${email}`} className="font-medium text-accent underline">
                {email}
              </a>
            </p>

            <SectionHeading>2. Eligibility</SectionHeading>
            <p>
              By accessing or purchasing from {brand}, you confirm that you have the legal capacity
              to enter into a purchase agreement under the laws applicable in your country. If you
              are below the age of legal majority in your jurisdiction, you should obtain the
              consent of a parent or legal guardian before placing an order. You also agree to:
            </p>
            <BulletList
              items={[
                'Provide accurate and complete information.',
                'Keep your account information up to date.',
                'Use this website only for lawful purposes.',
              ]}
            />

            <SectionHeading>3. Products</SectionHeading>
            <p>
              {brand} currently specializes in solar products and related renewable energy
              solutions, including but not limited to:
            </p>
            <BulletList
              items={[
                'Solar panels',
                'Solar batteries',
                'Solar power stations and power banks',
                'Solar lighting',
                'Solar fans',
                'Solar outdoor 4G routers and speakers',
                'Solar accessories and other renewable energy products',
              ]}
            />
            <p>
              All products sold through {brand} are brand new unless clearly stated otherwise.
              Product images, colours, specifications, and packaging may differ slightly from what
              is displayed due to manufacturer updates, screen settings, or product improvements.
            </p>

            <SectionHeading>4. Pricing</SectionHeading>
            <p>
              Unless otherwise stated, prices are displayed in Nigerian Naira (NGN) or Ghanaian
              Cedi (GHS) as selected. {brand} reserves the right to:
            </p>
            <BulletList
              items={[
                'Change prices without prior notice.',
                'Correct pricing or product description errors.',
                'Cancel orders affected by incorrect pricing or technical errors.',
              ]}
            />
            <p>
              Where payment has already been received for a cancelled order, a full refund will be
              issued.
            </p>

            <SectionHeading>5. Orders</SectionHeading>
            <p>
              Submitting an order does not automatically constitute acceptance. {brand} reserves the
              right to refuse or cancel any order for reasons including but not limited to:
            </p>
            <BulletList
              items={[
                'Product unavailability',
                'Pricing errors',
                'Supplier limitations',
                'Payment verification issues',
                'Suspected fraud',
                'Technical or system errors',
              ]}
            />
            <p>Customers will be notified if an order cannot be fulfilled.</p>

            <SectionHeading>6. Customer Accounts</SectionHeading>
            <p>
              Customers may create an account or check out using valid contact details. You are
              responsible for:
            </p>
            <BulletList
              items={[
                'Keeping your login credentials secure.',
                'Maintaining accurate account information.',
                'All activities conducted through your account.',
              ]}
            />
            <p>
              If you believe your account has been accessed without authorization, please contact
              us immediately.
            </p>

            <SectionHeading>7. Payments</SectionHeading>
            <p>
              Payments are securely processed through trusted third-party payment providers,
              including Flutterwave. {brand} does not store your payment card or banking
              information. Orders are processed only after successful payment confirmation.
            </p>

            <SectionHeading>8. Shipping &amp; Delivery</SectionHeading>
            <p>
              {brand} currently delivers to eligible destinations across Nigeria and Ghana, with
              additional African countries planned. Estimated delivery times are 7–15 business days,
              depending on the destination and shipping method. Delivery estimates are not
              guaranteed and may be affected by circumstances beyond our control, including:
            </p>
            <BulletList
              items={[
                'Customs inspections',
                'Weather conditions',
                'Public holidays',
                'Courier delays',
                'Government restrictions',
                'Other unforeseen events',
              ]}
            />
            <p>
              Where customs duties or import charges apply, responsibility depends on the
              destination country and shipping method.
            </p>

            <SectionHeading>9. Order Cancellation</SectionHeading>
            <p>
              Because orders are processed shortly after payment, customer-requested cancellations
              may not be possible once processing has begun. {brand} reserves the right to cancel
              orders due to:
            </p>
            <BulletList
              items={[
                'Pricing mistakes',
                'Supplier stock shortages',
                'Fraud prevention',
                'Payment verification issues',
                'Technical errors',
              ]}
            />
            <p>
              If an order is cancelled before shipment, any eligible payment received will be
              refunded.
            </p>

            <SectionHeading>10. Product Availability</SectionHeading>
            <p>
              Product availability may change without notice. If an item becomes unavailable after
              purchase, {brand} may offer a full refund or an alternative product of equal value
              (subject to customer approval).
            </p>

            <SectionHeading>11. Damaged, Incorrect or Defective Products</SectionHeading>
            <p>
              If you receive a product that is damaged, defective, or incorrect, you must contact{' '}
              {brand} within 14 days of delivery. To assist with your claim, you may be required to
              provide:
            </p>
            <BulletList
              items={[
                'Your order number',
                'Clear photographs of the product',
                'A video showing the condition of the product',
                'Any additional information reasonably requested',
              ]}
            />
            <p>
              Each claim will be reviewed individually. Where appropriate, {brand} may, at its
              discretion, provide a replacement, refund, or another suitable resolution after
              investigating the issue with the supplier or shipping partner.
            </p>

            <SectionHeading>12. Returns &amp; Refunds</SectionHeading>
            <p>
              Refunds are not automatically granted for every request. Return or refund requests
              will be evaluated based on the circumstances of each order and our applicable Refund
              &amp; Returns Policy. Products may not qualify for return or refund if they:
            </p>
            <BulletList
              items={[
                'Have been used.',
                'Were damaged after delivery due to misuse, improper installation, or negligence.',
                'Do not meet the conditions outlined in our Refund & Returns Policy.',
              ]}
            />
            <p>
              Approved refunds will generally be processed within 14 business days, although
              processing times may vary depending on your payment provider.
            </p>

            <SectionHeading>13. Warranty</SectionHeading>
            <p>
              Some products sold through {brand} may include a manufacturer&apos;s warranty where
              applicable. Unless expressly stated, {brand} does not provide separate warranties
              beyond those offered by the original manufacturer. Customers should review the
              warranty information provided with individual products before purchase.
            </p>

            <SectionHeading>14. Product Use &amp; Safety</SectionHeading>
            <p>
              Customers are responsible for ensuring that products are installed, operated, and
              maintained according to the manufacturer&apos;s instructions. {brand} shall not be
              responsible for damage, injury, or loss resulting from improper installation,
              incorrect use, unauthorized modifications, or failure to follow manufacturer
              guidelines. Professional installation is recommended where appropriate.
            </p>

            <SectionHeading>15. Intellectual Property</SectionHeading>
            <p>
              All content on the {brand} website—including logos, branding, product images,
              graphics, articles, educational content, website design, and text—is the property of{' '}
              {brand} or its licensors and is protected by applicable intellectual property laws. No
              content may be copied, reproduced, modified, distributed, or used without prior
              written permission.
            </p>

            <SectionHeading>16. Educational Content Disclaimer</SectionHeading>
            <p>
              The {brand} Knowledge Hub, buying guides, and educational resources are provided for
              general informational purposes only. They should not be considered professional
              engineering, electrical, legal, or financial advice. Customers should consult
              qualified professionals before making decisions regarding electrical installations or
              commercial solar projects.
            </p>

            <SectionHeading>17. Limitation of Liability</SectionHeading>
            <p>
              To the fullest extent permitted by law, {brand} shall not be liable for any indirect,
              incidental, consequential, or special damages arising from the use of our website,
              products, or services. Our total liability shall not exceed the amount paid for the
              affected order.
            </p>

            <SectionHeading>18. Governing Law</SectionHeading>
            <p>
              These Terms and Conditions shall be governed by and interpreted in accordance with the
              laws of the Federal Republic of Nigeria, without regard to conflict of law principles.
            </p>

            <SectionHeading>19. Changes to These Terms</SectionHeading>
            <p>
              {brand} reserves the right to update or modify these Terms and Conditions at any
              time. Changes become effective immediately upon publication on this website. Continued
              use of the website constitutes acceptance of the updated Terms.
            </p>

            <SectionHeading>20. Contact Us</SectionHeading>
            <ContactFooterBlock
              brandName={brand}
              email={email}
              waDigits={waDigits}
              closing={`Thank you for choosing ${brand}. We appreciate your trust and look forward to helping power your future through reliable solar solutions.`}
            />
          </>
        )}
      </div>
    );
  }

  if (slug === 'privacy') {
    return (
      <div className="space-y-4 text-sm leading-relaxed text-ink-secondary">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="font-semibold uppercase tracking-widest text-accent">Legal</span>
          <span aria-hidden="true">·</span>
          <span>Last Updated: July 2026</span>
        </div>
        <h1 className="font-display text-3xl font-semibold text-ink">
          {settings.pageContents?.privacy?.headline?.trim() || 'Privacy Policy'}
        </h1>
        {settings.pageContents?.privacy?.body?.trim() ? (
          <div className="whitespace-pre-line">{settings.pageContents.privacy.body}</div>
        ) : (
          <>
            <p>
              At <strong className="text-ink">{brand}</strong> (&ldquo;{brand},&rdquo;
              &ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;), we respect your privacy
              and are committed to protecting your personal information. This Privacy Policy explains
              what information we collect, how we use it, who we share it with, and the choices you
              have regarding your information when you use our website,{' '}
              <a href={SITE_URL} className="font-medium text-accent underline">
                {SITE_URL}
              </a>
              . By accessing or using our website, you agree to the practices described in this
              Privacy Policy.
            </p>

            <SectionHeading>1. Who We Are</SectionHeading>
            <p>
              {brand} is an online solar technology retailer based in Nigeria under Classynt Group
              (formerly JeoHelios), serving customers across Africa. We specialize in supplying
              quality solar products through trusted suppliers while working toward our long-term
              vision of local solar manufacturing for Africa.
            </p>

            <SectionHeading>2. Information We Collect</SectionHeading>
            <p>
              Depending on how you interact with our website, we may collect the following
              information:
            </p>
            <SubHeading>Personal Information</SubHeading>
            <p>
              When you create an account, place an order, subscribe to our newsletter, or contact
              us, we may collect:
            </p>
            <BulletList
              items={[
                'Full name',
                'Email address',
                'Phone number',
                'Billing and shipping address',
                'Country, state/region, LGA, or digital address',
                'Order history and account login information',
              ]}
            />
            <SubHeading>Automatically Collected Information</SubHeading>
            <p>
              When you visit our website, certain information may be collected automatically to
              help improve performance, security, and user experience:
            </p>
            <BulletList
              items={[
                'IP address and browser type',
                'Device information and operating system',
                'Pages visited, time spent on pages, and referral source',
                'Cookies and similar technologies',
              ]}
            />

            <SectionHeading>3. How We Use Your Information</SectionHeading>
            <BulletList
              items={[
                'Process and deliver your orders',
                'Create and manage customer accounts',
                'Communicate order updates and respond to inquiries',
                'Improve our products and services and personalize your shopping experience',
                'Send newsletters and promotional offers (only where you have chosen to receive them)',
                'Detect fraud, improve website security, and comply with applicable legal obligations',
              ]}
            />

            <SectionHeading>4. Cookies and Tracking Technologies</SectionHeading>
            <p>{brand} uses cookies and similar technologies to:</p>
            <BulletList
              items={[
                'Keep you logged into your account and remember items in your shopping bag',
                'Remember preferred currency and display theme',
                'Improve website performance, understand visitor behavior, and measure traffic',
                'Enhance website security',
              ]}
            />
            <p>
              You may disable cookies through your browser settings, although some website features
              may no longer function correctly.
            </p>

            <SectionHeading>5. Analytics</SectionHeading>
            <p>
              To understand how visitors use our website and improve our services, {brand} may use
              analytics tools including Google Analytics, Google Search Console, Microsoft Clarity,
              and Meta Pixel. These services may collect information about how visitors interact
              with our website in accordance with their own privacy policies.
            </p>

            <SectionHeading>6. Marketing Communications</SectionHeading>
            <p>
              If you choose to subscribe, {brand} may send product updates, new arrivals,
              educational content, promotions, and company announcements. You may unsubscribe at any
              time by using the unsubscribe link in our emails or by contacting us.
            </p>

            <SectionHeading>7. Payment Information</SectionHeading>
            <p>
              Payments are securely processed through trusted third-party payment providers,
              including Flutterwave. {brand} does not store your credit card, debit card, or banking
              information on our servers. Payment providers process your payment information
              according to their own privacy and security practices.
            </p>

            <SectionHeading>8. Sharing Your Information</SectionHeading>
            <p>
              {brand} does not sell, rent, or trade your personal information. We only share your
              information when necessary to operate our business—limited to what is required—with:
            </p>
            <BulletList
              items={[
                'Payment processors and shipping/courier companies (such as GIG Logistics)',
                'Product suppliers for order fulfilment',
                'Website hosting, email service, and analytics providers',
                'Legal authorities where required by law',
              ]}
            />

            <SectionHeading>9. Data Security</SectionHeading>
            <p>
              {brand} takes reasonable technical and organizational measures to protect your
              information, including HTTPS encryption, secure payment processing, password-protected
              customer accounts, access controls, and regular updates. While we strive to protect your
              data, no online system can guarantee absolute security.
            </p>

            <SectionHeading>10. Data Retention</SectionHeading>
            <p>
              We retain customer information only as long as necessary to complete purchases,
              provide customer support, meet legal and accounting obligations, resolve disputes, and
              improve our services.
            </p>

            <SectionHeading>11. Your Privacy Rights</SectionHeading>
            <p>
              Depending on applicable laws, you may have the right to access your personal
              information, correct inaccurate details, request deletion or export of your personal
              data, withdraw marketing consent, or object to certain processing activities by
              contacting{' '}
              <a href={`mailto:${email}`} className="font-medium text-accent underline">
                {email}
              </a>
              .
            </p>

            <SectionHeading>12. Children&apos;s Privacy</SectionHeading>
            <p>
              {brand} does not knowingly collect personal information from children without
              appropriate parental or guardian involvement where required. If you believe a child
              has provided personal information inappropriately, please contact us immediately.
            </p>

            <SectionHeading>13. Third-Party Websites</SectionHeading>
            <p>
              Our website may contain links to external websites. {brand} is not responsible for the
              privacy practices, content, or security of external websites.
            </p>

            <SectionHeading>14. Future Services</SectionHeading>
            <p>
              As {brand} grows, this Privacy Policy may also apply to future products and services,
              including mobile applications, commercial solar projects, solar consultations,
              installation services, and digital platforms.
            </p>

            <SectionHeading>15. Changes to This Privacy Policy</SectionHeading>
            <p>
              {brand} may update this Privacy Policy from time to time. Updates will be published on
              this page with a revised &ldquo;Last Updated&rdquo; date. Continued use of our website
              constitutes acceptance of the updated Privacy Policy.
            </p>

            <SectionHeading>16. Contact Us</SectionHeading>
            <ContactFooterBlock
              brandName={brand}
              email={email}
              waDigits={waDigits}
              closing={`Thank you for trusting ${brand}. We are committed to protecting your privacy while delivering reliable solar solutions across Africa.`}
            />
          </>
        )}
      </div>
    );
  }

  if (slug === 'shipping') {
    return (
      <div className="space-y-4 text-sm leading-relaxed text-ink-secondary">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="font-semibold uppercase tracking-widest text-accent">
            Delivery Policy
          </span>
          <span aria-hidden="true">·</span>
          <span>Last Updated: July 2026</span>
        </div>
        <h1 className="font-display text-3xl font-semibold text-ink">
          {settings.pageContents?.shipping?.headline?.trim() || 'Delivery Policy'}
        </h1>
        {settings.pageContents?.shipping?.body?.trim() ? (
          <div className="whitespace-pre-line">{settings.pageContents.shipping.body}</div>
        ) : (
          <>
            <p>
              Thank you for choosing <strong className="text-ink">{brand}</strong>. We are committed
              to delivering quality solar products safely, efficiently, and transparently. This
              Delivery Policy explains how orders are processed, dispatched, and delivered.
            </p>

            <SectionHeading>1. Delivery Destinations</SectionHeading>
            <p>
              At this time, {brand} delivers to Nigeria and Ghana. As our logistics network grows,
              we plan to expand delivery to additional African countries, with updates announced on
              our website.
            </p>

            <SectionHeading>2. Order Processing</SectionHeading>
            <p>
              Orders are typically processed within 1–2 business days after successful payment
              confirmation. Orders placed on weekends or public holidays begin processing on the
              next business day. Processing times may occasionally extend due to high order volumes,
              supplier delays, or unforeseen circumstances.
            </p>

            <SectionHeading>3. Delivery Partners</SectionHeading>
            <p>
              {brand} works with trusted international and local logistics partners—including{' '}
              <strong className="text-ink">{settings.logisticsPartner}</strong>—selected based on
              destination, product type, and delivery requirements.
            </p>

            <SectionHeading>4. Shipping Costs</SectionHeading>
            <p>
              {settings.freeShippingEnabled
                ? 'Standard air-freight shipping fees are built into product pricing so eligible orders include free delivery at checkout.'
                : 'Applicable delivery charges are calculated at checkout based on destination, product weight/size, and service selection before you complete payment.'}
            </p>

            <SectionHeading>5. Estimated Delivery Times</SectionHeading>
            <p>
              Once shipped, most orders are expected to arrive within 7–15 business days (with air
              freight typically arriving in 10–14 days). Delivery estimates are provided in good
              faith but are not guaranteed and may be affected by:
            </p>
            <BulletList
              items={[
                'Customs processing',
                'Severe weather and public holidays',
                'Transportation disruptions or supplier delays',
                'Other circumstances beyond our reasonable control',
              ]}
            />

            <SectionHeading>6. Tracking Your Order</SectionHeading>
            <p>
              Where tracking is available, customers receive a tracking reference after dispatch.
              You can follow updates anytime on our{' '}
              <button
                type="button"
                onClick={onGoTrack}
                className="font-semibold text-accent underline cursor-pointer"
              >
                Track Order
              </button>{' '}
              page. Tracking updates are provided by the carrier and may take time to appear after
              handover.
            </p>

            <SectionHeading>7. Delivery Method</SectionHeading>
            <p>
              Depending on the delivery partner and destination, orders may be delivered directly to
              the shipping address provided or made available for collection at a designated carrier
              hub. Customers will be notified of the applicable arrangement where necessary.
            </p>

            <SectionHeading>8. Customs and Import Charges</SectionHeading>
            <p>
              Where available, {brand} uses consolidated shipping routes that simplify clearance.
              Import procedures vary by country and carrier; if customer action is ever required
              during clearance or collection, we will communicate details promptly.
            </p>

            <SectionHeading>9. Delivery Address Accuracy</SectionHeading>
            <p>
              Customers are responsible for providing complete and accurate delivery details (name,
              phone number, street address, LGA, or digital address). {brand} is not responsible for
              delays, failed deliveries, or extra costs arising from incomplete or inaccurate
              details provided at checkout.
            </p>

            <SectionHeading>10. Failed Delivery Attempts</SectionHeading>
            <p>
              If a delivery attempt is unsuccessful, the carrier may attempt redelivery or invite
              you to collect the package from a designated hub in line with carrier procedures.
            </p>

            <SectionHeading>11. Multiple Shipments</SectionHeading>
            <p>
              If an order contains multiple products, items may arrive in separate packages from
              different suppliers or warehouses. Customers are not charged extra shipping solely
              because an order ships separately unless clearly communicated beforehand.
            </p>

            <SectionHeading>12. Lost or Delayed Shipments</SectionHeading>
            <p>
              If your order appears significantly delayed or lost in transit, please contact{' '}
              <a href={`mailto:${email}`} className="font-medium text-accent underline">
                {email}
              </a>
              . We will investigate with the carrier and keep you updated until an appropriate
              resolution is reached.
            </p>

            <SectionHeading>13. Remote Areas</SectionHeading>
            <p>
              Deliveries to remote or rural locations may require additional transit time beyond
              standard delivery estimates.
            </p>

            <SectionHeading>14. Peak Seasons</SectionHeading>
            <p>
              Delivery times may be longer during high-demand periods including major holidays,
              promotional campaigns, public emergencies, or severe weather events.
            </p>

            <SectionHeading>15. Contact Us</SectionHeading>
            <ContactFooterBlock
              brandName={brand}
              email={email}
              waDigits={waDigits}
              closing={`Thank you for choosing ${brand}. We appreciate your trust and remain committed to delivering reliable solar solutions with attentive support.`}
            />
          </>
        )}
      </div>
    );
  }

  if (slug === 'cookies') {
    return (
      <div className="space-y-4 text-sm leading-relaxed text-ink-secondary">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="font-semibold uppercase tracking-widest text-accent">Legal</span>
          <span aria-hidden="true">·</span>
          <span>Last Updated: July 2026</span>
        </div>
        <h1 className="font-display text-3xl font-semibold text-ink">
          {settings.pageContents?.cookies?.headline?.trim() || 'Cookie Policy'}
        </h1>
        {settings.pageContents?.cookies?.body?.trim() ? (
          <div className="whitespace-pre-line">{settings.pageContents.cookies.body}</div>
        ) : (
          <>
            <p>
              This Cookie Policy explains how <strong className="text-ink">{brand}</strong>{' '}
              (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;) uses cookies and similar
              technologies when you visit{' '}
              <a href={SITE_URL} className="font-medium text-accent underline">
                {SITE_URL}
              </a>
              . By continuing to browse or use our website, you agree to our use of cookies as
              described in this policy, subject to your browser settings and any cookie preferences
              you choose.
            </p>

            <SectionHeading>1. What Are Cookies?</SectionHeading>
            <p>
              Cookies are small text files stored on your computer, tablet, or mobile device when
              you visit a website. They help remember your visit, improve functionality, enhance
              security, and provide a smoother shopping experience.
            </p>

            <SectionHeading>2. Why We Use Cookies</SectionHeading>
            <BulletList
              items={[
                'Keep your shopping bag active and remember your preferences',
                'Allow secure customer login and checkout',
                'Improve website performance and measure traffic',
                'Prevent fraud, enhance security, and support permitted marketing',
              ]}
            />

            <SectionHeading>3. Types of Cookies We Use</SectionHeading>
            <SubHeading>Essential Cookies</SubHeading>
            <p>
              Necessary for core operation including customer login, shopping bag functionality,
              checkout, website security, and payment processing.
            </p>
            <SubHeading>Performance and Analytics Cookies</SubHeading>
            <p>
              Help us measure visitor numbers, identify popular pages, and improve performance in
              aggregated or anonymized form where possible.
            </p>
            <SubHeading>Functional Cookies</SubHeading>
            <p>
              Remember preferences such as currency selection (NGN or GHS), theme appearance,
              account settings, and recently viewed products.
            </p>
            <SubHeading>Marketing Cookies</SubHeading>
            <p>
              When accepted, help measure advertising performance and campaign effectiveness in
              accordance with your consent preferences.
            </p>

            <SectionHeading>4. Third-Party Services</SectionHeading>
            <p>
              {brand} may use trusted third-party services that set cookies when enabled or used,
              including Google Analytics, Google Search Console, Microsoft Clarity, Meta Pixel, and
              Flutterwave during payment processing. These providers govern their cookies under
              their own policies.
            </p>

            <SectionHeading>5. Managing Cookies</SectionHeading>
            <p>
              Most web browsers allow you to view, delete, or block stored cookies. Disabling
              essential cookies may affect shopping bag functionality, login, checkout, and saved
              preferences.
            </p>

            <SectionHeading>6. Cookie Consent</SectionHeading>
            <p>
              Where required by law, {brand} requests your consent before loading non-essential
              cookies. You can manage preferences anytime through our cookie banner or your browser
              settings.
            </p>

            <SectionHeading>7. Changes to This Cookie Policy</SectionHeading>
            <p>
              {brand} may update this Cookie Policy from time to time to reflect changes in
              technology, legal requirements, or business practices. Updates are published on this
              page with a revised &ldquo;Last Updated&rdquo; date.
            </p>

            <SectionHeading>8. Contact Us</SectionHeading>
            <ContactFooterBlock
              brandName={brand}
              email={email}
              waDigits={waDigits}
              closing={`Thank you for visiting ${brand} and for trusting us with your online experience.`}
            />
          </>
        )}
      </div>
    );
  }

  if (slug === 'disclaimer') {
    return (
      <div className="space-y-4 text-sm leading-relaxed text-ink-secondary">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="font-semibold uppercase tracking-widest text-accent">Legal</span>
          <span aria-hidden="true">·</span>
          <span>Last Updated: July 2026</span>
        </div>
        <h1 className="font-display text-3xl font-semibold text-ink">
          {settings.pageContents?.disclaimer?.headline?.trim() || 'Disclaimer'}
        </h1>
        {settings.pageContents?.disclaimer?.body?.trim() ? (
          <div className="whitespace-pre-line">{settings.pageContents.disclaimer.body}</div>
        ) : (
          <>
            <p>
              Welcome to <strong className="text-ink">{brand}</strong>. This Disclaimer explains the
              limitations of the information, products, and services provided through{' '}
              <a href={SITE_URL} className="font-medium text-accent underline">
                {SITE_URL}
              </a>
              . By accessing or using our website, you acknowledge and agree to this Disclaimer.
            </p>

            <SectionHeading>1. General Information</SectionHeading>
            <p>
              The information published on {brand} is provided for general informational and
              educational purposes only. While we strive for accuracy, we make no guarantees
              regarding completeness, reliability, or suitability. Information may change without
              notice.
            </p>

            <SectionHeading>2. Educational Content</SectionHeading>
            <p>
              Our Knowledge Hub, buying guides, sizing calculators, and product comparisons help
              customers understand solar technology and should not be treated as professional
              engineering, electrical, legal, or financial advice. Consult qualified professionals
              before undertaking electrical installations or commercial projects.
            </p>

            <SectionHeading>3. Product Information</SectionHeading>
            <p>
              {brand} makes every reasonable effort to ensure product descriptions, specs, pricing,
              and images are accurate. However, manufacturers may update specifications or packaging
              without notice, colours may vary slightly by screen, and illustrative images may differ
              minorly from shipped units.
            </p>

            <SectionHeading>4. Product Availability</SectionHeading>
            <p>
              Availability is subject to supplier inventory. If an item becomes unavailable after an
              order is placed, we will notify you and offer an appropriate resolution under our Terms
              &amp; Conditions.
            </p>

            <SectionHeading>5. Third-Party Manufacturers</SectionHeading>
            <p>
              {brand} currently sources products from trusted third-party manufacturers and
              suppliers. Unless explicitly stated otherwise, manufacturer specifications,
              certifications, and performance claims remain the responsibility of the respective
              manufacturer.
            </p>

            <SectionHeading>6. Installation and Product Use</SectionHeading>
            <p>
              Customers are responsible for installing and operating products safely according to the
              manufacturer&apos;s instructions. {brand} accepts no responsibility for damage, reduced
              performance, or injury caused by improper installation, incorrect wiring, misuse, or
              unauthorized modifications.
            </p>

            <SectionHeading>7. Commercial Decisions</SectionHeading>
            <p>
              Recommendations, solar sizing calculators, and guides assist informed buying decisions
              and are not guarantees of energy output, runtime, financial savings, or investment
              returns. Actual results depend on hardware selection, sunlight conditions, installation
              quality, and usage.
            </p>

            <SectionHeading>8. External Links</SectionHeading>
            <p>
              External links are provided for convenience. {brand} does not control or guarantee
              the content, security, or services of third-party websites.
            </p>

            <SectionHeading>9. Limitation of Liability</SectionHeading>
            <p>
              To the fullest extent permitted by law, {brand} shall not be liable for indirect,
              incidental, consequential, or special damages arising from use of this website,
              reliance on published information, delivery delays, temporary outages, supplier
              issues, misuse, or events beyond reasonable control. Nothing limits rights that cannot
              be excluded under applicable law.
            </p>

            <SectionHeading>10. Future Services</SectionHeading>
            <p>
              As {brand} expands into commercial solar projects, consultations, installation support,
              digital tools, or mobile apps, this Disclaimer applies unless separate terms are
              provided.
            </p>

            <SectionHeading>11. Changes to This Disclaimer</SectionHeading>
            <p>
              {brand} reserves the right to modify this Disclaimer at any time. Updates take effect
              upon publication with a revised &ldquo;Last Updated&rdquo; date.
            </p>

            <SectionHeading>12. Contact Us</SectionHeading>
            <ContactFooterBlock
              brandName={brand}
              email={email}
              waDigits={waDigits}
              includeWhatsApp={false}
              closing={`Thank you for choosing ${brand}. We are committed to reliable solar products, honest information, and dependable service across Africa.`}
            />
          </>
        )}
      </div>
    );
  }

  // Refund & Returns Policy ('returns')
  return (
    <div className="space-y-4 text-sm leading-relaxed text-ink-secondary">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="font-semibold uppercase tracking-widest text-accent">
          Refunds, Returns &amp; Warranty
        </span>
        <span aria-hidden="true">·</span>
        <span>Last Updated: July 2026</span>
      </div>
      <h1 className="font-display text-3xl font-semibold text-ink">
        {settings.pageContents?.returns?.headline?.trim() || 'Refund & Returns Policy'}
      </h1>
      {settings.pageContents?.returns?.body?.trim() ? (
        <div className="whitespace-pre-line">{settings.pageContents.returns.body}</div>
      ) : (
        <>
          <p>
            At <strong className="text-ink">{brand}</strong>, customer satisfaction matters to us. We
            work carefully with trusted suppliers and delivery partners across our supported markets.
            This Refund &amp; Returns Policy explains when refunds, replacements, or returns may be
            approved and the conditions that apply. By placing an order with {brand}, you agree to
            this policy.
          </p>

          <SectionHeading>1. General Policy</SectionHeading>
          <p>
            Because many products are sourced from trusted suppliers and fulfilled upon order,{' '}
            {brand} does not accept returns simply because a customer changes their mind. Returns,
            replacements, and refunds are only available under the circumstances below.
          </p>

          <SectionHeading>2. Eligible Refund &amp; Replacement Requests</SectionHeading>
          <BulletList
            items={[
              'You received the wrong product.',
              'Your product arrived damaged.',
              'Your product arrived defective or failed to function as intended upon first use.',
              'Your order was approved for cancellation before dispatch.',
            ]}
          />

          <SectionHeading>3. Wrong Product Received</SectionHeading>
          <p>
            Contact us within 14 days of delivery with clear photographs of the item received and
            your order number. Once verified, {brand} will send the correct replacement or issue a
            full refund if a replacement is unavailable.
          </p>

          <SectionHeading>4. Damaged Products</SectionHeading>
          <p>
            If your order arrives damaged, contact us within 14 days of delivery with clear photos
            showing the damage and packaging, your order number, and an unboxing video if available
            (recommended). After review, we may offer a replacement or refund where appropriate.
          </p>

          <SectionHeading>5. Defective Products</SectionHeading>
          <p>
            If a product is defective upon arrival or fails during initial intended use due to a
            manufacturing defect, contact us within 14 days with a detailed description and photos
            or videos showing the defect. Approved claims are resolved via replacement or refund if
            a replacement is not reasonably available.
          </p>

          <SectionHeading>6. Order Cancellations</SectionHeading>
          <p>
            Orders may only be cancelled before entering processing or dispatch. {brand} also
            reserves the right to cancel orders due to pricing errors, stock shortages, suspected
            fraud, or payment verification issues, in which case any payment received will be
            refunded.
          </p>

          <SectionHeading>7. Non-Returnable Items</SectionHeading>
          <BulletList
            items={[
              'Products purchased by mistake or change-of-mind purchases',
              'Used products',
              'Products damaged after delivery due to misuse, improper installation, or negligence',
              'Products modified, repaired, or altered by the customer',
              'Products missing original components or accessories',
              'Clearance or final-sale items where stated',
            ]}
          />

          <SectionHeading>8. Return Shipping Costs</SectionHeading>
          <p>
            Where a return or replacement is approved due to an error by {brand} or our fulfillment
            partner, we will provide authorization instructions and cover reasonable return shipping
            costs. Unauthorized returns without prior approval may not be accepted.
          </p>

          <SectionHeading>9. Refund Method</SectionHeading>
          <p>
            Approved refunds are issued strictly to the original payment method used at checkout
            whenever possible.
          </p>

          <SectionHeading>10. Refund Processing Time</SectionHeading>
          <p>
            Once approved, please allow approximately 5–10 business days (or up to 14 business days
            depending on bank/provider schedules) for funds to reflect.
          </p>

          <SectionHeading>11. Fraud Prevention</SectionHeading>
          <p>
            {brand} reserves the right to refuse, cancel, delay, or investigate suspicious,
            unauthorized, or non-compliant orders and may request verification prior to dispatch.
          </p>

          <SectionHeading>12. Chargebacks</SectionHeading>
          <p>
            Please contact {brand} before initiating a chargeback so we can resolve issues quickly.
            If a dispute is opened, we reserve the right to share order, payment, shipping,
            delivery, and communication records with the payment provider.
          </p>

          <SectionHeading>13. Supplier Verification</SectionHeading>
          <p>
            Certain refund or replacement claims require review and verification with our
            fulfillment partner before a final decision is issued.
          </p>

          <SectionHeading>14. Limitation of Liability</SectionHeading>
          <p>
            {brand} is not responsible for damage resulting from improper installation, incorrect
            usage, unauthorized modifications, failure to follow manufacturer instructions, or
            accidents occurring after successful delivery.
          </p>

          <SectionHeading>15. Contact Us</SectionHeading>
          <p>
            To submit an eligible claim, visit{' '}
            <button
              type="button"
              onClick={onGoTrack}
              className="font-semibold text-accent underline cursor-pointer"
            >
              Track Order
            </button>{' '}
            with your order reference and email.
          </p>
          <ContactFooterBlock
            brandName={brand}
            email={email}
            waDigits={waDigits}
            closing="We are committed to reviewing every genuine claim fairly and providing responsive support throughout resolution."
          />
        </>
      )}
    </div>
  );
}
