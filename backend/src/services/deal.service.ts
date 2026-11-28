import { prisma } from '../db/prisma.ts';
import { daysUntilExpiry } from '../domain/dates.ts';
import { evaluateTSSG } from '../domain/tssg.ts';
import { calculateClampedDecay, calculateListingPrice } from '../domain/pricing.ts';
import { calculateGeospatialScore } from '../domain/scoring.ts';
import { batchCustomMeta, resolveDefaultBrand } from './inventory.service.ts';
import type { SearchListingsQuery, ListingDealItem } from '../shared/contracts/listing.contract.ts';

interface RawDealRow {
  batchId: string;
  batchLot: string;
  expiryDate: Date;
  availableStock: number;
  unitCost: string;
  productName: string;
  activeIngredient: string;
  dosageForm: string;
  standardCourseDays: number;
  baseRetailPrice: string;
  categoryCode: 'CAT_A' | 'CAT_B' | 'CAT_C' | 'CAT_D';
  defaultSafetyDays: number;
  storeId: string;
  storeName: string;
  storeAddress: string;
  storeLatitude: number;
  storeLongitude: number;
  fulfillmentReliability: number;
  distanceMeters: number;
}

export class DealService {
  static async searchDeals(query: SearchListingsQuery): Promise<{
    deals: ListingDealItem[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    const { lat, lng, radius, category, minDiscount, page, limit } = query;

    let rawQuery = `
      WITH nearby_stores AS (
        SELECT
          s.id,
          s.name,
          s.address,
          s.latitude,
          s.longitude,
          s.fulfillment_reliability,
          ROUND(ST_Distance(s.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography)::numeric, 1)::float AS "distanceMeters"
        FROM stores s
        WHERE s.is_verified = TRUE
          AND ST_DWithin(s.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)
      )
      SELECT 
        ib.id AS "batchId",
        ib.batch_lot AS "batchLot",
        ib.expiry_date AS "expiryDate",
        ib.available_stock AS "availableStock",
        ib.unit_cost::text AS "unitCost",
        p.name AS "productName",
        p.active_ingredient AS "activeIngredient",
        p.dosage_form AS "dosageForm",
        p.standard_course_days AS "standardCourseDays",
        p.base_retail_price::text AS "baseRetailPrice",
        c.code AS "categoryCode",
        c.default_safety_days AS "defaultSafetyDays",
        s.id AS "storeId",
        s.name AS "storeName",
        s.address AS "storeAddress",
        s.latitude AS "storeLatitude",
        s.longitude AS "storeLongitude",
        s.fulfillment_reliability AS "fulfillmentReliability",
        s."distanceMeters"
      FROM inventory_batches ib
      JOIN nearby_stores s ON ib.store_id = s.id
      JOIN products p ON ib.product_id = p.id
      JOIN categories c ON p.category_id = c.id
      WHERE ib.status = 'ACTIVE'
        AND ib.available_stock > 0
        AND p.is_prohibited = FALSE
    `;

    const queryParams: (number | string)[] = [lng, lat, radius];

    if (category) {
      queryParams.push(category);
      rawQuery += ` AND c.code = $${queryParams.length}::"CategoryCode"`;
    }

    const rows = await prisma.$queryRawUnsafe<RawDealRow[]>(rawQuery, ...queryParams);

    // Apply TSSG Gatekeeper, Dynamic Markdown & Geospatial Ranking in Domain Pipeline
    const evaluatedDeals: ListingDealItem[] = [];

    for (const row of rows) {
      const remainingDays = daysUntilExpiry(row.expiryDate);

      // 1. TSSG Gatekeeper Evaluation
      const tssg = evaluateTSSG({
        remainingDays,
        categorySafetyDays: row.defaultSafetyDays,
        courseDays: row.standardCourseDays,
        quantity: 1,
      });

      if (!tssg.eligible) {
        continue; // Delist unsafe near-expiry items
      }

      // 2. Dynamic Markdown Pricing Decay
      const discountRate = calculateClampedDecay(remainingDays, row.defaultSafetyDays);
      if (discountRate < minDiscount) {
        continue;
      }

      const baseRetail = parseFloat(row.baseRetailPrice);
      const discountPrice = calculateListingPrice(baseRetail, discountRate);

      // 3. Multi-Objective Geospatial Ranking Score
      const rankingScore = calculateGeospatialScore(
        row.distanceMeters,
        radius,
        discountRate,
        row.fulfillmentReliability
      );

      const custom = batchCustomMeta.get(row.batchId);
      const brandName = custom?.brandName || resolveDefaultBrand(row.productName);

      evaluatedDeals.push({
        batchId: row.batchId,
        batchLot: row.batchLot,
        productName: row.productName,
        brandName,
        imageUrl: custom?.imageUrl,
        activeIngredient: row.activeIngredient,
        categoryCode: row.categoryCode,
        dosageForm: row.dosageForm,
        store: {
          id: row.storeId,
          name: row.storeName,
          address: row.storeAddress,
          latitude: row.storeLatitude,
          longitude: row.storeLongitude,
          fulfillmentReliability: row.fulfillmentReliability,
        },
        baseRetailPrice: baseRetail,
        currentDiscountPrice: discountPrice,
        discountRate,
        expiryDate: row.expiryDate.toISOString().slice(0, 10),
        daysToExpiry: remainingDays,
        availableStock: row.availableStock,
        distanceMeters: row.distanceMeters,
        rankingScore,
      });
    }

    // Sort by rankingScore DESC
    evaluatedDeals.sort((a, b) => b.rankingScore - a.rankingScore);

    const total = evaluatedDeals.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const offset = (page - 1) * limit;
    const paginatedDeals = evaluatedDeals.slice(offset, offset + limit);

    return {
      deals: paginatedDeals,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }
}
