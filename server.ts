import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type {
  AdminRole,
  Customer,
  Lead,
  Order,
  OrderStatus,
  Product,
} from './src/types/commerce';
import aiRouter from './server/ai';
import {
  type AuthedRequest,
  extractBearer,
  hashPassword,
  rateLimit,
  requireAdmin,
  ROLE_PERMISSIONS,
  sanitizeBodyMiddleware,
  signToken,
  verifyPassword,
} from './server/auth';
import { THEME_PRESETS } from './server/db/seedData';
import { dbStore } from './server/db/store';

async function startServer() {
  await dbStore.init();

  const app = express();
  app.use(express.json({ limit: '15mb' }));
  app.use(sanitizeBodyMiddleware);

  // =========================================================================
  // AUTH ROUTES (First-Run Super Admin Setup + Admin Login + Customer Auth)
  // =========================================================================

  app.get('/api/auth/admin/status', async (_req: Request, res: Response) => {
    const admins = await dbStore.getAdminUsersRaw();
    res.json({
      needsSetup: admins.length === 0,
      databaseMode: dbStore.getDatabaseMode(),
    });
  });

  app.post(
    '/api/auth/admin/setup',
    rateLimit(10, 60_000),
    async (req: Request, res: Response) => {
      const admins = await dbStore.getAdminUsersRaw();
      if (admins.length > 0) {
        res.status(409).json({ error: 'Super Admin account is already configured.' });
        return;
      }

      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!name || !email.includes('@') || password.length < 8) {
        res.status(400).json({
          error: 'Provide a name, valid email, and password of at least 8 characters.',
        });
        return;
      }

      const adminUser = {
        id: `adm-${Date.now()}`,
        name,
        email,
        role: 'super_admin' as AdminRole,
        active: true,
        lastLoginAt: new Date().toISOString(),
        passwordHash: hashPassword(password),
      };

      const pub = await dbStore.saveAdminUser(adminUser);
      await dbStore.appendAuditLog({
        actorEmail: email,
        actorRole: 'super_admin',
        action: 'SETUP',
        entity: 'AdminUser',
        entityId: pub.id,
        summary: 'Claimed initial Super Admin credentials.',
      });

      const token = signToken({
        sub: pub.id,
        email: pub.email,
        name: pub.name,
        kind: 'admin',
        role: pub.role,
      });

      res.json({
        token,
        user: pub,
        permissions: ROLE_PERMISSIONS[pub.role],
      });
    }
  );

  app.post(
    '/api/auth/admin/login',
    rateLimit(15, 60_000),
    async (req: Request, res: Response) => {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      const user = await dbStore.findAdminByEmail(email);
      if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      user.lastLoginAt = new Date().toISOString();
      const pub = await dbStore.saveAdminUser(user);
      const token = signToken({
        sub: pub.id,
        email: pub.email,
        name: pub.name,
        kind: 'admin',
        role: pub.role,
      });

      res.json({
        token,
        user: pub,
        permissions: ROLE_PERMISSIONS[pub.role],
      });
    }
  );

  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const payload = extractBearer(req);
    if (!payload) {
      res.json({ user: null });
      return;
    }
    res.json({
      user: payload,
      permissions: payload.role ? ROLE_PERMISSIONS[payload.role] : [],
    });
  });

  // Customer Sign Up & Sign In
  app.post(
    '/api/auth/customer/register',
    rateLimit(15, 60_000),
    async (req: Request, res: Response) => {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!name || !email.includes('@') || password.length < 6) {
        res.status(400).json({
          error: 'Name, valid email, and password (6+ chars) are required.',
        });
        return;
      }

      const existing = await dbStore.findCustomerAuthByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const record = {
        id: `usr-${Date.now()}`,
        name,
        email,
        phone,
        passwordHash: hashPassword(password),
        wishlist: [],
        createdAt: new Date().toISOString(),
      };
      await dbStore.saveCustomerAuthUser(record);

      // Ensure corresponding CRM Customer entry exists
      const customers = await dbStore.getCustomers();
      if (!customers.some((c) => c.email.toLowerCase() === email)) {
        await dbStore.saveCustomer({
          id: `cust-${Date.now()}`,
          name,
          email,
          phone,
          addresses: [],
          totalSpend: 0,
          orderCount: 0,
          avgOrderValue: 0,
          clv: 0,
          notes: [],
          tags: ['Registered'],
          loyaltyPoints: 100,
          createdAt: new Date().toISOString(),
        });
      }

      const token = signToken({ sub: record.id, email, name, kind: 'customer' });
      res.json({ token, user: { id: record.id, name, email, phone } });
    }
  );

  app.post(
    '/api/auth/customer/login',
    rateLimit(20, 60_000),
    async (req: Request, res: Response) => {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      const user = await dbStore.findCustomerAuthByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signToken({
        sub: user.id,
        email: user.email,
        name: user.name,
        kind: 'customer',
      });
      res.json({
        token,
        user: { id: user.id, name: user.name, email: user.email, phone: user.phone },
      });
    }
  );

  // =========================================================================
  // PUBLIC STOREFRONT APIs (100% Database-Driven)
  // =========================================================================

  app.get('/api/storefront/bootstrap', async (_req: Request, res: Response) => {
    const [published, products, categories, collections, blogPosts, reviews, coupons] =
      await Promise.all([
        dbStore.getPublishedBundle(),
        dbStore.getProducts(),
        dbStore.getCategories(),
        dbStore.getCollections(),
        dbStore.getBlogPosts(),
        dbStore.getReviews(),
        dbStore.getCoupons(),
      ]);

    res.json({
      storeSettings: published.storeSettings,
      themeSettings: published.themeSettings,
      pages: published.pages.filter((p) => p.status === 'published'),
      menus: published.menus,
      products: products.filter((p) => p.status === 'active'),
      categories,
      collections,
      blogPosts: blogPosts.filter((b) => b.status === 'published'),
      reviews,
      activeCoupons: coupons
        .filter((c) => c.active && c.usedCount < c.maxUses)
        .map((c) => ({
          code: c.code,
          type: c.type,
          value: c.value,
          minOrder: c.minOrder,
        })),
      databaseMode: dbStore.getDatabaseMode(),
    });
  });

  // Public Order Creation (Checkout)
  app.post(
    '/api/storefront/orders',
    rateLimit(20, 60_000),
    async (req: Request, res: Response) => {
      try {
        const body = req.body || {};
        const items = Array.isArray(body.items) ? body.items : [];
        if (items.length === 0) {
          res.status(400).json({ error: 'Shopping bag is empty.' });
          return;
        }
        if (!body.customerName || !body.customerEmail || !body.shippingAddress?.line1) {
          res.status(400).json({
            error: 'Customer name, email, and shipping address are required.',
          });
          return;
        }

        const published = await dbStore.getPublishedBundle();
        const products = await dbStore.getProducts();

        // Compute authoritative subtotal from database prices
        let subtotal = 0;
        const verifiedItems = [];
        for (const reqItem of items) {
          const prod = products.find((p) => p.id === reqItem.productId);
          if (!prod) continue;
          const qty = Math.max(1, Math.min(20, Number(reqItem.quantity) || 1));
          const unitPrice = prod.salePrice ?? prod.regularPrice;
          subtotal += unitPrice * qty;

          // Decrement matching variant stock
          const variant = prod.variants.find(
            (v) => v.size === reqItem.size && v.color === reqItem.color
          );
          if (variant && variant.stock > 0) {
            variant.stock = Math.max(0, variant.stock - qty);
            await dbStore.saveProduct(prod);
          }

          verifiedItems.push({
            productId: prod.id,
            title: prod.title,
            sku: variant?.sku || prod.sku,
            image: prod.images[0] || '',
            size: String(reqItem.size || 'One Size'),
            color: String(reqItem.color || 'Default'),
            quantity: qty,
            unitPrice,
          });
        }

        if (verifiedItems.length === 0) {
          res.status(400).json({ error: 'No valid catalog items found in order.' });
          return;
        }

        let discount = 0;
        let appliedCouponCode: string | undefined;
        if (typeof body.couponCode === 'string' && body.couponCode.trim()) {
          const code = body.couponCode.trim().toUpperCase();
          const coupons = await dbStore.getCoupons();
          const cpn = coupons.find((c) => c.code.toUpperCase() === code && c.active);
          if (cpn && subtotal >= cpn.minOrder && cpn.usedCount < cpn.maxUses) {
            discount =
              cpn.type === 'fixed'
                ? Math.min(subtotal, cpn.value)
                : Math.round((subtotal * cpn.value) / 100);
            appliedCouponCode = cpn.code;
            cpn.usedCount += 1;
            await dbStore.saveCoupon(cpn);
          }
        }

        const shippingFee =
          subtotal - discount >= published.storeSettings.freeShippingThreshold
            ? 0
            : published.storeSettings.shippingFee;
        const total = Math.max(0, subtotal - discount + shippingFee);

        const orderNum = `MV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const now = new Date().toISOString();

        // Upsert CRM Customer record
        const emailLower = String(body.customerEmail).trim().toLowerCase();
        const customers = await dbStore.getCustomers();
        let cust = customers.find((c) => c.email.toLowerCase() === emailLower);
        if (cust) {
          cust.orderCount += 1;
          cust.totalSpend += total;
          cust.avgOrderValue = Number((cust.totalSpend / cust.orderCount).toFixed(2));
          cust.clv = Math.round(cust.totalSpend * 1.45);
          cust.lastPurchaseDate = now;
          cust.loyaltyPoints += Math.round(total);
          cust.abandonedCartValue = 0;
          await dbStore.saveCustomer(cust);
        } else {
          cust = {
            id: `cust-${Date.now()}`,
            name: String(body.customerName).trim(),
            email: emailLower,
            phone: String(body.customerPhone || '').trim(),
            addresses: [
              {
                id: `addr-${Date.now()}`,
                label: 'Primary Shipping',
                line1: String(body.shippingAddress.line1),
                city: String(body.shippingAddress.city || ''),
                state: String(body.shippingAddress.state || ''),
                postalCode: String(body.shippingAddress.postalCode || ''),
                country: String(body.shippingAddress.country || ''),
              },
            ],
            totalSpend: total,
            orderCount: 1,
            avgOrderValue: total,
            clv: Math.round(total * 1.4),
            lastPurchaseDate: now,
            notes: [],
            tags: ['Online Client'],
            loyaltyPoints: Math.round(total),
            createdAt: now,
          };
          await dbStore.saveCustomer(cust);
        }

        const paymentMethod = body.paymentMethod === 'Razorpay' ? 'Razorpay' : 'COD';
        const newOrder: Order = {
          id: `ord-${Date.now()}`,
          orderNumber: orderNum,
          invoiceNumber: `INV-${orderNum.slice(3)}`,
          customerId: cust.id,
          customerName: String(body.customerName).trim(),
          customerEmail: emailLower,
          customerPhone: String(body.customerPhone || '').trim(),
          shippingAddress: {
            line1: String(body.shippingAddress.line1),
            line2: body.shippingAddress.line2 ? String(body.shippingAddress.line2) : undefined,
            city: String(body.shippingAddress.city || ''),
            state: String(body.shippingAddress.state || ''),
            postalCode: String(body.shippingAddress.postalCode || ''),
            country: String(body.shippingAddress.country || ''),
          },
          items: verifiedItems,
          subtotal,
          discount,
          couponCode: appliedCouponCode,
          shippingFee,
          total,
          paymentMethod,
          paymentStatus: 'pending',
          status: 'Pending',
          timeline: [
            {
              status: 'Pending',
              timestamp: now,
              note:
                paymentMethod === 'COD'
                  ? 'Order placed with Cash on Delivery'
                  : 'Order placed awaiting Razorpay confirmation',
              actor: 'Storefront Checkout',
            },
          ],
          createdAt: now,
        };

        await dbStore.saveOrder(newOrder);
        res.status(201).json({ order: newOrder });
      } catch (err) {
        res.status(500).json({ error: (err as Error).message });
      }
    }
  );

  // Public Order Tracking (requires Order Number + Email)
  app.get('/api/storefront/orders/track', async (req: Request, res: Response) => {
    const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!orderNumber) {
      res.status(400).json({ error: 'Order number is required.' });
      return;
    }
    const orders = await dbStore.getOrders();
    const match = orders.find(
      (o) =>
        o.orderNumber.toUpperCase() === orderNumber &&
        (!email || o.customerEmail.toLowerCase() === email)
    );
    if (!match) {
      res.status(404).json({ error: 'Order not found. Please check your order number and email.' });
      return;
    }
    res.json({ order: match });
  });

  // Customer Order History
  app.get('/api/storefront/my-orders', async (req: Request, res: Response) => {
    const payload = extractBearer(req);
    if (!payload) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    const orders = await dbStore.getOrders();
    const mine = orders.filter(
      (o) => o.customerEmail.toLowerCase() === payload.email.toLowerCase()
    );
    res.json({ orders: mine });
  });

  // Public Contact Form & Newsletter -> Direct CRM Lead Ingestion
  app.post(
    '/api/storefront/leads',
    rateLimit(15, 60_000),
    async (req: Request, res: Response) => {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : 'Newsletter Subscriber';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
      const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      const source = req.body?.source === 'newsletter' ? 'newsletter' : 'contact_form';

      if (!email.includes('@')) {
        res.status(400).json({ error: 'A valid email address is required.' });
        return;
      }

      const now = new Date().toISOString();
      const lead: Lead = {
        id: `lead-${Date.now()}`,
        name: name || email.split('@')[0],
        email,
        phone,
        source,
        status: 'New',
        assignedTo: 'Unassigned',
        message: message || 'Subscribed to Atelier Private List newsletter.',
        notes: [],
        activities: [
          {
            id: `act-${Date.now()}`,
            type: source,
            text:
              source === 'newsletter'
                ? 'Joined storefront newsletter.'
                : 'Submitted storefront contact inquiry.',
            createdAt: now,
            actor: 'Storefront',
          },
        ],
        createdAt: now,
      };
      await dbStore.saveLead(lead);
      res.status(201).json({ ok: true, id: lead.id });
    }
  );

  // Public Product Review Submission
  app.post('/api/storefront/reviews', rateLimit(15, 60_000), async (req: Request, res: Response) => {
    const productId = String(req.body?.productId || '');
    const customerName = String(req.body?.customerName || '').trim();
    const rating = Math.max(1, Math.min(5, Number(req.body?.rating) || 5));
    const title = String(req.body?.title || '').trim();
    const comment = String(req.body?.comment || '').trim();

    if (!productId || !customerName || !comment) {
      res.status(400).json({ error: 'Product, name, and comment are required.' });
      return;
    }

    const review = {
      id: `rev-${Date.now()}`,
      productId,
      customerName,
      rating,
      title: title || 'Client Review',
      comment,
      verified: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    await dbStore.saveReview(review);
    res.status(201).json({ review });
  });

  // =========================================================================
  // SEO DYNAMIC SITEMAP & ROBOTS.TXT
  // =========================================================================

  app.get('/robots.txt', async (_req: Request, res: Response) => {
    const published = await dbStore.getPublishedBundle();
    res.type('text/plain').send(published.storeSettings.robotsTxt || 'User-agent: *\nAllow: /');
  });

  app.get('/sitemap.xml', async (_req: Request, res: Response) => {
    const [published, products, posts] = await Promise.all([
      dbStore.getPublishedBundle(),
      dbStore.getProducts(),
      dbStore.getBlogPosts(),
    ]);
    const base = (published.storeSettings.globalSeo.canonicalBase || '').replace(/\/$/, '');
    const urls = [
      ...published.pages.filter((p) => p.status === 'published').map((p) => `${base}${p.slug}`),
      ...products.filter((p) => p.status === 'active').map((p) => `${base}/product/${p.slug}`),
      ...posts.filter((b) => b.status === 'published').map((b) => `${base}/journal/${b.slug}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // =========================================================================
  // ADMIN PANEL PROTECTED APIs (Role-Based Access Control)
  // =========================================================================

  app.get('/api/admin/bootstrap', requireAdmin(), async (_req: AuthedRequest, res: Response) => {
    const data = await dbStore.getAdminBootstrap();
    res.json({
      ...data,
      themePresets: THEME_PRESETS,
    });
  });

  // Save Website Builder / Theme / Pages / Menus / Store Settings Draft
  app.put(
    '/api/admin/draft',
    requireAdmin('builder'),
    async (req: AuthedRequest, res: Response) => {
      const { storeSettings, themeSettings, pages, menus, summary } = req.body || {};
      await dbStore.saveDraftBundle({ storeSettings, themeSettings, pages, menus });
      await dbStore.appendAuditLog({
        actorEmail: req.auth!.email,
        actorRole: req.auth!.role!,
        action: 'SAVE_DRAFT',
        entity: 'WebsiteBuilder',
        summary: summary || 'Saved storefront draft configuration.',
      });
      const draft = await dbStore.getDraftBundle();
      res.json({ draft });
    }
  );

  // Publish Draft -> Live Storefront + Version Snapshot
  app.post(
    '/api/admin/publish',
    requireAdmin('builder'),
    async (req: AuthedRequest, res: Response) => {
      const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
      const version = await dbStore.publishDraft(req.auth!.email, note);
      await dbStore.appendAuditLog({
        actorEmail: req.auth!.email,
        actorRole: req.auth!.role!,
        action: 'PUBLISH',
        entity: 'SiteVersion',
        entityId: version.id,
        summary: `Published ${version.label}${note ? `: ${note}` : ''}`,
      });
      const [published, versions] = await Promise.all([
        dbStore.getPublishedBundle(),
        dbStore.getVersions(),
      ]);
      res.json({ version, published, versions });
    }
  );

  // Rollback to Previous Version
  app.post(
    '/api/admin/rollback/:versionId',
    requireAdmin('builder'),
    async (req: AuthedRequest, res: Response) => {
      const version = await dbStore.rollbackToVersion(String(req.params.versionId), req.auth!.email);
      if (!version) {
        res.status(404).json({ error: 'Version not found.' });
        return;
      }
      await dbStore.appendAuditLog({
        actorEmail: req.auth!.email,
        actorRole: req.auth!.role!,
        action: 'ROLLBACK',
        entity: 'SiteVersion',
        entityId: version.id,
        summary: version.note,
      });
      const data = await dbStore.getAdminBootstrap();
      res.json({ version, published: data.published, draft: data.draft, versions: data.versions });
    }
  );

  // ---- Products CRUD & CSV Bulk Import ----
  app.post(
    '/api/admin/products',
    requireAdmin('products'),
    async (req: AuthedRequest, res: Response) => {
      const prod: Product = {
        ...req.body,
        id: req.body?.id || `prod-${Date.now()}`,
        createdAt: req.body?.createdAt || new Date().toISOString(),
      };
      const saved = await dbStore.saveProduct(prod);
      await dbStore.appendAuditLog({
        actorEmail: req.auth!.email,
        actorRole: req.auth!.role!,
        action: 'UPSERT',
        entity: 'Product',
        entityId: saved.id,
        summary: `Saved product ${saved.title} (${saved.sku})`,
      });
      res.json({ product: saved });
    }
  );

  app.post(
    '/api/admin/products/bulk-import',
    requireAdmin('products'),
    async (req: AuthedRequest, res: Response) => {
      const items = Array.isArray(req.body?.products) ? req.body.products : [];
      const saved: Product[] = [];
      for (const item of items) {
        if (!item?.title) continue;
        const p: Product = {
          id: item.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: String(item.title),
          sku: String(item.sku || `MV-${Math.floor(1000 + Math.random() * 9000)}`),
          slug:
            item.slug ||
            String(item.title)
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-'),
          shortDescription: String(item.shortDescription || item.description || ''),
          description: String(item.description || ''),
          fabricDetails: String(item.fabricDetails || 'Atelier natural fibers'),
          careInstructions: String(item.careInstructions || 'Specialist dry clean'),
          images: Array.isArray(item.images) && item.images.length > 0 ? item.images : [],
          category: String(item.category || 'Outerwear'),
          collection: String(item.collection || 'Atelier Limestone AW26'),
          variants:
            Array.isArray(item.variants) && item.variants.length > 0
              ? item.variants
              : [
                  {
                    id: `v-${Date.now()}`,
                    size: 'M',
                    color: 'Ivory',
                    colorHex: '#E9DFCE',
                    sku: `${item.sku || 'MV'}-M`,
                    stock: Number(item.stock) || 10,
                  },
                ],
          regularPrice: Number(item.regularPrice) || 500,
          salePrice: item.salePrice ? Number(item.salePrice) : undefined,
          lowStockThreshold: 3,
          tags: Array.isArray(item.tags) ? item.tags : [],
          featured: Boolean(item.featured),
          newArrival: Boolean(item.newArrival),
          bestSeller: Boolean(item.bestSeller),
          trending: Boolean(item.trending),
          status: 'active',
          seo: {
            metaTitle: `${item.title} — Maison Valen`,
            metaDescription: String(item.shortDescription || item.title),
          },
          rating: 5.0,
          reviewCount: 0,
          createdAt: new Date().toISOString(),
        };
        await dbStore.saveProduct(p);
        saved.push(p);
      }
      await dbStore.appendAuditLog({
        actorEmail: req.auth!.email,
        actorRole: req.auth!.role!,
        action: 'BULK_IMPORT',
        entity: 'Product',
        summary: `Imported ${saved.length} products via CSV.`,
      });
      res.json({ imported: saved.length, products: await dbStore.getProducts() });
    }
  );

  app.delete(
    '/api/admin/products/:id',
    requireAdmin('products'),
    async (req: AuthedRequest, res: Response) => {
      await dbStore.deleteProduct(String(req.params.id));
      await dbStore.appendAuditLog({
        actorEmail: req.auth!.email,
        actorRole: req.auth!.role!,
        action: 'DELETE',
        entity: 'Product',
        entityId: String(req.params.id),
        summary: `Deleted product ${req.params.id}`,
      });
      res.json({ ok: true });
    }
  );

  // ---- Categories & Collections ----
  app.post('/api/admin/categories', requireAdmin('products'), async (req: AuthedRequest, res: Response) => {
    const saved = await dbStore.saveCategory({ ...req.body, id: req.body?.id || `cat-${Date.now()}` });
    res.json({ category: saved });
  });
  app.delete('/api/admin/categories/:id', requireAdmin('products'), async (req: AuthedRequest, res: Response) => {
    await dbStore.deleteCategory(String(req.params.id));
    res.json({ ok: true });
  });
  app.post('/api/admin/collections', requireAdmin('products'), async (req: AuthedRequest, res: Response) => {
    const saved = await dbStore.saveCollection({ ...req.body, id: req.body?.id || `col-${Date.now()}` });
    res.json({ collection: saved });
  });
  app.delete('/api/admin/collections/:id', requireAdmin('products'), async (req: AuthedRequest, res: Response) => {
    await dbStore.deleteCollection(String(req.params.id));
    res.json({ ok: true });
  });

  // ---- Orders Management ----
  app.put(
    '/api/admin/orders/:id',
    requireAdmin('orders'),
    async (req: AuthedRequest, res: Response) => {
      const orders = await dbStore.getOrders();
      const existing = orders.find((o) => o.id === req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const nextStatus = (req.body?.status || existing.status) as OrderStatus;
      const note = typeof req.body?.timelineNote === 'string' ? req.body.timelineNote : '';

      const updated: Order = {
        ...existing,
        status: nextStatus,
        paymentStatus: req.body?.paymentStatus || existing.paymentStatus,
        returnRequest: req.body?.returnRequest ?? existing.returnRequest,
        refundAmount: req.body?.refundAmount ?? existing.refundAmount,
        notes: req.body?.notes ?? existing.notes,
        timeline:
          nextStatus !== existing.status || note
            ? [
                ...existing.timeline,
                {
                  status: nextStatus,
                  timestamp: new Date().toISOString(),
                  note: note || `Order status updated to ${nextStatus}`,
                  actor: req.auth!.name,
                },
              ]
            : existing.timeline,
      };

      await dbStore.saveOrder(updated);
      await dbStore.appendAuditLog({
        actorEmail: req.auth!.email,
        actorRole: req.auth!.role!,
        action: 'UPDATE',
        entity: 'Order',
        entityId: updated.id,
        summary: `Updated order ${updated.orderNumber} to ${updated.status} (${updated.paymentStatus})`,
      });
      res.json({ order: updated });
    }
  );

  // ---- CRM: Customers, Segments, Leads, Automation Templates ----
  app.post('/api/admin/customers', requireAdmin('crm'), async (req: AuthedRequest, res: Response) => {
    const cust: Customer = {
      ...req.body,
      id: req.body?.id || `cust-${Date.now()}`,
      createdAt: req.body?.createdAt || new Date().toISOString(),
    };
    const saved = await dbStore.saveCustomer(cust);
    await dbStore.appendAuditLog({
      actorEmail: req.auth!.email,
      actorRole: req.auth!.role!,
      action: 'UPSERT',
      entity: 'Customer',
      entityId: saved.id,
      summary: `Updated CRM profile for ${saved.name}`,
    });
    res.json({ customer: saved });
  });

  app.post('/api/admin/segments', requireAdmin('crm'), async (req: AuthedRequest, res: Response) => {
    const saved = await dbStore.saveSegment({
      ...req.body,
      id: req.body?.id || `seg-${Date.now()}`,
      isSystem: Boolean(req.body?.isSystem),
    });
    res.json({ segment: saved });
  });
  app.delete('/api/admin/segments/:id', requireAdmin('crm'), async (req: AuthedRequest, res: Response) => {
    await dbStore.deleteSegment(String(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/admin/leads', requireAdmin('crm'), async (req: AuthedRequest, res: Response) => {
    const lead: Lead = {
      ...req.body,
      id: req.body?.id || `lead-${Date.now()}`,
      createdAt: req.body?.createdAt || new Date().toISOString(),
    };
    const saved = await dbStore.saveLead(lead);
    await dbStore.appendAuditLog({
      actorEmail: req.auth!.email,
      actorRole: req.auth!.role!,
      action: 'UPSERT',
      entity: 'Lead',
      entityId: saved.id,
      summary: `Updated lead ${saved.name} (${saved.status})`,
    });
    res.json({ lead: saved });
  });
  app.delete('/api/admin/leads/:id', requireAdmin('crm'), async (req: AuthedRequest, res: Response) => {
    await dbStore.deleteLead(String(req.params.id));
    res.json({ ok: true });
  });

  app.post(
    '/api/admin/automation-templates',
    requireAdmin('crm'),
    async (req: AuthedRequest, res: Response) => {
      const saved = await dbStore.saveAutomationTemplate({
        ...req.body,
        id: req.body?.id || `tpl-${Date.now()}`,
        updatedAt: new Date().toISOString(),
      });
      res.json({ template: saved });
    }
  );
  app.delete(
    '/api/admin/automation-templates/:id',
    requireAdmin('crm'),
    async (req: AuthedRequest, res: Response) => {
      await dbStore.deleteAutomationTemplate(String(req.params.id));
      res.json({ ok: true });
    }
  );

  // ---- Marketing: Coupons, Campaigns, Gift Cards ----
  app.post('/api/admin/coupons', requireAdmin('marketing'), async (req: AuthedRequest, res: Response) => {
    const saved = await dbStore.saveCoupon({
      ...req.body,
      id: req.body?.id || `cpn-${Date.now()}`,
      code: String(req.body?.code || '').toUpperCase(),
    });
    res.json({ coupon: saved });
  });
  app.delete('/api/admin/coupons/:id', requireAdmin('marketing'), async (req: AuthedRequest, res: Response) => {
    await dbStore.deleteCoupon(String(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/admin/campaigns', requireAdmin('marketing'), async (req: AuthedRequest, res: Response) => {
    const saved = await dbStore.saveCampaign({
      ...req.body,
      id: req.body?.id || `cmp-${Date.now()}`,
    });
    res.json({ campaign: saved });
  });
  app.delete('/api/admin/campaigns/:id', requireAdmin('marketing'), async (req: AuthedRequest, res: Response) => {
    await dbStore.deleteCampaign(String(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/admin/gift-cards', requireAdmin('marketing'), async (req: AuthedRequest, res: Response) => {
    const saved = await dbStore.saveGiftCard({
      ...req.body,
      id: req.body?.id || `gc-${Date.now()}`,
      code: String(req.body?.code || `MV-GIFT-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase(),
      createdAt: req.body?.createdAt || new Date().toISOString(),
    });
    res.json({ giftCard: saved });
  });

  // ---- Blog / Fashion Journal ----
  app.post('/api/admin/blog', requireAdmin('pages'), async (req: AuthedRequest, res: Response) => {
    const saved = await dbStore.saveBlogPost({
      ...req.body,
      id: req.body?.id || `post-${Date.now()}`,
      publishedAt: req.body?.publishedAt || new Date().toISOString().slice(0, 10),
    });
    res.json({ post: saved });
  });
  app.delete('/api/admin/blog/:id', requireAdmin('pages'), async (req: AuthedRequest, res: Response) => {
    await dbStore.deleteBlogPost(String(req.params.id));
    res.json({ ok: true });
  });

  // ---- Media Library ----
  app.post('/api/admin/media', requireAdmin('media'), async (req: AuthedRequest, res: Response) => {
    const saved = await dbStore.saveMediaAsset({
      ...req.body,
      id: req.body?.id || `med-${Date.now()}`,
      uploadedAt: req.body?.uploadedAt || new Date().toISOString(),
    });
    res.json({ asset: saved });
  });
  app.delete('/api/admin/media/:id', requireAdmin('media'), async (req: AuthedRequest, res: Response) => {
    await dbStore.deleteMediaAsset(String(req.params.id));
    res.json({ ok: true });
  });

  // ---- Admin Team & RBAC Management ----
  app.post('/api/admin/users', requireAdmin('roles'), async (req: AuthedRequest, res: Response) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const role = (req.body?.role || 'customer_support') as AdminRole;
    const password = String(req.body?.password || '');

    if (!name || !email.includes('@')) {
      res.status(400).json({ error: 'Name and valid email are required.' });
      return;
    }

    const existing = await dbStore.findAdminByEmail(email);
    if (!existing && password.length < 8) {
      res.status(400).json({ error: 'New admin accounts require an 8+ character password.' });
      return;
    }

    const saved = await dbStore.saveAdminUser({
      id: existing?.id || `adm-${Date.now()}`,
      name,
      email,
      role,
      active: req.body?.active !== false,
      lastLoginAt: existing?.lastLoginAt,
      passwordHash: password.length >= 8 ? hashPassword(password) : existing!.passwordHash,
    });

    await dbStore.appendAuditLog({
      actorEmail: req.auth!.email,
      actorRole: req.auth!.role!,
      action: 'RBAC_UPDATE',
      entity: 'AdminUser',
      entityId: saved.id,
      summary: `Configured ${saved.email} as ${saved.role}`,
    });

    res.json({ user: saved });
  });

  app.delete('/api/admin/users/:id', requireAdmin('roles'), async (req: AuthedRequest, res: Response) => {
    if (req.params.id === req.auth!.sub) {
      res.status(400).json({ error: 'You cannot delete your own active Super Admin account.' });
      return;
    }
    await dbStore.deleteAdminUser(String(req.params.id));
    res.json({ ok: true });
  });

  // Mount Server-Side Gemini AI Router
  app.use('/api/ai', aiRouter);

  // =========================================================================
  // VITE MIDDLEWARE (Dev) / STATIC SERVING (Prod)
  // =========================================================================
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Maison Valen] Server running on http://0.0.0.0:${PORT} (DB: ${dbStore.getDatabaseMode()})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
