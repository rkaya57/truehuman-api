import { Router } from 'express';
import { getAdminStats, getOrgStats } from '../db/database.js';

export const adminRouter = Router();

adminRouter.get('/stats', (_req, res) => {
  res.json(getAdminStats());
});

adminRouter.get('/org', (_req, res) => {
  res.json(getOrgStats());
});
