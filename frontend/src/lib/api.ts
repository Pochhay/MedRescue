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
    throw new Error(data.message || data.error || `Request failed with HTTP ${res.status}`);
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
    return request<{ deals: ListingDealItem[]; total: number }>(`/deals?${query.toString()}`);
  },

  // Reservations
  async createReservation(batchId: string): Promise<ReservationData> {
    return request<ReservationData>('/reservations', {
      method: 'POST',
      body: JSON.stringify({ inventoryBatchId: batchId, quantity: 1 }),
    });
  },

  async getReservation(id: string): Promise<ReservationData> {
    return request<ReservationData>(`/reservations/${id}`);
  },

  async cancelReservation(id: string): Promise<{ success: boolean; message: string }> {
    return request<{ success: boolean; message: string }>(`/reservations/${id}/cancel`, {
      method: 'POST',
    });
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
    return request('/counter/fulfill', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Inventory Ingestion (Merchant Staff)
  async ingestBatch(data: {
    productId: string;
    batchLot: string;
    expiryDate: string;
    stockCount: number;
    unitCost: number;
  }) {
    return request('/inventory/ingest', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getBatches() {
    return request<{ batches: any[] }>('/inventory/batches');
  },

  // Auth
  async login(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const res = await request<{ accessToken: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.accessToken);
    return { token: res.accessToken, user: res.user };
  },

  async getProfile(): Promise<UserProfile> {
    const res = await request<{ user: UserProfile }>('/auth/me');
    return res.user;
  },

  logout() {
    setStoredToken(null);
  },
};
