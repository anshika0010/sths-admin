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
      },
      {
        label: "Report",
        href: "/admin/ecommerce/report",
        icon: ChartNoAxesCombined,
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
      },
      {
        label: "Incomplete Orders",
        href: "/admin/ecommerce/incomplete-orders",
        icon: ShoppingCart,
      },
      {
        label: "Customers",
        href: "/admin/ecommerce/customers",
        icon: User,
      },
      {
        label: "Contacts",
        href: "/admin/ecommerce/contacts",
        icon: Mail,
      },
      {
        label: "Business Quotes",
        href: "/admin/ecommerce/business-quotes",
        icon: FileSpreadsheet,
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
      },
      {
        label: "Coupons",
        href: "/admin/ecommerce/coupons",
        icon: Ticket,
      },
      {
        label: "Banners",
        href: "/admin/ecommerce/banners",
        icon: ImageIcon,
      },
      {
        label: "Featured Banner",
        href: "/admin/ecommerce/featuredBanner",
        icon: ImageIcon,
      },
      {
        label: "Brand",
        href: "/admin/ecommerce/brands",
        icon: Tags,
      },
      {
        label: "Blogs",
        href: "/admin/ecommerce/blogs",
        icon: BookOpen,
      },
      {
        label: "Category",
        href: "/admin/ecommerce/category",
        icon: LayoutGrid,
      },
      {
        label: "Goal",
        href: "/admin/ecommerce/goal",
        icon: Target,
      },
      {
        label: "Attributes",
        href: "/admin/ecommerce/attribute",
        icon: SlidersHorizontal,
      },
      {
        label: "PageSeo",
        href: "/admin/ecommerce/pageseo",
        icon: SlidersHorizontal,
      },
      {
        label: "Review",
        href: "/admin/ecommerce/review",
        icon: SlidersHorizontal,
      },
      {
        label: "Offers",
        href: "/admin/ecommerce/offers",
        icon: SlidersHorizontal,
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
      },
    ],
  },
];
