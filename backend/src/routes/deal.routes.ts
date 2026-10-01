import { Router } from 'express';
import { DealService } from '../services/deal.service.ts';
import { validateQuery } from '../middlewares/validate.middleware.ts';
import { SearchListingsQuerySchema } from '../shared/contracts/listing.contract.ts';

export const dealRouter = Router();

dealRouter.get('/', validateQuery(SearchListingsQuerySchema), async (req, res, next) => {
  try {
    const result = await DealService.searchDeals(req.query as any);
    res.status(200).json({
      success: true,
      data: result.deals,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
});
