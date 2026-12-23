import mongoose, { Schema, type Model } from 'mongoose';

// Generic flexible document schema per MongoDB collection with strict key indexing
const createCollectionModel = <T extends Record<string, any>>(
  name: string,
  collectionName: string,
  extraFields: Record<string, any> = {}
): Model<T> => {
  if (mongoose.models[name]) {
    return mongoose.models[name] as Model<T>;
  }
  const schema = new Schema(
    {
      id: { type: String, required: true, unique: true, index: true },
      ...extraFields,
    },
    {
      strict: false,
      timestamps: true,
      collection: collectionName,
    }
  );
  return mongoose.model<T>(name, schema);
};

export const StoreSettingsModel = createCollectionModel('StoreSettings', 'store_settings', {
  slot: { type: String, index: true }, // 'published' | 'draft'
});
export const ThemeSettingsModel = createCollectionModel('ThemeSettings', 'theme_settings', {
  slot: { type: String, index: true }, // 'published' | 'draft'
});
export const SiteVersionModel = createCollectionModel('SiteVersion', 'theme_versions', {
  versionNumber: { type: Number, index: true },
});
export const PageModel = createCollectionModel('Page', 'pages', {
  slot: { type: String, index: true },
  slug: { type: String, index: true },
});
export const NavigationMenuModel = createCollectionModel('NavigationMenu', 'navigation_menus', {
  slot: { type: String, index: true },
  key: { type: String, index: true },
});
export const ProductModel = createCollectionModel('Product', 'products', {
  sku: { type: String, index: true },
  slug: { type: String, index: true },
  category: { type: String, index: true },
  status: { type: String, index: true },
});
export const CategoryModel = createCollectionModel('Category', 'categories', {
  slug: { type: String, index: true },
});
export const CollectionModel = createCollectionModel('Collection', 'collections', {
  slug: { type: String, index: true },
});
export const OrderModel = createCollectionModel('Order', 'orders', {
  orderNumber: { type: String, index: true },
  customerEmail: { type: String, index: true },
  status: { type: String, index: true },
});
export const CustomerModel = createCollectionModel('Customer', 'customers', {
  email: { type: String, index: true },
});
export const SegmentModel = createCollectionModel('Segment', 'customer_segments');
export const LeadModel = createCollectionModel('Lead', 'leads', {
  email: { type: String, index: true },
  status: { type: String, index: true },
});
export const AutomationTemplateModel = createCollectionModel(
  'AutomationTemplate',
  'automation_templates'
);
export const CouponModel = createCollectionModel('Coupon', 'coupons', {
  code: { type: String, index: true },
});
export const CampaignModel = createCollectionModel('Campaign', 'campaigns');
export const GiftCardModel = createCollectionModel('GiftCard', 'gift_cards', {
  code: { type: String, index: true },
});
export const BlogPostModel = createCollectionModel('BlogPost', 'blog_posts', {
  slug: { type: String, index: true },
});
export const ReviewModel = createCollectionModel('Review', 'reviews', {
  productId: { type: String, index: true },
});
export const MediaAssetModel = createCollectionModel('MediaAsset', 'media_library', {
  folder: { type: String, index: true },
});
export const AdminUserModel = createCollectionModel('AdminUser', 'admin_users', {
  email: { type: String, unique: true, index: true },
  role: { type: String, index: true },
});
export const CustomerAuthUserModel = createCollectionModel('CustomerAuthUser', 'users', {
  email: { type: String, unique: true, index: true },
});
export const AuditLogModel = createCollectionModel('AuditLog', 'audit_logs', {
  action: { type: String, index: true },
});
