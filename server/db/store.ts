import fs from 'fs';
import path from 'path';
import mongoose, { type Model } from 'mongoose';
import type {
  AdminBootstrap,
  AdminRole,
  AdminUserPublic,
  AuditLog,
  AutomationTemplate,
  BlogPost,
  Campaign,
  CategoryItem,
  CollectionItem,
  Coupon,
  Customer,
  CustomerSegment,
  DynamicPage,
  GiftCard,
  Lead,
  MediaAsset,
  NavigationMenu,
  Order,
  Product,
  Review,
  SiteVersion,
  StoreSettings,
  ThemeSettings,
} from '../../src/types/commerce';
import {
  AdminUserModel,
  AuditLogModel,
  AutomationTemplateModel,
  BlogPostModel,
  CampaignModel,
  CategoryModel,
  CollectionModel,
  CouponModel,
  CustomerAuthUserModel,
  CustomerModel,
  GiftCardModel,
  LeadModel,
  MediaAssetModel,
  NavigationMenuModel,
  OrderModel,
  PageModel,
  ProductModel,
  ReviewModel,
  SegmentModel,
  SiteVersionModel,
  StoreSettingsModel,
  ThemeSettingsModel,
} from './models';
import { createSeedState } from './seedData';

export interface StoredAdminUser extends AdminUserPublic {
  passwordHash: string;
}

export interface StoredCustomerAuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  wishlist: string[];
  createdAt: string;
}

interface PersistedState extends Omit<AdminBootstrap, 'databaseMode' | 'adminUsers'> {
  adminUsers: StoredAdminUser[];
  customerUsers: StoredCustomerAuthUser[];
}

const LOCAL_DATA_DIR = path.resolve(process.cwd(), '.data');
const LOCAL_DATA_FILE = path.join(LOCAL_DATA_DIR, 'maison_valen.store.json');

class MaisonValenRepository {
  private useMongo = false;
  private initialized = false;
  private memoryState: PersistedState = {
    ...createSeedState(),
    adminUsers: [],
    customerUsers: [],
  };

  async init(): Promise<void> {
    if (this.initialized) return;

    const mongoUri = process.env.MONGODB_URI?.trim();
    if (mongoUri) {
      try {
        await mongoose.connect(mongoUri, {
          serverSelectionTimeoutMS: 5000,
        });
        this.useMongo = true;
        console.log('[DB] Connected to MongoDB via MONGODB_URI');
        await this.ensureMongoSeeded();
        this.initialized = true;
        return;
      } catch (err) {
        console.warn('[DB] MongoDB connection failed; using local server document store:', (err as Error).message);
        this.useMongo = false;
      }
    }

    // Load or seed local server-side JSON document store when MONGODB_URI is not configured
    try {
      if (fs.existsSync(LOCAL_DATA_FILE)) {
        const raw = fs.readFileSync(LOCAL_DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && parsed.published && parsed.products) {
          this.memoryState = parsed;
        } else {
          this.persistLocal();
        }
      } else {
        this.persistLocal();
      }
    } catch {
      this.persistLocal();
    }
    this.initialized = true;
  }

  getDatabaseMode(): 'mongodb' | 'local-store' {
    return this.useMongo ? 'mongodb' : 'local-store';
  }

  private persistLocal(): void {
    if (this.useMongo) return;
    try {
      if (!fs.existsSync(LOCAL_DATA_DIR)) {
        fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(LOCAL_DATA_FILE, JSON.stringify(this.memoryState, null, 2), 'utf-8');
    } catch (err) {
      console.error('[DB] Failed to persist local store:', err);
    }
  }

  private stripMongo<T>(doc: any): T {
    if (!doc) return doc;
    const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
    delete obj._id;
    delete obj.__v;
    delete obj.slot;
    return obj as T;
  }

  private async ensureMongoSeeded(): Promise<void> {
    const existingSettings = await StoreSettingsModel.findOne({ id: 'published' }).lean();
    if (existingSettings) return;

    const seed = createSeedState();
    await StoreSettingsModel.create({ ...seed.published.storeSettings, id: 'published', slot: 'published' });
    await StoreSettingsModel.create({ ...seed.draft.storeSettings, id: 'draft', slot: 'draft' });
    await ThemeSettingsModel.create({ ...seed.published.themeSettings, id: 'published', slot: 'published' });
    await ThemeSettingsModel.create({ ...seed.draft.themeSettings, id: 'draft', slot: 'draft' });

    for (const page of seed.published.pages) {
      await PageModel.create({ ...page, id: `pub:${page.id}`, slot: 'published' });
      await PageModel.create({ ...page, id: `draft:${page.id}`, slot: 'draft' });
    }
    for (const menu of seed.published.menus) {
      await NavigationMenuModel.create({ ...menu, id: `pub:${menu.id}`, slot: 'published' });
      await NavigationMenuModel.create({ ...menu, id: `draft:${menu.id}`, slot: 'draft' });
    }
    await SiteVersionModel.insertMany(seed.versions);
    await ProductModel.insertMany(seed.products);
    await CategoryModel.insertMany(seed.categories);
    await CollectionModel.insertMany(seed.collections);
    await OrderModel.insertMany(seed.orders);
    await CustomerModel.insertMany(seed.customers);
    await SegmentModel.insertMany(seed.segments);
    await LeadModel.insertMany(seed.leads);
    await AutomationTemplateModel.insertMany(seed.automationTemplates);
    await CouponModel.insertMany(seed.coupons);
    await CampaignModel.insertMany(seed.campaigns);
    await GiftCardModel.insertMany(seed.giftCards);
    await BlogPostModel.insertMany(seed.blogPosts);
    await ReviewModel.insertMany(seed.reviews);
    await MediaAssetModel.insertMany(seed.mediaLibrary);
    await AuditLogModel.insertMany(seed.auditLogs);
  }

  // ---- Storefront Published Read ----
  async getPublishedBundle(): Promise<{
    storeSettings: StoreSettings;
    themeSettings: ThemeSettings;
    pages: DynamicPage[];
    menus: NavigationMenu[];
  }> {
    if (!this.useMongo) {
      return structuredClone(this.memoryState.published);
    }
    const [storeDoc, themeDoc, pageDocs, menuDocs] = await Promise.all([
      StoreSettingsModel.findOne({ id: 'published' }).lean(),
      ThemeSettingsModel.findOne({ id: 'published' }).lean(),
      PageModel.find({ slot: 'published' }).lean(),
      NavigationMenuModel.find({ slot: 'published' }).lean(),
    ]);
    const pages = pageDocs.map((d) => {
      const p = this.stripMongo<DynamicPage>(d);
      p.id = p.id.replace(/^pub:/, '');
      return p;
    });
    const menus = menuDocs.map((d) => {
      const m = this.stripMongo<NavigationMenu>(d);
      m.id = m.id.replace(/^pub:/, '');
      return m;
    });
    return {
      storeSettings: this.stripMongo<StoreSettings>(storeDoc),
      themeSettings: this.stripMongo<ThemeSettings>(themeDoc),
      pages,
      menus,
    };
  }

  async getDraftBundle(): Promise<{
    storeSettings: StoreSettings;
    themeSettings: ThemeSettings;
    pages: DynamicPage[];
    menus: NavigationMenu[];
  }> {
    if (!this.useMongo) {
      return structuredClone(this.memoryState.draft);
    }
    const [storeDoc, themeDoc, pageDocs, menuDocs] = await Promise.all([
      StoreSettingsModel.findOne({ id: 'draft' }).lean(),
      ThemeSettingsModel.findOne({ id: 'draft' }).lean(),
      PageModel.find({ slot: 'draft' }).lean(),
      NavigationMenuModel.find({ slot: 'draft' }).lean(),
    ]);
    const pages = pageDocs.map((d) => {
      const p = this.stripMongo<DynamicPage>(d);
      p.id = p.id.replace(/^draft:/, '');
      return p;
    });
    const menus = menuDocs.map((d) => {
      const m = this.stripMongo<NavigationMenu>(d);
      m.id = m.id.replace(/^draft:/, '');
      return m;
    });
    return {
      storeSettings: this.stripMongo<StoreSettings>(storeDoc),
      themeSettings: this.stripMongo<ThemeSettings>(themeDoc),
      pages,
      menus,
    };
  }

  async saveDraftBundle(draft: {
    storeSettings?: StoreSettings;
    themeSettings?: ThemeSettings;
    pages?: DynamicPage[];
    menus?: NavigationMenu[];
  }): Promise<void> {
    if (!this.useMongo) {
      if (draft.storeSettings) this.memoryState.draft.storeSettings = draft.storeSettings;
      if (draft.themeSettings) this.memoryState.draft.themeSettings = draft.themeSettings;
      if (draft.pages) this.memoryState.draft.pages = draft.pages;
      if (draft.menus) this.memoryState.draft.menus = draft.menus;
      this.persistLocal();
      return;
    }
    if (draft.storeSettings) {
      await StoreSettingsModel.findOneAndUpdate(
        { id: 'draft' },
        { ...draft.storeSettings, id: 'draft', slot: 'draft' },
        { upsert: true }
      );
    }
    if (draft.themeSettings) {
      await ThemeSettingsModel.findOneAndUpdate(
        { id: 'draft' },
        { ...draft.themeSettings, id: 'draft', slot: 'draft' },
        { upsert: true }
      );
    }
    if (draft.pages) {
      await PageModel.deleteMany({ slot: 'draft' });
      if (draft.pages.length > 0) {
        await PageModel.insertMany(
          draft.pages.map((p) => ({ ...p, id: `draft:${p.id}`, slot: 'draft' }))
        );
      }
    }
    if (draft.menus) {
      await NavigationMenuModel.deleteMany({ slot: 'draft' });
      if (draft.menus.length > 0) {
        await NavigationMenuModel.insertMany(
          draft.menus.map((m) => ({ ...m, id: `draft:${m.id}`, slot: 'draft' }))
        );
      }
    }
  }

  async publishDraft(author: string, note: string): Promise<SiteVersion> {
    const draft = await this.getDraftBundle();
    const versions = await this.getVersions();
    const nextNumber = (versions[0]?.versionNumber ?? 0) + 1;
    const version: SiteVersion = {
      id: `ver-${Date.now()}`,
      versionNumber: nextNumber,
      label: `v${nextNumber}.0 — ${draft.storeSettings.brandName}`,
      author,
      note: note || 'Published live storefront update',
      createdAt: new Date().toISOString(),
      snapshot: structuredClone(draft),
    };

    if (!this.useMongo) {
      this.memoryState.published = structuredClone(draft);
      this.memoryState.versions.unshift(version);
      this.persistLocal();
      return version;
    }

    await StoreSettingsModel.findOneAndUpdate(
      { id: 'published' },
      { ...draft.storeSettings, id: 'published', slot: 'published' },
      { upsert: true }
    );
    await ThemeSettingsModel.findOneAndUpdate(
      { id: 'published' },
      { ...draft.themeSettings, id: 'published', slot: 'published' },
      { upsert: true }
    );
    await PageModel.deleteMany({ slot: 'published' });
    if (draft.pages.length > 0) {
      await PageModel.insertMany(
        draft.pages.map((p) => ({ ...p, id: `pub:${p.id}`, slot: 'published' }))
      );
    }
    await NavigationMenuModel.deleteMany({ slot: 'published' });
    if (draft.menus.length > 0) {
      await NavigationMenuModel.insertMany(
        draft.menus.map((m) => ({ ...m, id: `pub:${m.id}`, slot: 'published' }))
      );
    }
    await SiteVersionModel.create(version);
    return version;
  }

  async rollbackToVersion(versionId: string, author: string): Promise<SiteVersion | null> {
    const versions = await this.getVersions();
    const target = versions.find((v) => v.id === versionId);
    if (!target) return null;
    await this.saveDraftBundle(structuredClone(target.snapshot));
    return this.publishDraft(author, `Rolled back to ${target.label}`);
  }

  async getVersions(): Promise<SiteVersion[]> {
    if (!this.useMongo) return structuredClone(this.memoryState.versions);
    const docs = await SiteVersionModel.find().sort({ versionNumber: -1 }).limit(30).lean();
    return docs.map((d) => this.stripMongo<SiteVersion>(d));
  }

  // ---- Generic Collection CRUD Helpers ----
  private async listCollection<T>(
    localKey: keyof PersistedState,
    model: Model<any>
  ): Promise<T[]> {
    if (!this.useMongo) {
      return structuredClone(this.memoryState[localKey] as unknown as T[]);
    }
    const docs = await model.find().lean();
    return docs.map((d: any) => this.stripMongo<T>(d));
  }

  private async upsertItem<T extends { id: string }>(
    localKey: keyof PersistedState,
    model: Model<any>,
    item: T
  ): Promise<T> {
    if (!this.useMongo) {
      const list = this.memoryState[localKey] as unknown as T[];
      const idx = list.findIndex((x) => x.id === item.id);
      if (idx >= 0) list[idx] = item;
      else list.unshift(item);
      this.persistLocal();
      return structuredClone(item);
    }
    await model.findOneAndUpdate({ id: item.id }, item, { upsert: true, new: true });
    return item;
  }

  private async deleteItem(
    localKey: keyof PersistedState,
    model: Model<any>,
    id: string
  ): Promise<boolean> {
    if (!this.useMongo) {
      const list = this.memoryState[localKey] as unknown as { id: string }[];
      const before = list.length;
      (this.memoryState as any)[localKey] = list.filter((x) => x.id !== id);
      this.persistLocal();
      return (this.memoryState[localKey] as unknown as any[]).length < before;
    }
    const res = await model.deleteOne({ id });
    return (res.deletedCount ?? 0) > 0;
  }

  // ---- Domain Methods ----
  getProducts = () => this.listCollection<Product>('products', ProductModel);
  saveProduct = (p: Product) => this.upsertItem<Product>('products', ProductModel, p);
  deleteProduct = (id: string) => this.deleteItem('products', ProductModel, id);

  getCategories = () => this.listCollection<CategoryItem>('categories', CategoryModel);
  saveCategory = (c: CategoryItem) => this.upsertItem<CategoryItem>('categories', CategoryModel, c);
  deleteCategory = (id: string) => this.deleteItem('categories', CategoryModel, id);

  getCollections = () => this.listCollection<CollectionItem>('collections', CollectionModel);
  saveCollection = (c: CollectionItem) => this.upsertItem<CollectionItem>('collections', CollectionModel, c);
  deleteCollection = (id: string) => this.deleteItem('collections', CollectionModel, id);

  getOrders = () => this.listCollection<Order>('orders', OrderModel);
  saveOrder = (o: Order) => this.upsertItem<Order>('orders', OrderModel, o);

  getCustomers = () => this.listCollection<Customer>('customers', CustomerModel);
  saveCustomer = (c: Customer) => this.upsertItem<Customer>('customers', CustomerModel, c);
  deleteCustomer = (id: string) => this.deleteItem('customers', CustomerModel, id);

  getSegments = () => this.listCollection<CustomerSegment>('segments', SegmentModel);
  saveSegment = (s: CustomerSegment) => this.upsertItem<CustomerSegment>('segments', SegmentModel, s);
  deleteSegment = (id: string) => this.deleteItem('segments', SegmentModel, id);

  getLeads = () => this.listCollection<Lead>('leads', LeadModel);
  saveLead = (l: Lead) => this.upsertItem<Lead>('leads', LeadModel, l);
  deleteLead = (id: string) => this.deleteItem('leads', LeadModel, id);

  getAutomationTemplates = () =>
    this.listCollection<AutomationTemplate>('automationTemplates', AutomationTemplateModel);
  saveAutomationTemplate = (t: AutomationTemplate) =>
    this.upsertItem<AutomationTemplate>('automationTemplates', AutomationTemplateModel, t);
  deleteAutomationTemplate = (id: string) =>
    this.deleteItem('automationTemplates', AutomationTemplateModel, id);

  getCoupons = () => this.listCollection<Coupon>('coupons', CouponModel);
  saveCoupon = (c: Coupon) => this.upsertItem<Coupon>('coupons', CouponModel, c);
  deleteCoupon = (id: string) => this.deleteItem('coupons', CouponModel, id);

  getCampaigns = () => this.listCollection<Campaign>('campaigns', CampaignModel);
  saveCampaign = (c: Campaign) => this.upsertItem<Campaign>('campaigns', CampaignModel, c);
  deleteCampaign = (id: string) => this.deleteItem('campaigns', CampaignModel, id);

  getGiftCards = () => this.listCollection<GiftCard>('giftCards', GiftCardModel);
  saveGiftCard = (g: GiftCard) => this.upsertItem<GiftCard>('giftCards', GiftCardModel, g);

  getBlogPosts = () => this.listCollection<BlogPost>('blogPosts', BlogPostModel);
  saveBlogPost = (b: BlogPost) => this.upsertItem<BlogPost>('blogPosts', BlogPostModel, b);
  deleteBlogPost = (id: string) => this.deleteItem('blogPosts', BlogPostModel, id);

  getReviews = () => this.listCollection<Review>('reviews', ReviewModel);
  saveReview = (r: Review) => this.upsertItem<Review>('reviews', ReviewModel, r);

  getMediaLibrary = () => this.listCollection<MediaAsset>('mediaLibrary', MediaAssetModel);
  saveMediaAsset = (m: MediaAsset) => this.upsertItem<MediaAsset>('mediaLibrary', MediaAssetModel, m);
  deleteMediaAsset = (id: string) => this.deleteItem('mediaLibrary', MediaAssetModel, id);

  // ---- Admin Users & RBAC ----
  async getAdminUsersRaw(): Promise<StoredAdminUser[]> {
    return this.listCollection<StoredAdminUser>('adminUsers', AdminUserModel);
  }

  async getAdminUsersPublic(): Promise<AdminUserPublic[]> {
    const raw = await this.getAdminUsersRaw();
    return raw.map(({ passwordHash: _ph, ...pub }) => pub);
  }

  async findAdminByEmail(email: string): Promise<StoredAdminUser | undefined> {
    const normalized = email.trim().toLowerCase();
    const list = await this.getAdminUsersRaw();
    return list.find((u) => u.email.toLowerCase() === normalized);
  }

  async saveAdminUser(user: StoredAdminUser): Promise<AdminUserPublic> {
    await this.upsertItem<StoredAdminUser>('adminUsers', AdminUserModel, user);
    const { passwordHash: _ph, ...pub } = user;
    return pub;
  }

  async deleteAdminUser(id: string): Promise<boolean> {
    return this.deleteItem('adminUsers', AdminUserModel, id);
  }

  // ---- Customer Auth Users ----
  async getCustomerAuthUsers(): Promise<StoredCustomerAuthUser[]> {
    return this.listCollection<StoredCustomerAuthUser>('customerUsers', CustomerAuthUserModel);
  }

  async findCustomerAuthByEmail(email: string): Promise<StoredCustomerAuthUser | undefined> {
    const normalized = email.trim().toLowerCase();
    const list = await this.getCustomerAuthUsers();
    return list.find((u) => u.email.toLowerCase() === normalized);
  }

  async saveCustomerAuthUser(user: StoredCustomerAuthUser): Promise<StoredCustomerAuthUser> {
    return this.upsertItem<StoredCustomerAuthUser>('customerUsers', CustomerAuthUserModel, user);
  }

  // ---- Audit Logs ----
  async getAuditLogs(): Promise<AuditLog[]> {
    if (!this.useMongo) return structuredClone(this.memoryState.auditLogs.slice(0, 150));
    const docs = await AuditLogModel.find().sort({ createdAt: -1 }).limit(150).lean();
    return docs.map((d) => this.stripMongo<AuditLog>(d));
  }

  async appendAuditLog(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<void> {
    const log: AuditLog = {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    if (!this.useMongo) {
      this.memoryState.auditLogs.unshift(log);
      if (this.memoryState.auditLogs.length > 300) {
        this.memoryState.auditLogs = this.memoryState.auditLogs.slice(0, 300);
      }
      this.persistLocal();
      return;
    }
    await AuditLogModel.create(log);
  }

  async getAdminBootstrap(): Promise<AdminBootstrap> {
    const [
      published,
      draft,
      versions,
      products,
      categories,
      collections,
      orders,
      customers,
      segments,
      leads,
      automationTemplates,
      coupons,
      campaigns,
      giftCards,
      blogPosts,
      reviews,
      mediaLibrary,
      adminUsers,
      auditLogs,
    ] = await Promise.all([
      this.getPublishedBundle(),
      this.getDraftBundle(),
      this.getVersions(),
      this.getProducts(),
      this.getCategories(),
      this.getCollections(),
      this.getOrders(),
      this.getCustomers(),
      this.getSegments(),
      this.getLeads(),
      this.getAutomationTemplates(),
      this.getCoupons(),
      this.getCampaigns(),
      this.getGiftCards(),
      this.getBlogPosts(),
      this.getReviews(),
      this.getMediaLibrary(),
      this.getAdminUsersPublic(),
      this.getAuditLogs(),
    ]);

    return {
      published,
      draft,
      versions,
      products,
      categories,
      collections,
      orders,
      customers,
      segments,
      leads,
      automationTemplates,
      coupons,
      campaigns,
      giftCards,
      blogPosts,
      reviews,
      mediaLibrary,
      adminUsers,
      auditLogs,
      databaseMode: this.getDatabaseMode(),
    };
  }
}

export const dbStore = new MaisonValenRepository();
export type { AdminRole };
