import { Request, Response, NextFunction } from 'express';
import mongoSanitizePkg from 'express-mongo-sanitize';

const opts = { replaceWith: '_' };

/**
 * express-mongo-sanitize assigns req.query / req.headers; in Express 5 `req.query` is read-only
 * and throws "Cannot set property query". Sanitize only writable parts used for MongoDB payloads.
 */
export function mongoSanitizeExpress5(req: Request, res: Response, next: NextFunction) {
  if (req.body != null && typeof req.body === 'object') {
    req.body = mongoSanitizePkg.sanitize(req.body, opts);
  }
  if (req.params != null && typeof req.params === 'object' && Object.keys(req.params).length > 0) {
    req.params = mongoSanitizePkg.sanitize(req.params, opts) as typeof req.params;
  }
  next();
}
