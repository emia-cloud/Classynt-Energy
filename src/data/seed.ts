import type {
  BulkQuote,
  FaqItem,
  Order,
  Product,
  ProductReview,
  PromoCode,
  ShippingCountry,
  ShippingZoneRate,
  SolarGuide,
  StoreSettings,
  SupportClaim,
} from '../types';

import {
  HERO_AFRICA_IMAGE,
  HERO_IMAGE,
  HERO_SYSTEMS_IMAGE,
  IMG_FAN,
  IMG_GUIDE_CHOOSE,
  IMG_GUIDE_EXPLAINED,
  IMG_LAMP,
  IMG_POWER_BANK,
  IMG_ROUTER,
  IMG_SPEAKER,
  STORY_IMAGE,
  TRANSITION_STORY_IMAGE,
} from '../lib/media';

export {
  HERO_AFRICA_IMAGE,
  HERO_IMAGE,
  HERO_SYSTEMS_IMAGE,
  IMG_FAN,
  IMG_GUIDE_CHOOSE,
  IMG_GUIDE_EXPLAINED,
  IMG_LAMP,
  IMG_POWER_BANK,
  IMG_ROUTER,
  IMG_SPEAKER,
  STORY_IMAGE,
  TRANSITION_STORY_IMAGE,
};

export const INITIAL_SETTINGS: StoreSettings = {
  brandName: 'Classynt Energy',
  formerBrandName: 'JeoHelios',
  announcementText:
    'Now delivering to Nigeria & Ghana via GIG Logistics · Secure checkout with Flutterwave.',
  showAnnouncement: true,
  ngnToGhsRate: 0.0098,
  freeShippingThresholdNgn: 450000,
  supportEmail: 'support@energy.classynt.com',
  whatsappNumber: '+2348000000000',
  logisticsPartner: 'GIG Logistics',
  heroImageUrl: HERO_SYSTEMS_IMAGE,
  heroEyebrow: 'Trusted Partnerships · Classynt Group',
  heroHeadline: 'Premium Solar Systems From Trusted Global Brands',
  heroSubtitle:
    'We partner with leading solar manufacturers to bring certified panels, inverters, batteries, and everyday solar essentials—delivering dependable performance for African homes and businesses.',
  heroCtaText: 'View Solutions',
  heroSlides: [
    {
      id: 'slide-1',
      eyebrow: 'Trusted Partnerships · Formerly JeoHelios',
      headline: 'Premium Solar Systems From Trusted Global Brands',
      subtitle:
        'We partner with leading solar manufacturers to bring you certified panels, inverters, batteries, and complete energy systems—built for dependable performance and lasting value across Africa.',
      ctaText: 'View Solutions',
      secondaryCtaText: 'Get a Quote',
      imageUrl: HERO_SYSTEMS_IMAGE,
      targetCategory: 'all',
    },
    {
      id: 'slide-2',
      eyebrow: 'Empowering Africa Through Solar Innovation',
      headline: 'Powering Africa With Smarter Solar Solutions',
      subtitle:
        'Reliable solar technology built for African homes, businesses, and communities—helping you save more, stay connected, and enjoy uninterrupted power.',
      ctaText: 'Shop Solar Solutions',
      secondaryCtaText: 'Track an order',
      imageUrl: HERO_AFRICA_IMAGE,
      targetCategory: 'all',
    },
    {
      id: 'slide-3',
      eyebrow: 'Commercial & Bulk Supply',
      headline: 'Bulk & Commercial Solar Lighting Projects',
      subtitle:
        'Tailored solar lighting, cooling fans, outdoor 4G routers, and power banks for estates, schools, offices, and communities across Nigeria and Ghana.',
      ctaText: 'Explore Catalog',
      secondaryCtaText: 'Get a Quote',
      imageUrl: STORY_IMAGE,
      targetCategory: 'solar_fans',
    },
  ],
  storyImageUrl: TRANSITION_STORY_IMAGE,
  storyEyebrow: 'Formerly JeoHelios · Under Classynt Group',
  storyHeadline: 'Our Transition from JeoHelios',
  storyBody:
    'JeoHelios was founded with a simple mission: to deliver reliable solar energy solutions across Africa. As our vision expanded beyond a single product line—and as we joined the wider Classynt Group ecosystem alongside our education technology arm—we evolved our identity to Classynt Energy.\n\nThe name changed to reflect a bigger structure and shared engineering standards, but the core mission remains the same: providing practical solar e-commerce today, and building toward local solar manufacturing for Africa tomorrow.',
  footerTagline:
    'Empowering Africa Through Solar Innovation. Formerly known as JeoHelios, now Classynt Energy under Classynt Group.',
  accentColor: '#b87314',
  socialFacebook: 'https://facebook.com',
  socialInstagram: 'https://instagram.com',
  socialYoutube: 'https://youtube.com',
  metaPixelId: '',
  ga4MeasurementId: '',
  cookieBannerEnabled: true,
  bankTransferEnabled: false,
  bankName: 'GTBank / First Bank',
  bankAccountName: 'Classynt Energy Ltd',
  bankAccountNumber: '',
  bankInstructions:
    'Use your Order Reference (e.g. CE-XXXXXX) as your transfer narration. Orders are confirmed within 1 business hour.',
  businessAddress: 'Lagos, Nigeria · Delivering across Nigeria & Ghana',
  taxIdLabel: '',
  vatPercent: 0,
  christmasMode: true,
  freeShippingEnabled: true,
};

export const INITIAL_COUNTRIES: ShippingCountry[] = [
  {
    isoCode: 'NG',
    name: 'Nigeria',
    currencyCode: 'NGN',
    dialCode: '+234',
    regions: [
      'Lagos',
      'Abuja (FCT)',
      'Rivers',
      'Oyo',
      'Ogun',
      'Kano',
      'Enugu',
      'Delta',
      'Anambra',
      'Kaduna',
      'Edo',
      'Akwa Ibom',
      'Kwara',
      'Ondo',
      'Osun',
    ],
    baseFeeNgn: 6500,
    estimatedDays: '2–4 business days',
    carrierName: 'GIG Logistics',
    active: true,
    sortOrder: 1,
  },
  {
    isoCode: 'GH',
    name: 'Ghana',
    currencyCode: 'GHS',
    dialCode: '+233',
    regions: [
      'Greater Accra',
      'Ashanti',
      'Western',
      'Eastern',
      'Central',
      'Northern',
      'Volta',
      'Bono',
      'Upper East',
      'Upper West',
    ],
    baseFeeNgn: 24000,
    estimatedDays: '4–7 business days',
    carrierName: 'GIG Logistics',
    active: true,
    sortOrder: 2,
  },
];

export const INITIAL_ZONE_RATES: ShippingZoneRate[] = [
  {
    id: 'zone-ng-lagos',
    countryCode: 'NG',
    stateRegion: 'Lagos',
    lgaDistrict: '',
    feeNgn: 4500,
    estimatedDays: '1–2 business days',
    active: true,
  },
  {
    id: 'zone-ng-abuja',
    countryCode: 'NG',
    stateRegion: 'Abuja (FCT)',
    lgaDistrict: '',
    feeNgn: 6000,
    estimatedDays: '2–3 business days',
    active: true,
  },
  {
    id: 'zone-ng-rivers',
    countryCode: 'NG',
    stateRegion: 'Rivers',
    lgaDistrict: '',
    feeNgn: 7500,
    estimatedDays: '3–4 business days',
    active: true,
  },
  {
    id: 'zone-gh-accra',
    countryCode: 'GH',
    stateRegion: 'Greater Accra',
    lgaDistrict: '',
    feeNgn: 22000,
    estimatedDays: '4–6 business days',
    active: true,
  },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-fan-6mini',
    slug: '6-inch-mini-portable-solar-desk-fan-with',
    sku: 'CE-FAN-06MINI',
    title: '6 Inch Mini Portable Solar Desk Fan with',
    shortTagline: 'Reliable solar-powered essential built for daily performance.',
    category: 'solar_fans',
    description:
      'Everything in one compact solar cooling and lighting kit: 6-inch high-airflow rechargeable desk fan with built-in twin crescent LED night lamps, 4W 6V solar panel, two wired LED bulbs with inline switches, 5V USB power bank output, and dual AC/solar charging.\n\n/assets/aistudio/everything-in-one-set-poster_e23ebbe8.png',
    specs: [
      { label: 'Fan Size', value: '6 inch (5-blade portable desk fan)' },
      { label: 'Solar Panel', value: '4W 6V monocrystalline kit' },
      { label: 'Lighting Included', value: '2× wired LED bulbs + dual crescent yoke LEDs' },
      { label: 'Charging & Output', value: 'Solar + USB Type-C · 5V USB power out' },
      { label: 'Warranty', value: '12 months' },
    ],
    priceNgn: 49500,
    compareAtPriceNgn: 62000,
    stockQuantity: 25,
    featured: true,
    active: true,
    imageUrl: '/assets/aistudio/everything-in-one-set-poster_e23ebbe8.png',
    galleryUrls: [
      '/assets/aistudio/everything-in-one-set-poster_e23ebbe8.png',
      '/assets/aistudio/image_069faaaf.png',
      '/assets/aistudio/image_84de483f.png',
      IMG_FAN,
    ],
    variants: [
      { id: 'v-mini-white', label: 'Pearl White + 4W Panel + 2 Bulbs', skuSuffix: 'WHT', priceDeltaNgn: 0, stockQuantity: 25 },
    ],
    createdAt: '2026-12-20T09:00:00Z',
    updatedAt: '2026-12-22T09:00:00Z',
  },
];

export const INITIAL_PROMOS: PromoCode[] = [
  {
    id: 'promo-welcome',
    code: 'WELCOME10',
    description: '10% off your first Classynt Energy order.',
    discountType: 'percent',
    discountValue: 10,
    minOrderNgn: 30000,
    maxUses: 500,
    usesCount: 14,
    expiresAt: '2027-12-31',
    active: true,
    createdAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'promo-lagos5k',
    code: 'SOLAR5000',
    description: '₦5,000 off orders above ₦150,000.',
    discountType: 'fixed_ngn',
    discountValue: 5000,
    minOrderNgn: 150000,
    maxUses: 200,
    usesCount: 6,
    expiresAt: '2027-06-30',
    active: true,
    createdAt: '2026-12-05T00:00:00Z',
  },
];

export const INITIAL_REVIEWS: ProductReview[] = [
  {
    id: 'rev-1',
    productId: 'prod-fan-6mini',
    authorName: 'Emeka N.',
    authorEmail: 'emeka@example.com',
    rating: 5,
    title: 'Compact fan + bulbs work great through outages',
    body: 'Charges cleanly in sunlight and runs quietly on our desk all night. Having two switched LED bulbs and USB phone charging in one box is super handy.',
    verifiedPurchase: true,
    approved: true,
    createdAt: '2026-12-20T12:00:00Z',
  },
];

export const INITIAL_GUIDES: SolarGuide[] = [
  {
    id: 'guide-1',
    slug: 'how-to-choose-the-right-solar-power-system-for-your-home',
    tag: 'Solar Buying Guide',
    title: 'How to Choose the Right Solar Power System for Your Home',
    excerpt:
      'Investing in solar energy is one of the smartest decisions you can make—but only if you size panels, batteries, and inverters to your real daily usage.',
    content: `Investing in solar energy is one of the smartest decisions you can make—but only when the system matches your actual appliance loads instead of a generic one-size-fits-all package.

## 1. Evaluate Solar Panel Types
- Monocrystalline Panels: Higher efficiency, stronger performance in hot African climates, longer lifespan, and require less roof space—ideal for most homes.
- Polycrystalline Panels: More budget-friendly with slightly lower efficiency, great for tighter budgets with generous mounting space.

## 2. Pick the Right Battery Storage
- Lithium Batteries: Longer lifespan, faster charging, lightweight build, and maintenance-free (higher upfront cost, lower lifetime cost).
- Deep Cycle Lead-Acid Batteries: More affordable initially and dependable, though heavier with a shorter lifespan and routine maintenance needs.

## 3. Select the Proper Inverter
Match inverter capacity to your total appliance load, battery compatibility, and future growth. One crucial rule: never undersize your inverter.

## 4. Account for Location, Shading & Expansion
Factor in roof direction, seasonal weather, and shading from trees or walls. Also plan ahead for appliances you might add later such as freezers, water pumps, air conditioning, or a home office setup.

## Common Mistakes to Avoid
- Buying strictly on the cheapest upfront price
- Neglecting battery quality or mixing incompatible components
- Choosing an undersized inverter that cannot handle peak loads

Need help sizing hardware for your home, school, or business? Reach out through our Bulk Quote page or WhatsApp support desk.`,
    coverImageUrl: IMG_GUIDE_CHOOSE,
    readTimeMinutes: 5,
    published: true,
    createdAt: '2026-11-18T10:00:00Z',
  },
  {
    id: 'guide-2',
    slug: 'solar-energy-explained-everything-you-need-to-know',
    tag: 'Solar Basics',
    title: 'Solar Energy Explained: Everything You Need to Know Before Buying',
    excerpt:
      'Understand how PV panels convert sunlight into usable power, cloudy-weather performance, battery storage, and simple routine maintenance.',
    content: `Electricity is essential to modern life, yet unreliable power supply and rising energy costs make dependable solar power more valuable than ever.

## How Solar Energy Works
Solar photovoltaic (PV) panels capture daylight and convert it into Direct Current (DC) electricity. An inverter then converts DC electricity into Alternating Current (AC) power to run your household or office appliances.

## Does Solar Work on Cloudy or Rainy Days?
Yes. Solar panels do not need blazing direct sunshine to generate power—they continue producing electricity on overcast and rainy days, though at reduced output compared to peak sun hours.

## Why Batteries Matter
If you want uninterrupted power overnight or during grid outages, battery storage is essential. Batteries store excess daytime solar generation so lights, fans, routers, and devices keep running smoothly after sunset.

## Simple Routine Maintenance
Solar systems need minimal upkeep. Wiping dust off solar panels with a clean damp cloth every few weeks—especially during dry/harmattan season—keeps charging efficiency strong year-round.`,
    coverImageUrl: IMG_GUIDE_EXPLAINED,
    readTimeMinutes: 4,
    published: true,
    createdAt: '2026-12-01T10:00:00Z',
  },
];

export const INITIAL_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Buying',
    question: 'How do I choose the right solar system for my needs?',
    answer:
      'We recommend choosing a solar solution based on the appliances you want to power, your daily energy usage, and your budget. Our Knowledge Hub buying guides can help you make the right decision before purchasing.',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'faq-2',
    category: 'Shipping',
    question: 'Which countries does Classynt Energy currently deliver to?',
    answer:
      'We currently deliver to eligible destinations across Nigeria and Ghana via GIG Logistics, with additional African countries launching soon.',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'faq-3',
    category: 'Shipping',
    question: 'How long does delivery take?',
    answer:
      'Standard estimated delivery windows are 7–15 business days depending on the item, supplier dispatch, and your region. Locally stocked metro orders in Lagos and Abuja can arrive sooner via GIG Logistics.',
    sortOrder: 3,
    active: true,
  },
  {
    id: 'faq-4',
    category: 'Products',
    question: 'Are your solar products brand new?',
    answer:
      'Yes. All Classynt Energy (formerly JeoHelios) products are sourced brand new from trusted global manufacturers and suppliers.',
    sortOrder: 4,
    active: true,
  },
  {
    id: 'faq-5',
    category: 'Orders',
    question: 'Can I track my order?',
    answer:
      'Yes. Visit our Track Order page anytime with your order reference and checkout email to see fulfillment updates and your GIG Logistics waybill number once dispatched.',
    sortOrder: 5,
    active: true,
  },
  {
    id: 'faq-6',
    category: 'Payments',
    question: 'What payment methods do you accept?',
    answer:
      'We accept secure regional payments via Flutterwave (cards, bank transfers, USSD, and Mobile Money in Ghana) supporting both NGN and GHS.',
    sortOrder: 6,
    active: true,
  },
  {
    id: 'faq-7',
    category: 'Warranty',
    question: 'Do your products come with a warranty?',
    answer:
      'Warranty availability depends on the specific product and manufacturer. Check each individual product detail page for its exact warranty terms and coverage.',
    sortOrder: 7,
    active: true,
  },
  {
    id: 'faq-8',
    category: 'Orders',
    question: 'Can I cancel my order?',
    answer:
      'Orders not yet processed or dispatched may be cancelled by contacting our support desk immediately or submitting a cancellation request from the Track Order page. Change-of-mind returns after delivery are not accepted.',
    sortOrder: 8,
    active: true,
  },
  {
    id: 'faq-9',
    category: 'Warranty',
    question: 'What should I do if my order arrives damaged?',
    answer:
      'Please contact us within 14 days of delivery with clear photos or video evidence. Replacements or refunds are reviewed case-by-case strictly for incorrect, damaged, or defective items.',
    sortOrder: 9,
    active: true,
  },
  {
    id: 'faq-10',
    category: 'Wholesale',
    question: 'Do you offer commercial or bulk solar orders?',
    answer:
      'Yes. We welcome commercial and bulk solar project inquiries for homes, estates, schools, businesses, and communities. Submit your project details via our Bulk Quote page for a tailored quotation.',
    sortOrder: 10,
    active: true,
  },
];

export const INITIAL_ORDERS: Order[] = [
  {
    id: 'ord-1001',
    orderRef: 'CE-8492A1',
    customerName: 'Tunde Adeyemi',
    customerEmail: 'tunde.adeyemi@example.com',
    customerPhone: '+2348034412098',
    countryCode: 'NG',
    stateRegion: 'Lagos',
    lgaDistrict: 'Eti-Osa (Lekki / VI / Ikoyi)',
    deliveryAddress: '14 Admiralty Way, Lekki Phase 1',
    landmark: 'Near Ebeano Supermarket',
    currencyPaid: 'NGN',
    exchangeRateUsed: 1,
    subtotalNgn: 272923,
    discountNgn: 0,
    shippingFeeNgn: 4500,
    taxNgn: 0,
    totalNgn: 277423,
    totalCharged: 277423,
    paymentMethod: 'flutterwave',
    paymentStatus: 'paid',
    fulfillmentStatus: 'dispatched',
    refundStatus: 'none',
    refundAmountNgn: 0,
    flwTxRef: 'CLASSYNT-CE-8492A1-1797600120',
    flwTransactionId: '88291401',
    carrierName: 'GIG Logistics',
    trackingNumber: 'GIGL-LG-492018',
    staffNotes: 'Dispatched from Lagos Ikeja hub.',
    stockDeducted: true,
    createdAt: '2026-12-17T10:25:00Z',
    updatedAt: '2026-12-18T14:10:00Z',
    items: [
      {
        productId: 'prod-fan-18',
        productTitle: 'SolarBreeze 18″ Stand Fan',
        productSku: 'CE-FAN-18',
        imageUrl: IMG_FAN,
        unitPriceNgn: 239999,
        quantity: 1,
        lineTotalNgn: 239999,
      },
      {
        productId: 'prod-lmp-lc01',
        productTitle: 'LumiCamp Power Bank Lamp',
        productSku: 'CE-LMP-LC01',
        imageUrl: IMG_LAMP,
        unitPriceNgn: 32924,
        quantity: 1,
        lineTotalNgn: 32924,
      },
    ],
  },
  {
    id: 'ord-1002',
    orderRef: 'CE-7315B4',
    customerName: 'Abena Mensah',
    customerEmail: 'abena.mensah@example.com',
    customerPhone: '+233245018832',
    countryCode: 'GH',
    stateRegion: 'Greater Accra',
    lgaDistrict: 'Osu / Korle Klottey',
    digitalAddress: 'GA-183-8164',
    deliveryAddress: '28 Ring Road Central, Osu, Accra',
    landmark: 'Opposite Goil Station',
    currencyPaid: 'GHS',
    exchangeRateUsed: 0.0098,
    subtotalNgn: 173000,
    discountNgn: 0,
    shippingFeeNgn: 22000,
    taxNgn: 0,
    totalNgn: 195000,
    totalCharged: 1911.0,
    paymentMethod: 'flutterwave',
    paymentStatus: 'paid',
    fulfillmentStatus: 'processing',
    refundStatus: 'none',
    refundAmountNgn: 0,
    flwTxRef: 'CLASSYNT-CE-7315B4-1797698821',
    flwTransactionId: '88304419',
    carrierName: 'GIG Logistics',
    trackingNumber: null,
    staffNotes: 'Cross-border manifest scheduled for Tuesday dispatch.',
    stockDeducted: true,
    createdAt: '2026-12-19T13:40:00Z',
    updatedAt: '2026-12-19T13:45:00Z',
    items: [
      {
        productId: 'prod-rtr-sr300',
        productTitle: 'SolarLink EP-SR300 WiFi 6 Router',
        productSku: 'CE-RTR-SR300',
        imageUrl: IMG_ROUTER,
        unitPriceNgn: 173000,
        quantity: 1,
        lineTotalNgn: 173000,
      },
    ],
  },
  {
    id: 'ord-1003',
    orderRef: 'CE-6098C7',
    customerName: 'Chidinma Okafor',
    customerEmail: 'chidinma.o@example.com',
    customerPhone: '+2348091125531',
    countryCode: 'NG',
    stateRegion: 'Abuja (FCT)',
    lgaDistrict: 'AMAC (Wuse / Maitama / Garki / Asokoro)',
    deliveryAddress: 'Plot 211 Aminu Kano Crescent, Wuse II',
    landmark: 'Beside Banex Plaza',
    currencyPaid: 'NGN',
    exchangeRateUsed: 1,
    subtotalNgn: 549999,
    discountNgn: 0,
    shippingFeeNgn: 0,
    taxNgn: 0,
    totalNgn: 549999,
    totalCharged: 549999,
    paymentMethod: 'flutterwave',
    paymentStatus: 'paid',
    fulfillmentStatus: 'delivered',
    refundStatus: 'none',
    refundAmountNgn: 0,
    flwTxRef: 'CLASSYNT-CE-6098C7-1797400321',
    flwTransactionId: '88240192',
    carrierName: 'GIG Logistics',
    trackingNumber: 'GIGL-ABJ-784122',
    staffNotes: 'Signed by recipient at front desk.',
    stockDeducted: true,
    createdAt: '2026-12-12T08:15:00Z',
    updatedAt: '2026-12-15T17:02:00Z',
    items: [
      {
        productId: 'prod-rtr-30w',
        productTitle: 'SolarLink 30W Outdoor 4G Router',
        productSku: 'CE-RTR-30W',
        imageUrl: IMG_ROUTER,
        unitPriceNgn: 549999,
        quantity: 1,
        lineTotalNgn: 549999,
      },
    ],
  },
];

export const INITIAL_QUOTES: BulkQuote[] = [
  {
    id: 'qt-101',
    companyName: 'Greenfield Apartments',
    contactName: 'Ibrahim Bello',
    email: 'ibrahim@greenfield.ng',
    phone: '+2348055511090',
    countryCode: 'NG',
    itemsNeeded: 'SolarBreeze 18″ Stand Fan + LumiCamp Lamps',
    estimatedQuantity: '15 fans, 30 lamps',
    budgetRange: '₦3.5M – ₦5M',
    status: 'new',
    staffNotes: null,
    createdAt: '2026-12-18T11:15:00Z',
  },
];

export const INITIAL_CLAIMS: SupportClaim[] = [];
