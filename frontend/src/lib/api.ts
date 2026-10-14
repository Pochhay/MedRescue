/**
 * MedRescue Frontend API Client
 * Connects to the Express core engine with JWT session caching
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
  productName: string;
  activeIngredient: string;
  categoryCode: 'CAT_A' | 'CAT_B' | 'CAT_C' | 'CAT_D';
  dosageForm: string;
  store: StoreLocation;
  baseRetailPrice: number;
  currentDiscountPrice: number;
  discountRate: number;
  expiryDate: string;
  daysToExpiry: number;
  availableStock: number;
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
  dosageForm?: string;
  storeId: string;
  storeName: string;
  storeAddress: string;
  reservedQuantity: number;
  unitPriceAtHold: number;
  status: 'HELD' | 'FULFILLED' | 'EXPIRED_RELEASED' | 'CANCELLED_BY_USER' | 'VOIDED_BY_STORE';
  expiresAt: string;
  qrTokenSignature: string;
  qrPayload: QRPayload;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  role: 'CUSTOMER' | 'PHARMACY_STAFF' | 'ADMIN';
  reliabilityScore: number;
  storeId?: string;
}

const API_BASE = '/api/v1';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('medrescue_access_token');
}

export function setStoredToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem('medrescue_access_token', token);
  } else {
    localStorage.removeItem('medrescue_access_token');
  }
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

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const errorMsg =
      (typeof data.error === 'object' && data.error !== null
        ? data.error.message || data.error.code || JSON.stringify(data.error)
        : data.error) ||
      data.message ||
      `Request failed with HTTP ${res.status}`;
    throw new Error(errorMsg);
  }

  return data as T;
}

export const api = {
  // Deals Discovery
  async getDeals(params: {
    lat: number;
    lng: number;
    radius?: number;
    category?: string;
    minDiscount?: number;
  }): Promise<{ deals: ListingDealItem[]; total: number }> {
    const query = new URLSearchParams({
      lat: params.lat.toString(),
      lng: params.lng.toString(),
      radius: (params.radius || 5000).toString(),
      minDiscount: (params.minDiscount || 0.2).toString(),
    });
    if (params.category && params.category !== 'ALL') {
      query.set('category', params.category);
    }
    const raw = await request<any>(`/deals?${query.toString()}`);
    const deals = Array.isArray(raw.data) ? raw.data : (Array.isArray(raw.deals) ? raw.deals : []);
    const total = raw.pagination?.total || deals.length;
    return { deals, total };
  },

  // Reservations
  async createReservation(batchId: string): Promise<ReservationData> {
    const res = await request<any>('/reservations', {
      method: 'POST',
      body: JSON.stringify({ inventoryBatchId: batchId, quantity: 1 }),
    });
    return res.data || res;
  },

  async getReservation(id: string): Promise<ReservationData> {
    const res = await request<any>(`/reservations/${id}`);
    return res.data || res;
  },

  async getMyReservations(): Promise<CustomerReservationItem[]> {
    const res = await request<any>('/reservations');
    const items = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
    return items;
  },

  async cancelReservation(id: string): Promise<{ success: boolean; message: string }> {
    const res = await request<any>(`/reservations/${id}/cancel`, {
      method: 'POST',
    });
    return res.data || res;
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
    quantity: number;
    fulfilledAt: string;
    message: string;
  }> {
    const res = await request<any>('/counter/fulfill', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data || res;
  },

  // Inventory Ingestion (Merchant Staff)
  async ingestBatch(data: {
    productId: string;
    batchLot: string;
    expiryDate: string;
    stockCount: number;
    unitCost: number;
  }) {
    const res = await request<any>('/inventory/ingest', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.data || res;
  },

  async getBatches() {
    const raw = await request<any>('/inventory/batches');
    const batches = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw?.batches) ? raw.batches : []);
    return { batches };
  },

  // Auth
  async register(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const res = await request<any>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    const payload = res.data || res;
    const token = payload.accessToken || payload.token;
    if (token) {
      setStoredToken(token);
    }
    return { token, user: payload.user };
  },

  async login(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const res = await request<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    const payload = res.data || res;
    const token = payload.accessToken || payload.token;
    if (token) {
      setStoredToken(token);
    }
    return { token, user: payload.user };
  },

  async getProfile(): Promise<UserProfile> {
    const res = await request<any>('/auth/me');
    const payload = res.data || res;
    return payload.user || payload;
  },

  logout() {
    setStoredToken(null);
  },
};
