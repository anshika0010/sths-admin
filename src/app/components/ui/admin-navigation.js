import {
  BookOpen,
  Box,
  ChartNoAxesCombined,
  FileSpreadsheet,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  Package,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Tags,
  Target,
  Ticket,
  User,
} from "lucide-react";

export const navGroups = [
  {
    label: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/admin/dashboard",
        icon: LayoutDashboard,
        permission: "dashboard.view",
      },
      {
        label: "Report",
        href: "/admin/ecommerce/report",
        icon: ChartNoAxesCombined,
        permission: "reports.view",
      },
    ],
  },
  {
    label: "Sales",
    items: [
      {
        label: "Orders",
        href: "/admin/ecommerce/orders",
        icon: Box,
        permission: "orders.view",
      },
      {
        label: "Incomplete Orders",
        href: "/admin/ecommerce/incomplete-orders",
        icon: ShoppingCart,
        permission: "orders.view",
      },
      {
        label: "Customers",
        href: "/admin/ecommerce/customers",
        icon: User,
        permission: "customers.view",
      },
      {
        label: "Contacts",
        href: "/admin/ecommerce/contacts",
        icon: Mail,
        permission: "contacts.view",
      },
      {
        label: "Business Quotes",
        href: "/admin/ecommerce/business-quotes",
        icon: FileSpreadsheet,
        permission: "quotes.view",
      },
    ],
  },
  {
    label: "Catalog",
    items: [
      {
        label: "Products",
        href: "/admin/ecommerce/products",
        icon: Package,
        permission: "products.view",
      },
      {
        label: "Miscellaneous Products",
        href: "/admin/ecommerce/miscellaneous-products",
        icon: Package,
        permission: "products.view",
      },
      {
        label: "Coupons",
        href: "/admin/ecommerce/coupons",
        icon: Ticket,
        permission: "coupons.view",
      },
      {
        label: "Banners",
        href: "/admin/ecommerce/banners",
        icon: ImageIcon,
        permission: "banners.view",
      },
      {
        label: "Featured Banner",
        href: "/admin/ecommerce/featuredBanner",
        icon: ImageIcon,
        permission: "banners.view",
      },
      {
        label: "Brand",
        href: "/admin/ecommerce/brands",
        icon: Tags,
        permission: "brands.view",
      },
      {
        label: "Blogs",
        href: "/admin/ecommerce/blogs",
        icon: BookOpen,
        permission: "blogs.view",
      },
      {
        label: "Category",
        href: "/admin/ecommerce/category",
        icon: LayoutGrid,
        permission: "categories.view",
      },
      {
        label: "Goal",
        href: "/admin/ecommerce/goal",
        icon: Target,
        permission: "goals.view",
      },
      {
        label: "Attributes",
        href: "/admin/ecommerce/attribute",
        icon: SlidersHorizontal,
        permission: "attributes.view",
      },
      {
        label: "PageSeo",
        href: "/admin/ecommerce/pageseo",
        icon: SlidersHorizontal,
        permission: "settings.view",
      },
      {
        label: "Review",
        href: "/admin/ecommerce/review",
        icon: SlidersHorizontal,
        permission: "reviews.view",
      },
      {
        label: "Offers",
        href: "/admin/ecommerce/offers",
        icon: SlidersHorizontal,
        permission: "offers.view",
      },
    ],
  },
  {
    label: "Settings",
    items: [
      {
        label: "Store Settings",
        href: "/admin/ecommerce/settings",
        icon: Settings,
        permission: "settings.view",
      },
      {
        label: "Sub Admins",
        href: "/admin/ecommerce/sub-admins",
        icon: User,
        permission: "subAdmins.manage",
      },
      {
        label: "Activity Log",
        href: "/admin/ecommerce/activity-logs",
        icon: FileSpreadsheet,
        permission: "activityLogs.view",
      },
    ],
  },
];

export function hasNavigationPermission(user, permission) {
  return user?.role === "SUPER_ADMIN" || user?.permissions?.includes(permission);
}

export function firstAccessiblePage(user) {
  return navGroups
    .flatMap((group) => group.items)
    .find((item) => hasNavigationPermission(user, item.permission))?.href || "/admin/dashboard";
}

export function requiredPermissionForPath(pathname) {
  const item = navGroups
    .flatMap((group) => group.items)
    .find((navItem) => pathname === navItem.href || pathname.startsWith(`${navItem.href}/`));
  if (item) return item.permission;
  if (pathname.startsWith("/admin/ecommerce/OrderDetailModal")) return "orders.view";
  return null;
}
