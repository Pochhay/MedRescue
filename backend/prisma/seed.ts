import 'dotenv/config';
import { PrismaClient, Role, CategoryCode, InventoryStatus } from '@prisma/client';
import argon2 from 'argon2';
import { calculateClampedDecay, calculateListingPrice } from '../src/domain/pricing.ts';

const prisma = new PrismaClient();

const PHNOM_PENH_STORES = [
  {
    name: 'Central Community Pharmacy',
    licenseNumber: 'LIC-KH-PP-001',
    address: '123 Monivong Blvd, Daun Penh, Phnom Penh',
    latitude: 11.5683,
    longitude: 104.9212,
    phone: '+855 23 880 001',
    fulfillmentReliability: 0.96,
  },
  {
    name: 'Preah Monivong Pharmacy',
    licenseNumber: 'LIC-KH-PP-002',
    address: '456 Preah Monivong Blvd, Boeng Keng Kang, Phnom Penh',
    latitude: 11.5504,
    longitude: 104.9255,
    phone: '+855 23 880 002',
    fulfillmentReliability: 0.94,
  },
  {
    name: 'Toul Kork Health Care Pharmacy',
    licenseNumber: 'LIC-KH-PP-003',
    address: '78 Street 289, Toul Kork, Phnom Penh',
    latitude: 11.5711,
    longitude: 104.8972,
    phone: '+855 23 880 003',
    fulfillmentReliability: 0.92,
  },
  {
    name: 'Sothearos Medical Supplies',
    licenseNumber: 'LIC-KH-PP-004',
    address: '12 Sothearos Blvd, Chamkar Mon, Phnom Penh',
    latitude: 11.5432,
    longitude: 104.9341,
    phone: '+855 23 880 004',
    fulfillmentReliability: 0.97,
  },
  {
    name: 'Russian Market Pharmacy',
    licenseNumber: 'LIC-KH-PP-005',
    address: '45 Street 432, Toul Tompoung, Phnom Penh',
    latitude: 11.5401,
    longitude: 104.9150,
    phone: '+855 23 880 005',
    fulfillmentReliability: 0.91,
  },
  {
    name: 'Sen Sok Community Pharmacy',
    licenseNumber: 'LIC-KH-PP-006',
    address: '89 Hanoi Road, Sen Sok, Phnom Penh',
    latitude: 11.5855,
    longitude: 104.8722,
    phone: '+855 23 880 006',
    fulfillmentReliability: 0.89,
  },
  {
    name: 'Chbar Ampov Rescue Pharmacy',
    licenseNumber: 'LIC-KH-PP-007',
    address: '34 National Road 1, Chbar Ampov, Phnom Penh',
    latitude: 11.5280,
    longitude: 104.9450,
    phone: '+855 23 880 007',
    fulfillmentReliability: 0.88,
  },
  {
    name: 'Riverside Emergency Meds',
    licenseNumber: 'LIC-KH-PP-008',
    address: '15 Sisowath Quay, Daun Penh, Phnom Penh',
    latitude: 11.5750,
    longitude: 104.9310,
    phone: '+855 23 880 008',
    fulfillmentReliability: 0.95,
  },
  {
    name: 'Olympic Stadium Pharmacy',
    licenseNumber: 'LIC-KH-PP-009',
    address: '22 Street 199, 7 Makara, Phnom Penh',
    latitude: 11.5580,
    longitude: 104.9120,
    phone: '+855 23 880 009',
    fulfillmentReliability: 0.93,
  },
  {
    name: 'Russey Keo Health Depot',
    licenseNumber: 'LIC-KH-PP-010',
    address: '56 National Road 5, Russey Keo, Phnom Penh',
    latitude: 11.6050,
    longitude: 104.9100,
    phone: '+855 23 880 010',
    fulfillmentReliability: 0.90,
  },
];

const INITIAL_PRODUCTS = [
  {
    categoryCode: CategoryCode.CAT_A,
    name: 'Paracetamol 500mg Tablets (Box of 100)',
    activeIngredient: 'Paracetamol',
    dosageForm: 'Oral Tablet',
    standardCourseDays: 5,
    baseRetailPrice: 3.50,
    barcode: '884123456701',
    registrationId: 'CAM-REG-2024-001',
  },
  {
    categoryCode: CategoryCode.CAT_A,
    name: 'Amoxicillin Trihydrate 500mg (Box of 20)',
    activeIngredient: 'Amoxicillin',
    dosageForm: 'Oral Capsule',
    standardCourseDays: 7,
    baseRetailPrice: 8.00,
    barcode: '884123456702',
    registrationId: 'CAM-REG-2024-002',
  },
  {
    categoryCode: CategoryCode.CAT_A,
    name: 'Omeprazole 20mg Delayed-Release (Box of 28)',
    activeIngredient: 'Omeprazole',
    dosageForm: 'Oral Capsule',
    standardCourseDays: 14,
    baseRetailPrice: 6.50,
    barcode: '884123456703',
    registrationId: 'CAM-REG-2024-003',
  },
  {
    categoryCode: CategoryCode.CAT_A,
    name: 'Cetirizine HCl 10mg (Box of 30)',
    activeIngredient: 'Cetirizine HCl',
    dosageForm: 'Oral Tablet',
    standardCourseDays: 10,
    baseRetailPrice: 4.20,
    barcode: '884123456704',
    registrationId: 'CAM-REG-2024-004',
  },
  {
    categoryCode: CategoryCode.CAT_B,
    name: 'Ciprofloxacin 0.3% Sterile Eye Drops (5ml)',
    activeIngredient: 'Ciprofloxacin',
    dosageForm: 'Ophthalmic Solution',
    standardCourseDays: 7,
    baseRetailPrice: 9.50,
    barcode: '884123456705',
    registrationId: 'CAM-REG-2024-005',
  },
  {
    categoryCode: CategoryCode.CAT_B,
    name: 'Artificial Tears Lubricant Eye Drops (10ml)',
    activeIngredient: 'Polyethylene Glycol',
    dosageForm: 'Ophthalmic Solution',
    standardCourseDays: 30,
    baseRetailPrice: 7.00,
    barcode: '884123456706',
    registrationId: 'CAM-REG-2024-006',
  },
  {
    categoryCode: CategoryCode.CAT_C,
    name: 'Hydrocortisone Cream 1% (15g Tube)',
    activeIngredient: 'Hydrocortisone',
    dosageForm: 'Topical Cream',
    standardCourseDays: 7,
    baseRetailPrice: 5.20,
    barcode: '884123456707',
    registrationId: 'CAM-REG-2024-007',
  },
  {
    categoryCode: CategoryCode.CAT_C,
    name: 'Clotrimazole 1% Antifungal Cream (20g)',
    activeIngredient: 'Clotrimazole',
    dosageForm: 'Topical Cream',
    standardCourseDays: 14,
    baseRetailPrice: 4.80,
    barcode: '884123456708',
    registrationId: 'CAM-REG-2024-008',
  },
  {
    categoryCode: CategoryCode.CAT_D,
    name: 'Sterile 0.9% Normal Saline Flush Ampoules (Box of 10x5ml)',
    activeIngredient: 'Sodium Chloride 0.9%',
    dosageForm: 'Single-Dose Ampoule',
    standardCourseDays: 1,
    baseRetailPrice: 2.50,
    barcode: '884123456709',
    registrationId: 'CAM-REG-2024-009',
  },
  {
    categoryCode: CategoryCode.CAT_D,
    name: 'Sterile Gauze Pads 10cm x 10cm (Box of 25)',
    activeIngredient: 'Sterile Woven Cotton',
    dosageForm: 'Sterile Dressing',
    standardCourseDays: 3,
    baseRetailPrice: 3.00,
    barcode: '884123456710',
    registrationId: 'CAM-REG-2024-010',
  },
];

async function main() {
  console.log('🌱 Starting MedRescue synthetic database seeder...');
  const isBenchmarkScale = process.argv.includes('--scale=50k');

  // 1. Seed Categories (ensure matching 0_init_postgis)
  const categoryMap = new Map<CategoryCode, string>();
  const categories = [
    { code: CategoryCode.CAT_A, name: 'Multi-Dose Oral OTC', defaultSafetyDays: 30, description: 'Analgesics, antihistamines, oral antacids. Minimum 30d safety window.' },
    { code: CategoryCode.CAT_B, name: 'Ophthalmic & Otic Drops', defaultSafetyDays: 60, description: 'Sterile eye and ear formulations. Rapid sterility loss 28d post-puncture.' },
    { code: CategoryCode.CAT_C, name: 'Topical & Cosmeceuticals', defaultSafetyDays: 14, description: 'Dermatological creams, hydrocortisone, sunscreens. 14d safety window.' },
    { code: CategoryCode.CAT_D, name: 'Single-Dose Packaged Supplies', defaultSafetyDays: 7, description: 'Sterile bandages, gauze, single-use saline ampoules. 7d safety window.' },
  ];

  for (const cat of categories) {
    const record = await prisma.category.upsert({
      where: { code: cat.code },
      update: { name: cat.name, defaultSafetyDays: cat.defaultSafetyDays, description: cat.description },
      create: cat,
    });
    categoryMap.set(cat.code, record.id);
  }
  console.log(`✅ Verified ${categoryMap.size} TSSG drug categories.`);

  // 2. Seed Users
  const defaultPassword = await argon2.hash('Password@123456');

  // Admin User
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@medrescue.app' },
    update: {},
    create: {
      email: 'admin@medrescue.app',
      passwordHash: defaultPassword,
      role: Role.ADMIN,
      reliabilityScore: 100,
    },
  });

  // Customer Users with varying reliability scores
  const customerConfigs = [
    { email: 'sopheap.customer@gmail.com', reliabilityScore: 100 },
    { email: 'dara.customer@gmail.com', reliabilityScore: 90 },
    { email: 'bopha.customer@gmail.com', reliabilityScore: 80 },
    { email: 'chann.customer@gmail.com', reliabilityScore: 70 },
    { email: 'vichea.customer@gmail.com', reliabilityScore: 50 },
  ];

  for (const c of customerConfigs) {
    await prisma.user.upsert({
      where: { email: c.email },
      update: { reliabilityScore: c.reliabilityScore },
      create: {
        email: c.email,
        passwordHash: defaultPassword,
        role: Role.CUSTOMER,
        reliabilityScore: c.reliabilityScore,
      },
    });
  }
  console.log(`✅ Seeded admin and ${customerConfigs.length} test customers.`);

  // 3. Seed Pharmacies & Staff
  const storeRecords = [];
  for (let i = 0; i < PHNOM_PENH_STORES.length; i++) {
    const storeData = PHNOM_PENH_STORES[i];
    const staffEmail = `staff.store${i + 1}@medrescue.app`;

    const staffUser = await prisma.user.upsert({
      where: { email: staffEmail },
      update: {},
      create: {
        email: staffEmail,
        passwordHash: defaultPassword,
        role: Role.STORE_STAFF,
        reliabilityScore: 100,
      },
    });

    const store = await prisma.store.upsert({
      where: { licenseNumber: storeData.licenseNumber },
      update: {
        name: storeData.name,
        address: storeData.address,
        latitude: storeData.latitude,
        longitude: storeData.longitude,
        phone: storeData.phone,
        fulfillmentReliability: storeData.fulfillmentReliability,
        isVerified: true,
      },
      create: {
        ownerId: staffUser.id,
        name: storeData.name,
        licenseNumber: storeData.licenseNumber,
        address: storeData.address,
        latitude: storeData.latitude,
        longitude: storeData.longitude,
        phone: storeData.phone,
        fulfillmentReliability: storeData.fulfillmentReliability,
        isVerified: true,
      },
    });
    storeRecords.push(store);
  }
  console.log(`✅ Seeded ${storeRecords.length} Phnom Penh pharmacies with coordinates & staff.`);

  // 4. Seed Products
  const productRecords = [];
  for (const p of INITIAL_PRODUCTS) {
    const categoryId = categoryMap.get(p.categoryCode)!;
    const product = await prisma.product.upsert({
      where: { barcode: p.barcode },
      update: {
        name: p.name,
        activeIngredient: p.activeIngredient,
        dosageForm: p.dosageForm,
        standardCourseDays: p.standardCourseDays,
        baseRetailPrice: p.baseRetailPrice,
        registrationId: p.registrationId,
      },
      create: {
        categoryId,
        name: p.name,
        activeIngredient: p.activeIngredient,
        dosageForm: p.dosageForm,
        standardCourseDays: p.standardCourseDays,
        baseRetailPrice: p.baseRetailPrice,
        barcode: p.barcode,
        registrationId: p.registrationId,
      },
    });
    productRecords.push({ ...product, categoryCode: p.categoryCode });
  }
  console.log(`✅ Seeded ${productRecords.length} regulated pharmaceutical products.`);

  // 5. Seed Inventory Batches
  const now = new Date();
  const baseBatches = [];

  for (const store of storeRecords) {
    for (const prod of productRecords) {
      // Create 2 near-expiry batches per product per store
      // Batch 1: Expiring in 45 days (Category A safe, B safe if Cat B cutoff is 60d? Cat B cutoff is 60, so 45d is delisted for B)
      const daysUntilExpiry1 = prod.categoryCode === CategoryCode.CAT_B ? 75 : 45;
      const expiry1 = new Date(now.getTime() + daysUntilExpiry1 * 24 * 60 * 60 * 1000);
      
      const safetyDays = prod.categoryCode === CategoryCode.CAT_A ? 30 :
                         prod.categoryCode === CategoryCode.CAT_B ? 60 :
                         prod.categoryCode === CategoryCode.CAT_C ? 14 : 7;
      
      const discountRate1 = calculateClampedDecay(daysUntilExpiry1, safetyDays);
      const retailPrice = Number(prod.baseRetailPrice);
      const discountPrice1 = calculateListingPrice(retailPrice, discountRate1);

      baseBatches.push({
        storeId: store.id,
        productId: prod.id,
        batchLot: `LOT-2026-${store.licenseNumber.slice(-3)}-${prod.barcode.slice(-3)}-A`,
        expiryDate: expiry1,
        totalStock: 15,
        availableStock: 15,
        heldStock: 0,
        unitCost: Math.round(retailPrice * 0.40 * 100) / 100,
        currentDiscountPrice: discountPrice1,
        status: InventoryStatus.ACTIVE,
      });

      // Batch 2: Expiring in 60-85 days
      const daysUntilExpiry2 = prod.categoryCode === CategoryCode.CAT_B ? 85 : 60;
      const expiry2 = new Date(now.getTime() + daysUntilExpiry2 * 24 * 60 * 60 * 1000);
      const discountRate2 = calculateClampedDecay(daysUntilExpiry2, safetyDays);
      const discountPrice2 = calculateListingPrice(retailPrice, discountRate2);

      baseBatches.push({
        storeId: store.id,
        productId: prod.id,
        batchLot: `LOT-2026-${store.licenseNumber.slice(-3)}-${prod.barcode.slice(-3)}-B`,
        expiryDate: expiry2,
        totalStock: 20,
        availableStock: 20,
        heldStock: 0,
        unitCost: Math.round(retailPrice * 0.40 * 100) / 100,
        currentDiscountPrice: discountPrice2,
        status: InventoryStatus.ACTIVE,
      });
    }
  }

  // Insert base batches in transaction chunks
  const chunkSize = 50;
  for (let i = 0; i < baseBatches.length; i += chunkSize) {
    const chunk = baseBatches.slice(i, i + chunkSize);
    await prisma.inventoryBatch.createMany({
      data: chunk,
      skipDuplicates: true,
    });
  }
  console.log(`✅ Seeded ${baseBatches.length} base inventory batches across all stores.`);

  // 6. Benchmark Scale Flag (--scale=50k)
  if (isBenchmarkScale) {
    console.log('⚡ Benchmark flag detected: Generating 50,000 synthetic batches for k6 load harness...');
    const bulkBatches = [];
    const targetCount = 50000;
    
    for (let i = 0; i < targetCount; i++) {
      const store = storeRecords[i % storeRecords.length];
      const prod = productRecords[i % productRecords.length];
      const daysOffset = 35 + (i % 55);
      const expiry = new Date(now.getTime() + daysOffset * 24 * 60 * 60 * 1000);
      const retailPrice = Number(prod.baseRetailPrice);
      const discountPrice = Math.round(retailPrice * 0.60 * 100) / 100;

      bulkBatches.push({
        storeId: store.id,
        productId: prod.id,
        batchLot: `BULK-${i.toString().padStart(6, '0')}`,
        expiryDate: expiry,
        totalStock: 50,
        availableStock: 50,
        heldStock: 0,
        unitCost: Math.round(retailPrice * 0.35 * 100) / 100,
        currentDiscountPrice: discountPrice,
        status: InventoryStatus.ACTIVE,
      });

      if (bulkBatches.length === 5000) {
        await prisma.inventoryBatch.createMany({
          data: bulkBatches,
        });
        console.log(`   ...inserted ${i + 1}/${targetCount} batches`);
        bulkBatches.length = 0;
      }
    }
    if (bulkBatches.length > 0) {
      await prisma.inventoryBatch.createMany({ data: bulkBatches });
    }
    console.log(`🏁 Successfully generated ${targetCount} stress-testing inventory batches!`);
  }

  console.log('🎉 MedRescue database seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
