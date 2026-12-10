import { Router } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';
import { env, cloudinaryEnabled } from '../config/env.js';
import { Product } from '../models/Product.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { optionalAuth, requireAdmin } from '../middleware/auth.js';
import { emitAll } from '../lib/socket.js';

const router = Router();

if (cloudinaryEnabled) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true
  });
}

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => (ALLOWED.has(file.mimetype) ? cb(null, true) : cb(new AppError(400, 'Only JPG, PNG, WEBP or GIF images are allowed', 'BAD_FILE')))
});

export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

async function storeImage(file) {
  if (cloudinaryEnabled) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'college-store', resource_type: 'image', transformation: [{ width: 800, height: 600, crop: 'limit', quality: 'auto' }] },
        (err, result) => (err ? reject(err) : resolve(result.secure_url))
      );
      stream.end(file.buffer);
    });
  }
  // Dev fallback: local disk (ephemeral on Render free tier, so use Cloudinary in production).
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }[file.mimetype];
  const name = `${crypto.randomBytes(12).toString('hex')}${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), file.buffer);
  return `/uploads/${name}`;
}

const productBody = z.object({
  name: z.string().trim().min(1).max(80),
  price: z.coerce.number().min(0).max(100000),
  stock: z.coerce.number().int().min(0).max(1000000),
  isActive: z.preprocess((v) => (v === undefined ? undefined : v === true || v === 'true' || v === '1'), z.boolean().optional()),
  imageUrl: z.string().trim().max(2000).optional()
});

const safeImageUrl = (u) => {
  if (!u) return '';
  if (u.startsWith('data:image/') || u.startsWith('/uploads/')) return u;
  try {
    const p = new URL(u);
    return p.protocol === 'https:' || p.protocol === 'http:' ? p.href : '';
  } catch {
    return '';
  }
};

// Public list (guests see the live stock register). Admins can pass ?all=1 to include inactive items.
router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const filter = req.role === 'admin' && req.query.all === '1' ? {} : { isActive: true };
    const products = await Product.find(filter).sort({ name: 1 });
    res.json(products);
  })
);

router.post(
  '/',
  requireAdmin,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const body = productBody.parse(req.body);
    const image = req.file ? await storeImage(req.file) : safeImageUrl(body.imageUrl);
    const product = await Product.create({
      name: body.name,
      price: body.price,
      stock: body.stock,
      isActive: body.isActive ?? true,
      image
    });
    emitAll('products:changed', { id: product._id });
    res.status(201).json(product);
  })
);

router.put(
  '/:id',
  requireAdmin,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const body = productBody.parse(req.body);
    const update = { name: body.name, price: body.price, stock: body.stock };
    if (body.isActive !== undefined) update.isActive = body.isActive;
    if (req.file) update.image = await storeImage(req.file);
    else if (body.imageUrl !== undefined) update.image = safeImageUrl(body.imageUrl);
    const product = await Product.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    emitAll('products:changed', { id: product._id });
    res.json(product);
  })
);

router.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    emitAll('products:changed', { id: product._id });
    res.json({ ok: true });
  })
);

export default router;
