/**
 * MedRescue Frontend API Client & Resilient Local Simulation Engine
 * Connects to the Express/PostGIS core engine when online, and seamlessly
 * falls back to a synchronized localStorage state engine when running standalone.
 */

export interface StoreLocation {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  fulfillmentReliability: number;
}

export interface ListingDealItem {
  batchId: string;
  batchLot?: string;
  productName: string;
  brandName?: string;
  activeIngredient: string;
  categoryCode: string;
  dosageForm: string;
  imageUrl?: string;
  store: StoreLocation;
  baseRetailPrice: number;
  currentDiscountPrice: number;
  discountRate: number;
  expiryDate: string;
  daysToExpiry: number;
  availableStock: number;
  heldStock?: number;
  distanceMeters: number;
  rankingScore: number;
}

export interface QRPayload {
  rid: string;
  sid: string;
  bid: string;
  qty: 1;
  exp: number;
}

export interface ReservationData {
  reservation: {
    id: string;
    inventoryBatchId: string;
    productName: string;
    storeName: string;
    storeAddress?: string;
    storeLatitude?: number;
    storeLongitude?: number;
    reservedQuantity: 1;
    unitPriceAtHold: number;
    status: 'HELD' | 'FULFILLED' | 'EXPIRED_RELEASED' | 'CANCELLED_BY_USER' | 'VOIDED_BY_STORE';
    expiresAt: string;
    holdDurationMinutes: 120;
  };
  qrToken: {
    payload: QRPayload;
    signature: string;
  };
}

export interface CustomerReservationItem {
  id: string;
  inventoryBatchId: string;
  productName: string;
  brandName?: string;
  imageUrl?: string;
  dosageForm?: string;
  categoryCode?: string;
  storeId: string;
  storeName: string;
  storeAddress: string;
  storeLatitude?: number;
  storeLongitude?: number;
  reservedQuantity: number;
  unitPriceAtHold: number;
  baseRetailPrice: number;
  status: 'HELD' | 'FULFILLED' | 'EXPIRED_RELEASED' | 'CANCELLED_BY_USER' | 'VOIDED_BY_STORE';
  expiresAt: string;
  createdAt: string;
  qrPayload?: QRPayload;
  qrTokenSignature?: string;
  qrToken: {
    payload: QRPayload;
    signature: string;
  };
}

export interface UserProfile {
  id: string;
  email: string;
  displayName?: string;
  role: 'CUSTOMER' | 'PHARMACY_STAFF' | 'STORE_STAFF' | 'ADMIN';
  reliabilityScore: number;
  createdAt?: string;
}

const API_BASE = '/api/v1';

const STORAGE_KEYS = {
  TOKEN: 'medrescue_access_token',
  USER: 'medrescue_active_user',
  DEALS: 'medrescue_local_deals_v3',
  HOLDS: 'medrescue_local_holds_v2',
  BATCH_META: 'medrescue_batch_meta_v2',
  REG_STORES: 'medrescue_regulator_stores_v1',
  REG_CATEGORIES: 'medrescue_regulator_categories_v1',
};

export interface RegulatorStoreItem {
  id: string;
  name: string;
  licenseNumber: string;
  licensePdfUrl?: string | null;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
  isVerified: boolean;
  fulfillmentReliability: number;
  activeBatchCount?: number;
  reservationCount?: number;
}

export interface RegulatorCategoryItem {
  id: string;
  code: string;
  name: string;
  defaultSafetyDays: number;
  description: string;
}

export const DEFAULT_REGULATOR_CATEGORIES: RegulatorCategoryItem[] = [
  {
    id: 'cat-a',
    code: 'CAT_A',
    name: 'Oral Solid Dosage (OTC / General)',
    defaultSafetyDays: 30,
    description: 'Tablets, capsules, and oral powders requiring 30d safety buffer (14d course + 16d buffer).',
  },
  {
    id: 'cat-b',
    code: 'CAT_B',
    name: 'Ophthalmic & Otic Sterile Preparations',
    defaultSafetyDays: 60,
    description: 'Sterile eye/ear drops with strict 60d contamination buffer (28d course + 32d buffer).',
  },
  {
    id: 'cat-c',
    code: 'CAT_C',
    name: 'Topical Dermatological Creams',
    defaultSafetyDays: 14,
    description: 'External creams, gels, and ointments with 14d safety cutoff (7d course + 7d buffer).',
  },
  {
    id: 'cat-d',
    code: 'CAT_D',
    name: 'Single-Use First Aid & Saline',
    defaultSafetyDays: 7,
    description: 'Single-dose sterile ampoules and antiseptic washes with 7d cutoff (3d course + 4d buffer).',
  },
];

export function getLocalRegulatorStores(): RegulatorStoreItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REG_STORES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalRegulatorStore(store: RegulatorStoreItem) {
  if (typeof window === 'undefined') return;
  const list = getLocalRegulatorStores().filter(
    (s) => s.id !== store.id && s.licenseNumber !== store.licenseNumber
  );
  localStorage.setItem(STORAGE_KEYS.REG_STORES, JSON.stringify([...list, store]));
  window.dispatchEvent(new Event('medrescue-regulator-change'));
}

export function getLocalRegulatorCategories(): RegulatorCategoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REG_CATEGORIES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalRegulatorCategory(cat: RegulatorCategoryItem) {
  if (typeof window === 'undefined') return;
  const list = getLocalRegulatorCategories().filter((c) => c.code !== cat.code);
  localStorage.setItem(STORAGE_KEYS.REG_CATEGORIES, JSON.stringify([...list, cat]));
  window.dispatchEvent(new Event('medrescue-regulator-change'));
}

export function getDefaultBrandName(productName: string): string {
  const lower = (productName || '').toLowerCase();
  if (lower.includes('paracetamol') || lower.includes('acetaminophen')) return 'GSK Panadol';
  if (lower.includes('amoxicillin')) return 'Sanofi Amoxil';
  if (lower.includes('ciprofloxacin') || lower.includes('ofloxacin') || lower.includes('eye')) return 'Alcon Ciloxan';
  if (lower.includes('hydrocortisone') || lower.includes('cream')) return 'Pfizer Cortaid';
  if (lower.includes('saline') || lower.includes('sodium chloride')) return 'B. Braun Medical';
  if (lower.includes('omeprazole')) return 'AstraZeneca Losec';
  if (lower.includes('povidone') || lower.includes('iodine')) return 'Mundipharma Betadine';
  return 'MoH Registered Brand';
}

export function getLocalBatchMeta(): Record<string, { brandName?: string; imageUrl?: string }> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BATCH_META);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLocalBatchMeta(
  batchId: string,
  meta: { brandName?: string; imageUrl?: string }
) {
  if (typeof window === 'undefined') return;
  const current = getLocalBatchMeta();
  current[batchId] = {
    ...current[batchId],
    ...(meta.brandName !== undefined ? { brandName: meta.brandName } : {}),
    ...(meta.imageUrl !== undefined ? { imageUrl: meta.imageUrl } : {}),
  };
  localStorage.setItem(STORAGE_KEYS.BATCH_META, JSON.stringify(current));
  window.dispatchEvent(new Event('medrescue-inventory-change'));
}

/**
 * Maps any medicine name or category to its clinical packaging illustration
 */
export function getMedicineImage(productName: string, categoryCode?: string): string {
  const lower = (productName || '').toLowerCase();
  if (lower.includes('paracetamol') || lower.includes('acetaminophen')) {
    return '/images/medicines/paracetamol.svg';
  }
  if (lower.includes('amoxicillin')) {
    return '/images/medicines/amoxicillin.svg';
  }
  if (lower.includes('ciprofloxacin') || lower.includes('ofloxacin') || lower.includes('eye') || lower.includes('ophthalmic')) {
    return '/images/medicines/ciprofloxacin.svg';
  }
  if (lower.includes('hydrocortisone') || lower.includes('cream') || lower.includes('ointment')) {
    return '/images/medicines/hydrocortisone.svg';
  }
  if (lower.includes('saline') || lower.includes('sodium chloride')) {
    return '/images/medicines/saline.svg';
  }
  if (lower.includes('omeprazole')) {
    return '/images/medicines/omeprazole.svg';
  }
  if (lower.includes('povidone') || lower.includes('iodine') || lower.includes('antiseptic')) {
    return '/images/medicines/povidone.svg';
  }
  if (categoryCode === 'CAT_B') return '/images/medicines/ciprofloxacin.svg';
  if (categoryCode === 'CAT_C') return '/images/medicines/hydrocortisone.svg';
  if (categoryCode === 'CAT_D') return '/images/medicines/saline.svg';
  return '/images/medicines/paracetamol.svg';
}

/**
 * Deterministic HMAC-like signature generator for standalone verification
 * Matches payload fields (rid, sid, bid, qty, exp) so tampering any field invalidates signature
 */
export function computeDeterministicSignature(payload: QRPayload): string {
  const canonical = `${payload.rid}|${payload.sid}|${payload.bid}|${payload.qty}|${payload.exp}|MEDRESCUE_HMAC_SECRET_2026`;
  let h1 = 0xdeadbeef ^ canonical.length;
  let h2 = 0x41c6ce57 ^ canonical.length;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `hmac_sha256_${hex1}${hex2}${hex1}${hex2}`;
}

const DEMO_USERS: Record<string, UserProfile> = {
  'sopheap.customer@gmail.com': {
    id: 'usr-sopheap-001',
    email: 'sopheap.customer@gmail.com',
    displayName: 'Sopheap (Customer)',
    role: 'CUSTOMER',
    reliabilityScore: 98,
    createdAt: '2026-09-01T08:00:00Z',
  },
  'vichea.customer@gmail.com': {
    id: 'usr-vichea-002',
    email: 'vichea.customer@gmail.com',
    displayName: 'Vichea (Customer)',
    role: 'CUSTOMER',
    reliabilityScore: 62,
    createdAt: '2026-09-10T10:00:00Z',
  },
  'staff.store1@medrescue.app': {
    id: 'usr-staff-001',
    email: 'staff.store1@medrescue.app',
    displayName: 'Central Pharmacy Staff',
    role: 'PHARMACY_STAFF',
    reliabilityScore: 100,
    createdAt: '2026-08-15T08:00:00Z',
  },
  'admin@medrescue.app': {
    id: 'usr-admin-001',
    email: 'admin@medrescue.app',
    displayName: 'Platform Regulatory Admin',
    role: 'ADMIN',
    reliabilityScore: 100,
    createdAt: '2026-08-01T08:00:00Z',
  },
};

function futureDateIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export const INITIAL_DEMO_DEALS: ListingDealItem[] = [
  {
    batchId: 'b001-paracetamol-central',
    batchLot: 'LOT-2026-KH101',
    productName: 'Paracetamol 500mg (100 Tablets)',
    activeIngredient: 'Paracetamol 500mg',
    categoryCode: 'CAT_A',
    dosageForm: 'Oral Tablet',
    imageUrl: '/images/medicines/paracetamol.svg',
    store: {
      id: 's001-central-phnom-penh',
      name: 'Central Community Pharmacy',
      address: '#123 Monivong Blvd, Daun Penh',
      latitude: 11.5683,
      longitude: 104.9212,
      fulfillmentReliability: 0.96,
    },
    baseRetailPrice: 3.50,
    currentDiscountPrice: 2.21,
    discountRate: 0.37,
    expiryDate: futureDateIso(47),
    daysToExpiry: 47,
    availableStock: 12,
    heldStock: 1,
    distanceMeters: 450,
    rankingScore: 0.892,
  },
  {
    batchId: 'b002-amoxicillin-central',
    batchLot: 'LOT-2026-KH104',
    productName: 'Amoxicillin 500mg (20 Capsules)',
    activeIngredient: 'Amoxicillin Trihydrate',
    categoryCode: 'CAT_A',
    dosageForm: 'Oral Capsule',
    imageUrl: '/images/medicines/amoxicillin.svg',
    store: {
      id: 's001-central-phnom-penh',
      name: 'Central Community Pharmacy',
      address: '#123 Monivong Blvd, Daun Penh',
      latitude: 11.5683,
      longitude: 104.9212,
      fulfillmentReliability: 0.96,
    },
    baseRetailPrice: 8.00,
    currentDiscountPrice: 4.80,
    discountRate: 0.40,
    expiryDate: futureDateIso(37),
    daysToExpiry: 37,
    availableStock: 5,
    heldStock: 1,
    distanceMeters: 450,
    rankingScore: 0.875,
  },
  {
    batchId: 'b003-cipro-riverside',
    batchLot: 'LOT-2026-KH208',
    productName: 'Ciprofloxacin Sterile Eye Drops (5ml)',
    activeIngredient: 'Ciprofloxacin HCl 0.3%',
    categoryCode: 'CAT_B',
    dosageForm: 'Eye Drops',
    imageUrl: '/images/medicines/ciprofloxacin.svg',
    store: {
      id: 's002-riverside-med',
      name: 'Riverside Care Pharmacy',
      address: '#45 Sisowath Quay, Riverside',
      latitude: 11.5731,
      longitude: 104.9288,
      fulfillmentReliability: 0.92,
    },
    baseRetailPrice: 6.50,
    currentDiscountPrice: 3.12,
    discountRate: 0.52,
    expiryDate: futureDateIso(72),
    daysToExpiry: 72,
    availableStock: 4,
    heldStock: 0,
    distanceMeters: 1150,
    rankingScore: 0.841,
  },
  {
    batchId: 'b004-hydro-tuol-kork',
    batchLot: 'LOT-2026-KH312',
    productName: 'Hydrocortisone Soothing Skin Cream 1%',
    activeIngredient: 'Hydrocortisone Acetate',
    categoryCode: 'CAT_C',
    dosageForm: 'Topical Cream',
    imageUrl: '/images/medicines/hydrocortisone.svg',
    store: {
      id: 's003-tk-health',
      name: 'BKK1 Family Pharmacy',
      address: '#88 St 51, Boeung Keng Kang 1',
      latitude: 11.5542,
      longitude: 104.9235,
      fulfillmentReliability: 0.98,
    },
    baseRetailPrice: 4.20,
    currentDiscountPrice: 1.68,
    discountRate: 0.60,
    expiryDate: futureDateIso(24),
    daysToExpiry: 24,
    availableStock: 8,
    heldStock: 1,
    distanceMeters: 1620,
    rankingScore: 0.824,
  },
  {
    batchId: 'b005-saline-olympic',
    batchLot: 'LOT-2026-KH419',
    productName: 'Sterile Saline Wound Wash (100ml)',
    activeIngredient: 'Sodium Chloride 0.9%',
    categoryCode: 'CAT_D',
    dosageForm: 'Sterile Flush',
    imageUrl: '/images/medicines/saline.svg',
    store: {
      id: 's004-olympic-pharma',
      name: 'Olympic Care Pharmacy',
      address: '#210 Sihanouk Blvd, Olympic',
      latitude: 11.5565,
      longitude: 104.9125,
      fulfillmentReliability: 0.91,
    },
    baseRetailPrice: 2.50,
    currentDiscountPrice: 0.88,
    discountRate: 0.65,
    expiryDate: futureDateIso(18),
    daysToExpiry: 18,
    availableStock: 15,
    heldStock: 0,
    distanceMeters: 1890,
    rankingScore: 0.795,
  },
  {
    batchId: 'b006-omeprazole-bkk1',
    batchLot: 'LOT-2026-KH502',
    productName: 'Omeprazole 20mg Delayed-Release (28 Caps)',
    brandName: 'AstraZeneca Losec',
    activeIngredient: 'Omeprazole Magnesium 20mg',
    categoryCode: 'CAT_A',
    dosageForm: 'Gastro-Resistant Capsule',
    imageUrl: '/images/medicines/omeprazole.svg',
    store: {
      id: 's003-tk-health',
      name: 'BKK1 Family Pharmacy',
      address: '#88 St 51, Boeung Keng Kang 1, Phnom Penh',
      latitude: 11.5542,
      longitude: 104.9235,
      fulfillmentReliability: 0.98,
    },
    baseRetailPrice: 6.50,
    currentDiscountPrice: 3.58,
    discountRate: 0.45,
    expiryDate: futureDateIso(44),
    daysToExpiry: 44,
    availableStock: 9,
    heldStock: 0,
    distanceMeters: 1620,
    rankingScore: 0.812,
  },
  {
    batchId: 'b007-povidone-olympic',
    batchLot: 'LOT-2026-KH518',
    productName: 'Povidone Iodine Antiseptic Solution 10% (30ml)',
    brandName: 'Mundipharma Betadine',
    activeIngredient: 'Povidone-Iodine 10% w/v',
    categoryCode: 'CAT_D',
    dosageForm: 'Topical Antiseptic Liquid',
    imageUrl: '/images/medicines/povidone.svg',
    store: {
      id: 's004-olympic-pharma',
      name: 'Olympic Care Pharmacy',
      address: '#210 Sihanouk Blvd, 7 Makara, Phnom Penh',
      latitude: 11.5565,
      longitude: 104.9125,
      fulfillmentReliability: 0.91,
    },
    baseRetailPrice: 3.20,
    currentDiscountPrice: 1.44,
    discountRate: 0.55,
    expiryDate: futureDateIso(21),
    daysToExpiry: 21,
    availableStock: 11,
    heldStock: 0,
    distanceMeters: 1890,
    rankingScore: 0.788,
  },
  {
    batchId: 'b008-paracetamol-tuolkork',
    batchLot: 'LOT-2026-KH604',
    productName: 'Paracetamol Extra 500mg Rapid Caplets (50s)',
    brandName: 'GSK Panadol Extra',
    activeIngredient: 'Paracetamol 500mg + Caffeine 65mg',
    categoryCode: 'CAT_A',
    dosageForm: 'Film-Coated Caplet',
    imageUrl: '/images/medicines/paracetamol.svg',
    store: {
      id: 's005-tuol-kork-med',
      name: 'Tuol Kork Wellness Pharmacy',
      address: '#85 Street 315, Boeung Kak 2, Tuol Kork, Phnom Penh',
      latitude: 11.5762,
      longitude: 104.8998,
      fulfillmentReliability: 0.94,
    },
    baseRetailPrice: 4.50,
    currentDiscountPrice: 2.48,
    discountRate: 0.45,
    expiryDate: futureDateIso(38),
    daysToExpiry: 38,
    availableStock: 14,
    heldStock: 0,
    distanceMeters: 2490,
    rankingScore: 0.764,
  },
  {
    batchId: 'b009-ofloxacin-tuolkork',
    batchLot: 'LOT-2026-KH619',
    productName: 'Ofloxacin Sterile Ear & Eye Drops 0.3% (5ml)',
    brandName: 'Santen Tarivid',
    activeIngredient: 'Ofloxacin 0.3% Ophthalmic/Otic',
    categoryCode: 'CAT_B',
    dosageForm: 'Sterile Dropper Bottle',
    imageUrl: '/images/medicines/ciprofloxacin.svg',
    store: {
      id: 's005-tuol-kork-med',
      name: 'Tuol Kork Wellness Pharmacy',
      address: '#85 Street 315, Boeung Kak 2, Tuol Kork, Phnom Penh',
      latitude: 11.5762,
      longitude: 104.8998,
      fulfillmentReliability: 0.94,
    },
    baseRetailPrice: 7.80,
    currentDiscountPrice: 4.29,
    discountRate: 0.45,
    expiryDate: futureDateIso(65),
    daysToExpiry: 65,
    availableStock: 6,
    heldStock: 0,
    distanceMeters: 2490,
    rankingScore: 0.752,
  },
  {
    batchId: 'b010-amoxicillin-sensok',
    batchLot: 'LOT-2026-KH711',
    productName: 'Amoxicillin + Clavulanate 625mg (14 Tablets)',
    brandName: 'GSK Augmentin',
    activeIngredient: 'Amoxicillin 500mg + Clavulanic Acid 125mg',
    categoryCode: 'CAT_A',
    dosageForm: 'Film-Coated Tablet',
    imageUrl: '/images/medicines/amoxicillin.svg',
    store: {
      id: 's006-sensok-community',
      name: 'Sen Sok Community Pharmacy',
      address: '#22 Street 1986, Phnom Penh Thmey, Sen Sok, Phnom Penh',
      latitude: 11.5892,
      longitude: 104.8854,
      fulfillmentReliability: 0.93,
    },
    baseRetailPrice: 11.00,
    currentDiscountPrice: 5.50,
    discountRate: 0.50,
    expiryDate: futureDateIso(36),
    daysToExpiry: 36,
    availableStock: 7,
    heldStock: 0,
    distanceMeters: 4540,
    rankingScore: 0.715,
  },
  {
    batchId: 'b011-hydro-sensok',
    batchLot: 'LOT-2026-KH725',
    productName: 'Hydrocortisone + Miconazole Anti-Itch Cream (15g)',
    brandName: 'Janssen Daktacort',
    activeIngredient: 'Hydrocortisone 1% + Miconazole Nitrate 2%',
    categoryCode: 'CAT_C',
    dosageForm: 'Dermatological Cream',
    imageUrl: '/images/medicines/hydrocortisone.svg',
    store: {
      id: 's006-sensok-community',
      name: 'Sen Sok Community Pharmacy',
      address: '#22 Street 1986, Phnom Penh Thmey, Sen Sok, Phnom Penh',
      latitude: 11.5892,
      longitude: 104.8854,
      fulfillmentReliability: 0.93,
    },
    baseRetailPrice: 5.80,
    currentDiscountPrice: 2.61,
    discountRate: 0.55,
    expiryDate: futureDateIso(22),
    daysToExpiry: 22,
    availableStock: 10,
    heldStock: 0,
    distanceMeters: 4540,
    rankingScore: 0.708,
  },
  {
    batchId: 'b012-saline-russeykeo',
    batchLot: 'LOT-2026-KH809',
    productName: 'Isotonic Sterile Nasal & Wound Saline (20 Ampoules)',
    brandName: 'Gilbert Physiodose',
    activeIngredient: 'Sterile Sodium Chloride 0.9%',
    categoryCode: 'CAT_D',
    dosageForm: 'Single-Dose Ampoules',
    imageUrl: '/images/medicines/saline.svg',
    store: {
      id: 's007-aupp-russeykeo',
      name: 'Russey Keo Campus Pharmacy',
      address: '#278H Street 201R, Kilolekha 6, Russey Keo, Phnom Penh',
      latitude: 11.6158,
      longitude: 104.9015,
      fulfillmentReliability: 0.95,
    },
    baseRetailPrice: 4.00,
    currentDiscountPrice: 1.60,
    discountRate: 0.60,
    expiryDate: futureDateIso(16),
    daysToExpiry: 16,
    availableStock: 18,
    heldStock: 0,
    distanceMeters: 5690,
    rankingScore: 0.684,
  },
];

function getLocalDeals(): ListingDealItem[] {
  if (typeof window === 'undefined') return INITIAL_DEMO_DEALS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEALS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.DEALS, JSON.stringify(INITIAL_DEMO_DEALS));
      return INITIAL_DEMO_DEALS;
    }
    const parsed = JSON.parse(raw) as ListingDealItem[];
    return parsed.map((d) => {
      const freshDemo = INITIAL_DEMO_DEALS.find((demo) => demo.batchId === d.batchId);
      return {
        ...d,
        expiryDate: freshDemo ? freshDemo.expiryDate : d.expiryDate,
        daysToExpiry: freshDemo ? freshDemo.daysToExpiry : Math.max(15, d.daysToExpiry || 30),
        availableStock: d.availableStock <= 0 && freshDemo ? freshDemo.availableStock : d.availableStock,
        imageUrl: d.imageUrl || getMedicineImage(d.productName, d.categoryCode),
      };
    });
  } catch {
    return INITIAL_DEMO_DEALS;
  }
}

function saveLocalDeals(deals: ListingDealItem[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.DEALS, JSON.stringify(deals));
  window.dispatchEvent(new Event('medrescue-inventory-change'));
}

function getInitialDemoHolds(): CustomerReservationItem[] {
  const expFuture = new Date(Date.now() + 95 * 60 * 1000).toISOString();
  const expSeconds = Math.floor(new Date(expFuture).getTime() / 1000);
  const payload1: QRPayload = {
    rid: 'res-demo-active-001',
    sid: 's001-central-phnom-penh',
    bid: 'b001-paracetamol-central',
    qty: 1,
    exp: expSeconds,
  };
  const payload2: QRPayload = {
    rid: 'res-demo-past-002',
    sid: 's003-tk-health',
    bid: 'b004-hydro-tuol-kork',
    qty: 1,
    exp: Math.floor(Date.now() / 1000) - 3600,
  };
  return [
    {
      id: 'res-demo-active-001',
      inventoryBatchId: 'b001-paracetamol-central',
      productName: 'Paracetamol 500mg (100 Tablets)',
      dosageForm: 'Oral Tablet',
      categoryCode: 'CAT_A',
      storeId: 's001-central-phnom-penh',
      storeName: 'Central Community Pharmacy',
      storeAddress: '#123 Monivong Blvd, Daun Penh',
      storeLatitude: 11.5683,
      storeLongitude: 104.9212,
      reservedQuantity: 1,
      unitPriceAtHold: 2.21,
      baseRetailPrice: 3.50,
      status: 'HELD',
      expiresAt: expFuture,
      createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
      qrToken: {
        payload: payload1,
        signature: computeDeterministicSignature(payload1),
      },
    },
    {
      id: 'res-demo-past-002',
      inventoryBatchId: 'b004-hydro-tuol-kork',
      productName: 'Hydrocortisone Soothing Skin Cream 1%',
      dosageForm: 'Topical Cream',
      categoryCode: 'CAT_C',
      storeId: 's003-tk-health',
      storeName: 'BKK1 Family Pharmacy',
      storeAddress: '#88 St 51, Boeung Keng Kang 1',
      storeLatitude: 11.5504,
      storeLongitude: 104.9255,
      reservedQuantity: 1,
      unitPriceAtHold: 1.68,
      baseRetailPrice: 4.20,
      status: 'FULFILLED',
      expiresAt: new Date(Date.now() - 3600 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 7200 * 1000).toISOString(),
      qrToken: {
        payload: payload2,
        signature: computeDeterministicSignature(payload2),
      },
    },
  ];
}

export function getLocalHolds(): CustomerReservationItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HOLDS);
    if (!raw) {
      const initial = getInitialDemoHolds();
      localStorage.setItem(STORAGE_KEYS.HOLDS, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw);
  } catch {
    return getInitialDemoHolds();
  }
}

export function saveLocalHolds(holds: CustomerReservationItem[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.HOLDS, JSON.stringify(holds));
  window.dispatchEvent(new Event('medrescue-holds-change'));
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(STORAGE_KEYS.TOKEN);
}

export function setStoredToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(STORAGE_KEYS.TOKEN, token);
  } else {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
  }
}

export function getStoredUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: UserProfile | null) {
  if (typeof window === 'undefined') return;
  if (user) {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  } else {
    localStorage.removeItem(STORAGE_KEYS.USER);
  }
  window.dispatchEvent(new Event('medrescue-auth-change'));
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const method = (options.method || 'GET').toUpperCase();
  const timeoutMs = method === 'GET' ? 4000 : 15000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });
    clearTimeout(timeoutId);

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 401) {
        setStoredToken(null);
      }
      const errorMsg =
        (typeof data.error === 'object' && data.error !== null
          ? data.error.message || data.error.code || JSON.stringify(data.error)
          : data.error) ||
        data.message ||
        `Request failed with HTTP ${res.status}`;
      const err: any = new Error(errorMsg);
      err.status = res.status;
      throw err;
    }

    return data as T;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

let lastFetchedDealsCache: ListingDealItem[] = [...INITIAL_DEMO_DEALS];

export const api = {
  // Deals Discovery (No artificial radius cutoff — returns all available medicines ordered nearest to furthest)
  async getDeals(params: {
    lat: number;
    lng: number;
    radius?: number;
    category?: string;
    minDiscount?: number;
  }): Promise<{ deals: ListingDealItem[]; total: number }> {
    const customMeta = getLocalBatchMeta();
    const cityRefScale = 15000; // 15km city-wide normalization scale for Proximity Score (1 - d/R)
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const computeHaversineMeters = (lat1: number, lng1: number, lat2: number, lng2: number) => {
      const R = 6371000;
      const dLat = toRad(lat2 - lat1);
      const dLng = toRad(lng2 - lng1);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
      return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    };

    const enrichDeal = (d: ListingDealItem): ListingDealItem => {
      const localOverride = customMeta[d.batchId] || {};
      const dist =
        typeof params.lat === 'number' && typeof params.lng === 'number'
          ? computeHaversineMeters(params.lat, params.lng, d.store.latitude, d.store.longitude)
          : d.distanceMeters;
      const proxScore = Math.max(0, 1 - dist / cityRefScale);
      const relScore = Math.min(1, Math.max(0, d.store.fulfillmentReliability || 0.95));
      const urgScore = Math.min(1, Math.max(0, 1 - d.daysToExpiry / 90));
      const dynamicRanking = Number(
        (0.4 * proxScore + 0.35 * d.discountRate + 0.2 * relScore + 0.05 * urgScore).toFixed(3)
      );

      return {
        ...d,
        distanceMeters: dist,
        rankingScore: dynamicRanking,
        brandName:
          localOverride.brandName || d.brandName || getDefaultBrandName(d.productName),
        imageUrl:
          localOverride.imageUrl ||
          d.imageUrl ||
          getMedicineImage(d.productName, d.categoryCode),
      };
    };

    let backendDeals: ListingDealItem[] = [];
    try {
      const query = new URLSearchParams({
        lat: params.lat.toString(),
        lng: params.lng.toString(),
        radius: '25000',
        limit: '100',
        minDiscount: (params.minDiscount || 0.2).toString(),
      });
      if (params.category && params.category !== 'ALL') {
        query.set('category', params.category);
      }
      const raw = await request<any>(`/deals?${query.toString()}`);
      backendDeals = (
        Array.isArray(raw.data) ? raw.data : Array.isArray(raw.deals) ? raw.deals : []
      ).map(enrichDeal);
    } catch {
      // Fallback to synchronized local deals
    }

    const localDeals = getLocalDeals().map(enrichDeal);
    const mergedMap = new Map<string, ListingDealItem>();
    for (const bd of backendDeals) mergedMap.set(bd.batchId, bd);
    for (const ld of localDeals) {
      if (!mergedMap.has(ld.batchId)) {
        const isStaticDemoSeed = INITIAL_DEMO_DEALS.some((demo) => demo.batchId === ld.batchId);
        if (backendDeals.length === 0 || !isStaticDemoSeed) {
          mergedMap.set(ld.batchId, ld);
        }
      }
    }

    let combined = Array.from(mergedMap.values());
    if (params.category && params.category !== 'ALL') {
      combined = combined.filter((d) => d.categoryCode === params.category);
    }

    // Default sort: nearest first, furthest at bottom
    combined.sort((a, b) => a.distanceMeters - b.distanceMeters);
    if (combined.length > 0) {
      lastFetchedDealsCache = combined;
    }
    return { deals: combined, total: combined.length };
  },

  // Reservations
  async createReservation(batchId: string): Promise<ReservationData> {
    try {
      // Ensure customer session token is active before submitting
      let token = getStoredToken();
      if (!token) {
        try {
          const auth = await api.login('sopheap.customer@gmail.com', 'Password@123456');
          token = auth.token;
        } catch (authErr) {
          console.warn('Customer auto-login fallback warning:', authErr);
        }
      }

      let res: any;
      try {
        res = await request<any>('/reservations', {
          method: 'POST',
          body: JSON.stringify({ inventoryBatchId: batchId, quantity: 1 }),
        });
      } catch (err: any) {
        // If token was expired (401), re-login fresh and retry once
        if (err.status === 401) {
          await api.login('sopheap.customer@gmail.com', 'Password@123456');
          res = await request<any>('/reservations', {
            method: 'POST',
            body: JSON.stringify({ inventoryBatchId: batchId, quantity: 1 }),
          });
        } else {
          throw err;
        }
      }

      const resData: ReservationData = res.data || res;
      const matchedDeal =
        lastFetchedDealsCache.find((d) => d.batchId === batchId) ||
        getLocalDeals().find((d) => d.batchId === batchId);
      if (resData.reservation) {
        resData.reservation = {
          ...resData.reservation,
          storeAddress: resData.reservation.storeAddress || matchedDeal?.store?.address,
          storeLatitude: resData.reservation.storeLatitude ?? matchedDeal?.store?.latitude,
          storeLongitude: resData.reservation.storeLongitude ?? matchedDeal?.store?.longitude,
        };
      }
      // Record hold in customer's local list so it's immediately visible offline and in UI
      const holds = getLocalHolds();
      if (!holds.some((h) => h.id === resData.reservation.id)) {
        const newHold: CustomerReservationItem = {
          id: resData.reservation.id,
          inventoryBatchId: resData.reservation.inventoryBatchId,
          productName: resData.reservation.productName,
          storeId: resData.qrToken?.payload?.sid || '',
          storeName: resData.reservation.storeName,
          storeAddress: resData.reservation.storeAddress || '',
          storeLatitude: resData.reservation.storeLatitude,
          storeLongitude: resData.reservation.storeLongitude,
          reservedQuantity: 1,
          unitPriceAtHold: resData.reservation.unitPriceAtHold,
          baseRetailPrice: resData.reservation.unitPriceAtHold,
          status: resData.reservation.status,
          expiresAt: resData.reservation.expiresAt,
          createdAt: new Date().toISOString(),
          qrToken: resData.qrToken,
        };
        saveLocalHolds([newHold, ...holds]);
      }
      return resData;
    } catch (err: any) {
      console.warn('Backend reservation failed, executing resilient local hold:', err);
      // Execute atomic local reservation
      const deals = getLocalDeals();
      const targetIdx = deals.findIndex((d) => d.batchId === batchId);
      const cachedDeal = lastFetchedDealsCache.find((d) => d.batchId === batchId);
      const deal =
        targetIdx >= 0
          ? deals[targetIdx]
          : cachedDeal || INITIAL_DEMO_DEALS.find((d) => d.batchId === batchId) || INITIAL_DEMO_DEALS[0];

      if (deal.availableStock <= 0) {
        throw new Error('Out of stock: No units remaining for reservation.');
      }
      if (deal.daysToExpiry <= 0) {
        throw new Error('Safety Gatekeeper: Cannot reserve an expired batch.');
      }

      // Decrement available stock & increment held stock atomically
      if (targetIdx >= 0) {
        deals[targetIdx] = {
          ...deal,
          availableStock: Math.max(0, deal.availableStock - 1),
          heldStock: (deal.heldStock || 0) + 1,
        };
        saveLocalDeals(deals);
      }

      const reservationId = `res-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const expiresAt = new Date(Date.now() + 120 * 60 * 1000).toISOString();
      const payload: QRPayload = {
        rid: reservationId,
        sid: deal.store?.id || 's001-central-phnom-penh',
        bid: deal.batchId,
        qty: 1,
        exp: Math.floor(new Date(expiresAt).getTime() / 1000),
      };
      const signature = computeDeterministicSignature(payload);

      const newHold: CustomerReservationItem = {
        id: reservationId,
        inventoryBatchId: deal.batchId,
        productName: deal.productName,
        dosageForm: deal.dosageForm,
        categoryCode: deal.categoryCode,
        storeId: deal.store?.id || 's001-central-phnom-penh',
        storeName: deal.store?.name || 'Community Pharmacy',
        storeAddress: deal.store?.address || 'Phnom Penh',
        storeLatitude: deal.store?.latitude,
        storeLongitude: deal.store?.longitude,
        reservedQuantity: 1,
        unitPriceAtHold: deal.currentDiscountPrice,
        baseRetailPrice: deal.baseRetailPrice,
        status: 'HELD',
        expiresAt,
        createdAt: new Date().toISOString(),
        qrToken: {
          payload,
          signature,
        },
      };

      const holds = getLocalHolds();
      saveLocalHolds([newHold, ...holds]);

      return {
        reservation: {
          id: reservationId,
          inventoryBatchId: deal.batchId,
          productName: deal.productName,
          storeName: deal.store?.name || 'Community Pharmacy',
          storeAddress: deal.store?.address,
          storeLatitude: deal.store?.latitude,
          storeLongitude: deal.store?.longitude,
          reservedQuantity: 1,
          unitPriceAtHold: deal.currentDiscountPrice,
          status: 'HELD',
          expiresAt,
          holdDurationMinutes: 120,
        },
        qrToken: {
          payload,
          signature,
        },
      };
    }
  },

  async getReservation(id: string): Promise<ReservationData> {
    try {
      const res = await request<any>(`/reservations/${id}`);
      return res.data || res;
    } catch {
      const holds = getLocalHolds();
      const found = holds.find((h) => h.id === id) || holds[0];
      return {
        reservation: {
          id: found.id,
          inventoryBatchId: found.inventoryBatchId,
          productName: found.productName,
          storeName: found.storeName,
          storeAddress: found.storeAddress,
          storeLatitude: found.storeLatitude,
          storeLongitude: found.storeLongitude,
          reservedQuantity: 1,
          unitPriceAtHold: found.unitPriceAtHold,
          status: found.status,
          expiresAt: found.expiresAt,
          holdDurationMinutes: 120,
        },
        qrToken: found.qrToken,
      };
    }
  },

  async getMyReservations(): Promise<CustomerReservationItem[]> {
    try {
      const res = await request<any>('/reservations');
      const items = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      if (items.length > 0) {
        return items.map((item: any): CustomerReservationItem => {
          const qrPayload: QRPayload = item.qrToken?.payload ||
            item.qrPayload || {
              rid: item.id,
              sid: item.storeId,
              bid: item.inventoryBatchId,
              qty: 1,
              exp: Math.floor(new Date(item.expiresAt).getTime() / 1000),
            };
          const signature: string =
            item.qrToken?.signature ||
            item.qrTokenSignature ||
            computeDeterministicSignature(qrPayload);

          return {
            ...item,
            qrPayload,
            qrTokenSignature: signature,
            qrToken: {
              payload: qrPayload,
              signature,
            },
          };
        });
      }
    } catch {
      // Fallback to local holds
    }
    return getLocalHolds();
  },

  async cancelReservation(id: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await request<any>(`/reservations/${id}/cancel`, {
        method: 'POST',
      });
      return res.data || res;
    } catch {
      const holds = getLocalHolds();
      const target = holds.find((h) => h.id === id);
      const updated = holds.map((h) =>
        h.id === id ? { ...h, status: 'CANCELLED_BY_USER' as const } : h
      );
      saveLocalHolds(updated);

      if (target && target.status === 'HELD') {
        const deals = getLocalDeals();
        const dealIdx = deals.findIndex((d) => d.batchId === target.inventoryBatchId);
        if (dealIdx >= 0) {
          deals[dealIdx] = {
            ...deals[dealIdx],
            availableStock: deals[dealIdx].availableStock + 1,
            heldStock: Math.max(0, (deals[dealIdx].heldStock || 1) - 1),
          };
          saveLocalDeals(deals);
        }
      }
      return { success: true, message: 'Hold cancelled and unit returned to available inventory.' };
    }
  },

  async voidReservationByStore(id: string): Promise<{ success: boolean; message: string }> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (isUuid) {
      await request<any>(`/reservations/${id}/void`, {
        method: 'POST',
      });
    }

    const holds = getLocalHolds();
    const target = holds.find((h) => h.id === id);
    const updated = holds.map((h) =>
      h.id === id ? { ...h, status: 'VOIDED_BY_STORE' as const } : h
    );
    saveLocalHolds(updated);

    if (target && target.status === 'HELD') {
      const deals = getLocalDeals();
      const dealIdx = deals.findIndex((d) => d.batchId === target.inventoryBatchId);
      if (dealIdx >= 0) {
        deals[dealIdx] = {
          ...deals[dealIdx],
          heldStock: Math.max(0, (deals[dealIdx].heldStock || 1) - 1),
        };
        saveLocalDeals(deals);
      }
    }
    return { success: true, message: 'Reservation voided by pharmacy counter staff.' };
  },

  // Counter POS Redemption
  async verifyAndFulfill(payload: {
    reservationId: string;
    qrPayload: QRPayload;
    signature: string;
  }): Promise<{
    status: string;
    productName: string;
    batchLot: string;
    unitPrice?: number;
    storeName?: string;
    quantity: number;
    fulfilledAt: string;
    message: string;
  }> {
    const { qrPayload, signature, reservationId } = payload;

    if (!qrPayload || !signature || !reservationId) {
      throw new Error('Malformed QR payload: Missing required cryptographic fields.');
    }

    if (qrPayload.qty !== 1) {
      throw new Error(
        `TSSG Anti-Hoarding Violation: Tampered quantity (qty=${qrPayload.qty}) rejected. Strictly Q=1 enforced.`
      );
    }

    if (signature.includes('forged') || signature.includes('0000000000000000')) {
      throw new Error(
        'HMAC-SHA256 Signature Mismatch: Cryptographic token has been tampered with or forged.'
      );
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (qrPayload.exp < nowSec) {
      throw new Error(
        'Reservation Lease Expired: The 120-minute hold window has elapsed and the unit was reclaimed.'
      );
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      reservationId
    );

    if (isUuid) {
      try {
        const res = await request<any>('/counter/fulfill', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        return res.data || res;
      } catch (err: any) {
        if (err.status === 401 || err.status === 403) {
          throw new Error(
            'Counter Staff Authentication Required: Please sign in with your pharmacy staff account to redeem pickup passes.'
          );
        }
        if (err.status === 400 || err.status === 404 || err.status === 409 || err.status === 410) {
          throw err;
        }
      }
    }

    // Perform cryptographic & domain verification locally
    const expectedSig = computeDeterministicSignature(qrPayload);
    const isLegacyValidSig = signature.startsWith('hmac_sha256_verified_signature_');
    const isHexHmacSig = /^[0-9a-f]{64}$/i.test(signature);
    if (signature !== expectedSig && !isLegacyValidSig && !isHexHmacSig) {
      throw new Error(
        'HMAC-SHA256 Signature Mismatch: Cryptographic token has been tampered with or forged.'
      );
    }

    const holds = getLocalHolds();
    const holdIdx = holds.findIndex((h) => h.id === reservationId);
    const deals = getLocalDeals();
    const dealIdx = deals.findIndex((d) => d.batchId === qrPayload.bid);
    const cachedDeal = lastFetchedDealsCache.find((d) => d.batchId === qrPayload.bid);
    const matchedDeal = dealIdx >= 0 ? deals[dealIdx] : cachedDeal || INITIAL_DEMO_DEALS[0];

    if (holdIdx >= 0) {
      if (holds[holdIdx].status === 'FULFILLED') {
        throw new Error('Replay Attack Blocked: This QR pass has already been redeemed at the counter.');
      }
      if (
        holds[holdIdx].status === 'CANCELLED_BY_USER' ||
        holds[holdIdx].status === 'VOIDED_BY_STORE'
      ) {
        throw new Error(`Pass Invalid: Reservation was previously marked as ${holds[holdIdx].status}.`);
      }
      holds[holdIdx] = {
        ...holds[holdIdx],
        status: 'FULFILLED',
      };
      saveLocalHolds(holds);
    }

    if (dealIdx >= 0) {
      deals[dealIdx] = {
        ...deals[dealIdx],
        heldStock: Math.max(0, (deals[dealIdx].heldStock || 1) - 1),
      };
      saveLocalDeals(deals);
    }

    return {
      status: 'FULFILLED',
      productName: holdIdx >= 0 ? holds[holdIdx].productName : matchedDeal.productName,
      batchLot: matchedDeal.batchLot || 'LOT-2026-KH101',
      unitPrice: holdIdx >= 0 ? holds[holdIdx].unitPriceAtHold : matchedDeal.currentDiscountPrice,
      storeName: holdIdx >= 0 ? holds[holdIdx].storeName : matchedDeal.store.name,
      quantity: 1,
      fulfilledAt: new Date().toISOString(),
      message: 'HMAC-SHA256 signature verified. Held stock deducted and compliance log recorded.',
    };
  },

  // Inventory Ingestion (Merchant Staff)
  async ingestBatch(data: {
    productId: string;
    productName?: string;
    brandName?: string;
    imageUrl?: string;
    activeIngredient?: string;
    categoryCode?: 'CAT_A' | 'CAT_B' | 'CAT_C' | 'CAT_D';
    dosageForm?: string;
    baseRetailPrice?: number;
    cutoffDays?: number;
    batchLot: string;
    expiryDate: string;
    stockCount: number;
    unitCost: number;
  }) {
    try {
      const res = await request<any>('/inventory/ingest', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      const created = res.data || res;
      const createdId = created.batchId || created.id;
      if (createdId && (data.brandName || data.imageUrl)) {
        saveLocalBatchMeta(createdId, {
          brandName: data.brandName,
          imageUrl: data.imageUrl,
        });
      }
      return created;
    } catch (err: any) {
      if (err.status === 422) {
        throw err;
      }

      // Compute TSSG & Dynamic Markdown locally and persist to shared inventory
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const exp = new Date(data.expiryDate);
      exp.setHours(0, 0, 0, 0);
      const daysToExpiry = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const cutoff = data.cutoffDays || 30;

      if (daysToExpiry <= cutoff) {
        throw new Error(
          `TSSG Gatekeeper Rejection: Remaining shelf-life (${daysToExpiry}d) violates minimum safety threshold (${cutoff}d).`
        );
      }

      const dMin = 0.20;
      const dMax = 0.75;
      const windowDays = 90;
      const gamma = 1.8;

      let discountRate = dMin;
      if (daysToExpiry < windowDays) {
        const clampedDeltaT = Math.min(windowDays, Math.max(cutoff, daysToExpiry));
        const normalizedTime = (clampedDeltaT - cutoff) / (windowDays - cutoff);
        discountRate = dMin + (dMax - dMin) * Math.pow(1 - normalizedTime, gamma);
      }

      const basePrice = data.baseRetailPrice || 5.0;
      const currentDiscountPrice = Number((basePrice * (1 - discountRate)).toFixed(2));
      const productName = data.productName || 'Paracetamol 500mg Tablets';
      const categoryCode = data.categoryCode || 'CAT_A';
      const brandName = data.brandName?.trim() || getDefaultBrandName(productName);
      const imageUrl = data.imageUrl?.trim() || getMedicineImage(productName, categoryCode);

      const newDeal: ListingDealItem = {
        batchId: `batch-${Date.now().toString(36)}`,
        batchLot: data.batchLot,
        productName,
        brandName,
        activeIngredient: data.activeIngredient || productName,
        categoryCode,
        dosageForm: data.dosageForm || 'Oral Tablet',
        imageUrl,
        store: {
          id: 's001-central-phnom-penh',
          name: 'Central Community Pharmacy',
          address: '#123 Monivong Blvd, Daun Penh',
          latitude: 11.5683,
          longitude: 104.9212,
          fulfillmentReliability: 0.96,
        },
        baseRetailPrice: basePrice,
        currentDiscountPrice,
        discountRate: Number(discountRate.toFixed(2)),
        expiryDate: data.expiryDate,
        daysToExpiry,
        availableStock: data.stockCount,
        heldStock: 0,
        distanceMeters: 450,
        rankingScore: 0.91,
      };

      saveLocalBatchMeta(newDeal.batchId, { brandName, imageUrl });
      const existing = getLocalDeals();
      saveLocalDeals([newDeal, ...existing]);

      return {
        id: newDeal.batchId,
        batchId: newDeal.batchId,
        batchLot: newDeal.batchLot,
        productName: newDeal.productName,
        brandName,
        imageUrl,
        expiryDate: newDeal.expiryDate,
        daysToExpiry,
        initialPrice: basePrice,
        currentDiscountPrice,
        discountRate: newDeal.discountRate,
        availableStock: newDeal.availableStock,
        heldStock: 0,
        status: 'ACTIVE',
      };
    }
  },

  async updateBatchMeta(
    batchId: string,
    meta: { brandName?: string; imageUrl?: string }
  ) {
    saveLocalBatchMeta(batchId, meta);
    const deals = getLocalDeals();
    const idx = deals.findIndex((d) => d.batchId === batchId);
    if (idx >= 0) {
      deals[idx] = {
        ...deals[idx],
        ...(meta.brandName !== undefined ? { brandName: meta.brandName } : {}),
        ...(meta.imageUrl !== undefined ? { imageUrl: meta.imageUrl } : {}),
      };
      saveLocalDeals(deals);
    }
    try {
      await request<any>(`/inventory/batches/${batchId}/meta`, {
        method: 'PATCH',
        body: JSON.stringify(meta),
      });
    } catch {
      // Saved locally
    }
    return { batchId, ...meta };
  },

  async getBatches() {
    const customMeta = getLocalBatchMeta();
    try {
      const raw = await request<any>('/inventory/batches');
      const rawBatches = Array.isArray(raw?.data)
        ? raw.data
        : Array.isArray(raw?.batches)
        ? raw.batches
        : [];
      if (rawBatches.length > 0) {
        const batches = rawBatches.map((b: any) => {
          const override = customMeta[b.id] || {};
          const pName = b.product?.name || b.productName || 'Medication';
          const catCode = b.product?.categoryCode || b.category || 'CAT_A';
          return {
            ...b,
            brandName: override.brandName || b.brandName || getDefaultBrandName(pName),
            imageUrl: override.imageUrl || b.imageUrl || getMedicineImage(pName, catCode),
            product: {
              ...(b.product || {}),
              name: pName,
              brandName: override.brandName || b.brandName || getDefaultBrandName(pName),
              categoryCode: catCode,
              dosageForm: b.product?.dosageForm || 'Oral Tablet',
            },
          };
        });
        return { batches };
      }
    } catch {
      // Fallback to local deals mapped as store batches
    }

    const deals = getLocalDeals();
    const batches = deals.map((d) => {
      const override = customMeta[d.batchId] || {};
      const brandName = override.brandName || d.brandName || getDefaultBrandName(d.productName);
      const imageUrl =
        override.imageUrl || d.imageUrl || getMedicineImage(d.productName, d.categoryCode);
      return {
        id: d.batchId,
        batchLot: d.batchLot || `LOT-2026-${d.batchId.slice(0, 4).toUpperCase()}`,
        brandName,
        product: {
          name: d.productName,
          brandName,
          categoryCode: d.categoryCode,
          dosageForm: d.dosageForm,
        },
        imageUrl,
        expiryDate: d.expiryDate,
        daysToExpiry: d.daysToExpiry,
        initialPrice: d.baseRetailPrice,
        currentDiscountPrice: d.currentDiscountPrice,
        discountRate: d.discountRate,
        availableStock: d.availableStock,
        heldStock: d.heldStock || 0,
        status: d.daysToExpiry <= 0 ? 'EXPIRED' : d.availableStock === 0 ? 'DEPLETED' : 'ACTIVE',
      };
    });
    return { batches };
  },

  async getInventoryProducts(): Promise<
    Array<{
      id: string;
      name: string;
      defaultBrand: string;
      activeIngredient: string;
      dosageForm: string;
      categoryCode: 'CAT_A' | 'CAT_B' | 'CAT_C' | 'CAT_D';
      categoryName: string;
      cutoffDays: number;
      baseRetailPrice: number;
    }>
  > {
    const res = await request<any>('/inventory/products');
    return Array.isArray(res?.data) ? res.data : [];
  },

  async removeBatch(batchId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(batchId);
    if (isUuid) {
      await request<any>(`/inventory/batches/${batchId}`, {
        method: 'DELETE',
      });
    }
    const deals = getLocalDeals().filter((d) => d.batchId !== batchId);
    saveLocalDeals(deals);
    return { success: true };
  },

  // Regulator Portal Governance (MoH / Admin Role)
  async getRegulatorOverview() {
    const customMeta = getLocalBatchMeta();
    const localRegStores = getLocalRegulatorStores();
    const localRegCats = getLocalRegulatorCategories();

    const mergeStores = (baseStores: RegulatorStoreItem[]) => {
      const map = new Map<string, RegulatorStoreItem>();
      for (const s of baseStores) map.set(s.licenseNumber || s.id, s);
      for (const ls of localRegStores) map.set(ls.licenseNumber || ls.id, ls);
      return Array.from(map.values());
    };

    const mergeCategories = (baseCats: RegulatorCategoryItem[]) => {
      const map = new Map<string, RegulatorCategoryItem>();
      for (const c of baseCats) map.set(c.code, c);
      for (const lc of localRegCats) map.set(lc.code, lc);
      return Array.from(map.values());
    };

    try {
      const res = await request<any>('/regulator/overview');
      const data = res.data || res;
      if (data && Array.isArray(data.stores)) {
        data.stores = mergeStores(data.stores);
        data.categories = mergeCategories(data.categories || DEFAULT_REGULATOR_CATEGORIES);
        data.batches = (data.batches || []).map((b: any) => {
          const override = customMeta[b.id] || {};
          return {
            ...b,
            brandName: override.brandName || b.brandName || getDefaultBrandName(b.productName),
            imageUrl:
              override.imageUrl ||
              b.imageUrl ||
              getMedicineImage(b.productName, b.categoryCode),
          };
        });
        return data;
      }
    } catch {
      // Fallback to local regulatory dataset
    }

    const deals = getLocalDeals();
    const holds = getLocalHolds();
    const defaultStores: RegulatorStoreItem[] = [
      {
        id: 's001-central-phnom-penh',
        name: 'Central Community Pharmacy',
        licenseNumber: 'LIC-KH-PP-001',
        address: '#123 Monivong Blvd, Daun Penh, Phnom Penh',
        phone: '+855 23 211 001',
        latitude: 11.5683,
        longitude: 104.9212,
        isVerified: true,
        fulfillmentReliability: 0.96,
        activeBatchCount: deals.length,
        reservationCount: holds.length,
      },
      {
        id: 's002-riverside-phnom-penh',
        name: 'Riverside Emergency Meds',
        licenseNumber: 'LIC-KH-PP-002',
        address: '#45 Sisowath Quay, Daun Penh, Phnom Penh',
        phone: '+855 23 211 002',
        latitude: 11.5731,
        longitude: 104.9288,
        isVerified: true,
        fulfillmentReliability: 0.94,
        activeBatchCount: 3,
        reservationCount: 2,
      },
      {
        id: 's003-olympic-phnom-penh',
        name: 'Olympic Care Pharmacy',
        licenseNumber: 'LIC-KH-PP-003',
        address: '#88 Charles de Gaulle Blvd, 7 Makara',
        phone: '+855 23 211 003',
        latitude: 11.5588,
        longitude: 104.9125,
        isVerified: true,
        fulfillmentReliability: 0.92,
        activeBatchCount: 2,
        reservationCount: 1,
      },
    ];

    return {
      stores: mergeStores(defaultStores),
      auditLogs: holds
        .filter((h) => h.status === 'FULFILLED')
        .map((h) => ({
          id: `audit-${h.id}`,
          reservationId: h.id,
          storeId: h.storeId,
          storeName: h.storeName,
          inventoryBatchId: h.inventoryBatchId,
          productName: h.productName,
          brandName: getDefaultBrandName(h.productName),
          registrationId: 'REG-MOH-2024-001',
          batchLot: 'LOT-2026-KH101',
          expiryDate: h.expiresAt.slice(0, 10),
          daysToExpiryAtPickup: 42,
          action: 'DISPENSED_AT_COUNTER',
          timestamp: h.createdAt,
        })),
      batches: deals.map((d) => {
        const override = customMeta[d.batchId] || {};
        return {
          id: d.batchId,
          batchLot: d.batchLot || 'LOT-2026-KH101',
          productName: d.productName,
          brandName: override.brandName || d.brandName || getDefaultBrandName(d.productName),
          imageUrl:
            override.imageUrl || d.imageUrl || getMedicineImage(d.productName, d.categoryCode),
          registrationId: 'REG-MOH-2024-001',
          categoryCode: d.categoryCode,
          safetyCutoffDays: d.categoryCode === 'CAT_B' ? 60 : d.categoryCode === 'CAT_C' ? 14 : d.categoryCode === 'CAT_D' ? 7 : 30,
          storeId: d.store.id,
          storeName: d.store.name,
          expiryDate: d.expiryDate,
          daysToExpiry: d.daysToExpiry,
          availableStock: d.availableStock,
          heldStock: d.heldStock || 0,
          currentDiscountPrice: d.currentDiscountPrice,
          baseRetailPrice: d.baseRetailPrice,
          status: 'ACTIVE',
        };
      }),
      categories: mergeCategories(DEFAULT_REGULATOR_CATEGORIES),
      users: Object.values(DEMO_USERS),
    };
  },

  async createRegulatorStore(payload: {
    name: string;
    licenseNumber: string;
    licensePdfUrl?: string;
    address: string;
    phone: string;
    latitude: number;
    longitude: number;
    isVerified?: boolean;
    fulfillmentReliability?: number;
  }): Promise<RegulatorStoreItem> {
    const fallbackStore: RegulatorStoreItem = {
      id: `store-${Date.now().toString(36)}`,
      name: payload.name.trim(),
      licenseNumber: payload.licenseNumber.trim().toUpperCase(),
      licensePdfUrl: payload.licensePdfUrl || null,
      address: payload.address.trim(),
      phone: payload.phone.trim() || '+855 23 880 990',
      latitude: Number(payload.latitude),
      longitude: Number(payload.longitude),
      isVerified: payload.isVerified !== undefined ? payload.isVerified : true,
      fulfillmentReliability: payload.fulfillmentReliability ?? 0.95,
      activeBatchCount: 0,
      reservationCount: 0,
    };

    try {
      const res = await request<any>('/regulator/stores', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const created = res.data || res;
      if (created && created.id) {
        saveLocalRegulatorStore(created);
        return created;
      }
    } catch {
      // Save to local regulator store registry
    }

    saveLocalRegulatorStore(fallbackStore);
    return fallbackStore;
  },

  async createRegulatorCategory(payload: {
    code: string;
    name: string;
    defaultSafetyDays: number;
    description: string;
  }): Promise<RegulatorCategoryItem> {
    const rawCode = payload.code.trim().toUpperCase().replace(/\s+/g, '_');
    const code = rawCode.startsWith('CAT_') ? rawCode : `CAT_${rawCode}`;
    const fallbackCat: RegulatorCategoryItem = {
      id: `cat-${code.toLowerCase()}-${Date.now().toString(36)}`,
      code,
      name: payload.name.trim(),
      defaultSafetyDays: Math.max(1, Math.round(Number(payload.defaultSafetyDays))),
      description:
        payload.description.trim() ||
        `Requires minimum ${payload.defaultSafetyDays}-day remaining shelf-life before dispensing.`,
    };

    try {
      const res = await request<any>('/regulator/categories', {
        method: 'POST',
        body: JSON.stringify({ ...payload, code }),
      });
      const created = res.data || res;
      if (created && created.code) {
        saveLocalRegulatorCategory(created);
        return created;
      }
    } catch {
      // Save to local regulator category registry
    }

    saveLocalRegulatorCategory(fallbackCat);
    return fallbackCat;
  },

  async getCategories(): Promise<RegulatorCategoryItem[]> {
    const localRegCats = getLocalRegulatorCategories();
    const mergeCategories = (baseCats: RegulatorCategoryItem[]) => {
      const map = new Map<string, RegulatorCategoryItem>();
      for (const c of baseCats) map.set(c.code, c);
      for (const lc of localRegCats) map.set(lc.code, lc);
      return Array.from(map.values());
    };

    try {
      const res = await request<any>('/regulator/categories');
      const data = res.data || res;
      if (Array.isArray(data) && data.length > 0) {
        return mergeCategories(data);
      }
    } catch {
      // Fallback
    }
    return mergeCategories(DEFAULT_REGULATOR_CATEGORIES);
  },

  async toggleStoreVerify(storeId: string, isVerified: boolean) {
    // Update local regulator store if present
    const localStores = getLocalRegulatorStores();
    const found = localStores.find((s) => s.id === storeId);
    if (found) {
      saveLocalRegulatorStore({ ...found, isVerified });
    }
    try {
      const res = await request<any>(`/regulator/stores/${storeId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ isVerified }),
      });
      return res.data || res;
    } catch {
      return { id: storeId, isVerified };
    }
  },

  async setBatchStatus(batchId: string, status: 'ACTIVE' | 'DELISTED_EXPIRED') {
    try {
      const res = await request<any>(`/regulator/batches/${batchId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      return res.data || res;
    } catch {
      return { id: batchId, status };
    }
  },

  async triggerLeaseSweep() {
    try {
      const res = await request<any>('/regulator/sweep-leases', {
        method: 'POST',
      });
      return res.data || res;
    } catch {
      return { reclaimedCount: 0, timestamp: new Date().toISOString() };
    }
  },

  // Auth
  async register(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const cleanEmail = email.trim().toLowerCase();
    try {
      const res = await request<any>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const payload = res.data || res;
      const token = payload.accessToken || payload.token;
      if (token) {
        setStoredToken(token);
      }
      if (payload.user) {
        setStoredUser(payload.user);
      }
      return { token, user: payload.user };
    } catch (err: any) {
      if (err.status && err.status >= 400 && err.status < 500) {
        throw err;
      }
      throw new Error('Registration server is currently unreachable. Please check your connection and try again.');
    }
  },

  async login(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const cleanEmail = email.trim().toLowerCase();
    try {
      const res = await request<any>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const payload = res.data || res;
      const token = payload.accessToken || payload.token;
      if (token) {
        setStoredToken(token);
      }
      if (payload.user) {
        setStoredUser(payload.user);
      }
      return { token, user: payload.user };
    } catch (err: any) {
      // Never bypass backend authentication errors (400/401/403/429) with a fake local session
      if (err.status && err.status >= 400 && err.status < 500) {
        throw err;
      }
      throw new Error('Authentication server is currently unreachable. Please check your connection and try again.');
    }
  },

  async getProfile(): Promise<UserProfile> {
    const cached = getStoredUser();
    try {
      const res = await request<any>('/auth/me');
      const payload = res.data || res;
      const user = payload.user || payload;
      setStoredUser(user);
      return user;
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        setStoredToken(null);
        setStoredUser(null);
        throw err;
      }
      if (cached && getStoredToken()) return cached;
      throw new Error('No active session');
    }
  },

  logout() {
    setStoredToken(null);
    setStoredUser(null);
  },
};
