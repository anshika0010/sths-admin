"use client";

import { Badge } from "@/components/ui/badge";

import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Button } from "@/components/ui/button";

import { Separator } from "@/components/ui/separator";

import {
  Package,
  Truck,
  MapPin,
  User,
  CreditCard,
  FileText,
  CalendarDays,
  Phone,
  Mail,
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  ExternalLink,
  Star,
  Clock,
} from "lucide-react";

import axios from "axios";
import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthProvider";

const paymentColors = {
  partial_paid: "border-blue-200 bg-blue-50 text-blue-700",
  paid: "border-green-200 bg-green-50 text-green-700",
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  failed: "border-red-200 bg-red-50 text-red-700",
  refunded: "border-orange-200 bg-orange-50 text-orange-700",
};

const statusColors = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  confirmed: "border-green-200 bg-green-50 text-green-700",
  placed: "border-blue-200 bg-blue-50 text-blue-700",
  ready_to_ship: "border-blue-200 bg-blue-50 text-blue-700",
  on_the_way: "border-blue-200 bg-blue-50 text-blue-700",
  delivered: "border-green-200 bg-green-50 text-green-700",
  cancelled: "border-red-200 bg-red-50 text-red-700",
  refunded: "border-orange-200 bg-orange-50 text-orange-700",
};

const badgeClassName =
  "inline-flex max-w-full items-center justify-center rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-4";

function formatDate(date) {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(date) {
  if (!date) return "-";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatAmount(amount) {
  if (amount === null || amount === undefined) {
    return "₹0";
  }

  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

export default function OrderTable({
  orders,
  onEdit,
  onDelete,
  onOrderClick,
}) {
  const { hasPermission } = useAuth();
  const canProcessOrders = hasPermission("orders.process");
  // Shiprocket: Ship Now -> couriers (rate ke saath) -> confirm -> ship
  const [courierDialogOpen, setCourierDialogOpen] = useState(false);
  const [courierInfo, setCourierInfo] = useState(null); // serviceability response
  const [selectedCourier, setSelectedCourier] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [couriersLoadingId, setCouriersLoadingId] = useState(null);

  const [shipmentDetailsOpen, setShipmentDetailsOpen] = useState(false);
  const [shipmentDetails, setShipmentDetails] = useState(null);
  const [stepLoading, setStepLoading] = useState(null); // "label" | "manifest" | ...
  const [tracking, setTracking] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [partnerLoading, setPartnerLoading] = useState(false);

  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmOrder, setConfirmOrder] = useState(null);

  const api = (method, path, data) =>
    axios({
      method,
      url: `${(process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "")}/api/shipping${path}`,
      data,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sessionStorage.getItem("shaktitools_admin_token")}`,
      },
    }).then((r) => r.data);

  const errMsg = (err, fallback) => err?.response?.data?.message || err?.message || fallback;

  const reloadSoon = () => setTimeout(() => window.location.reload(), 900);

  const openConfirmDialog = (action, order) => {
    setConfirmAction(action);
    setConfirmOrder(order);
    setConfirmDialogOpen(true);
  };

  const closeConfirmDialog = () => {
    if (loading || partnerLoading) return;

    setConfirmDialogOpen(false);
    setConfirmAction(null);
    setConfirmOrder(null);
  };

  const handleViewShipmentDetails = (e, order) => {
    e?.stopPropagation();

    setShipmentDetails(order);
    setTracking(null);
    setShipmentDetailsOpen(true);
  };

  // Ship Now: seedha Shiprocket se is order ke liye couriers + rate laao
  const handleShipmentClick = async (e, order) => {
    e.stopPropagation();

    if (order.displayStage === "pending" || order.shipmentStatus === "cancelled") {
      return;
    }

    if (order.shipmentStatus !== "not_shipped") {
      handleViewShipmentDetails(e, order);
      return;
    }

    try {
      setCouriersLoadingId(order.id);
      const data = await api("post", `/serviceability/${order.id}`);

      if (!data.serviceable) {
        toast.error(`No courier delivers to ${data.deliveryPincode} right now.`);
        return;
      }

      setSelectedOrder(order);
      setCourierInfo(data);
      setSelectedCourier(
        data.couriers.find((c) => c.recommended) || data.couriers[0] || null
      );
      setCourierDialogOpen(true);
    } catch (err) {
      toast.error(errMsg(err, "Could not load couriers"));
    } finally {
      setCouriersLoadingId(null);
    }
  };

  const handleCloseCourierDialog = (open) => {
    if (partnerLoading) return;
    setCourierDialogOpen(open);

    if (!open) {
      setCourierInfo(null);
      setSelectedCourier(null);
      setSelectedOrder(null);
    }
  };

  const handleConfirmDeliveryPartner = () => {
    if (!selectedOrder || !selectedCourier) return;
    openConfirmDialog("create", selectedOrder);
  };

  const createShipment = async () => {
    if (!selectedOrder || !selectedCourier) return;

    try {
      setPartnerLoading(true);
      const data = await api("post", `/ship/${selectedOrder.id}`, {
        courierId: selectedCourier.courierId,
      });

      if (data.warnings?.length) {
        toast.warning(`Shipment created (AWB ${data.order?.awbCode}). Retry from details: ${data.warnings.join("; ")}`, {
          duration: 10000,
        });
      } else {
        toast.success(`Shipment created. AWB ${data.order?.awbCode}`);
      }

      setConfirmDialogOpen(false);
      setCourierDialogOpen(false);
      reloadSoon();
    } catch (err) {
      // Order Shiprocket par ban gaya ho to dobara "Ship Now" wahin se aage badhega
      toast.error(errMsg(err, "Could not create shipment"), { duration: 10000 });
    } finally {
      setPartnerLoading(false);
    }
  };

  const handleCancelShipment = async () => {
    if (!confirmOrder) return;

    try {
      setLoading(true);
      await api("post", `/cancel/${confirmOrder.id}`);
      toast.success("Shipment cancelled");

      setConfirmDialogOpen(false);
      setConfirmAction(null);
      setConfirmOrder(null);
      reloadSoon();
    } catch (err) {
      toast.error(errMsg(err, "Could not cancel shipment"));
    } finally {
      setLoading(false);
    }
  };

  // Details dialog: label / manifest / invoice / pickup dobara
  const runStep = async (step) => {
    if (!shipmentDetails) return;

    try {
      setStepLoading(step);
      const data = await api("post", `/${step}/${shipmentDetails.id}`);
      setShipmentDetails((d) => ({ ...d, ...data.order }));
      toast.success(step === "pickup" ? "Pickup scheduled" : `${step[0].toUpperCase()}${step.slice(1)} ready`);
      return data.order;
    } catch (err) {
      toast.error(errMsg(err, `Could not complete ${step}`));
      return null;
    } finally {
      setStepLoading(null);
    }
  };

  // PDF hai to kholo, nahi to bana ke kholo
  const openDocument = async (step, urlField) => {
    const url = shipmentDetails?.[urlField] || (await runStep(step))?.[urlField];
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const loadTracking = async () => {
    if (!shipmentDetails) return;

    try {
      setTrackingLoading(true);
      const data = await api("get", `/track-admin/${shipmentDetails.id}`);
      setTracking(data.tracking || { activities: [], empty: true });
      if (data.tracking?.status) {
        setShipmentDetails((d) => ({ ...d, shipmentStatus: data.tracking.status }));
      }
    } catch (err) {
      toast.error(errMsg(err, "Could not fetch tracking"));
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleResetShipment = async () => {
    if (!shipmentDetails) return;

    try {
      setStepLoading("reset");
      await api("post", `/reset/${shipmentDetails.id}`);
      toast.success("Shipment reset. Use Ship Now to ship again.");
      setShipmentDetailsOpen(false);
      reloadSoon();
    } catch (err) {
      toast.error(errMsg(err, "Could not reset shipment"));
    } finally {
      setStepLoading(null);
    }
  };

  const renderShipmentActions = (order) => {
    if (order.displayStage === "pending") {
      return (
        <span className="text-sm text-muted-foreground" aria-label="Shipment not available yet">
          —
        </span>
      );
    }

    if (order.shipmentStatus === "not_shipped") {
      if (!canProcessOrders) {
        return <span className="text-sm text-muted-foreground">Not shipped</span>;
      }
      return (
        <button
          type="button"
          onClick={(event) => handleShipmentClick(event, order)}
          disabled={couriersLoadingId === order.id}
          aria-label={`Ship order ${order.orderNumber || order.id}`}
          className="inline-flex min-h-9 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-primary/30 bg-primary/10 px-3 text-sm font-medium text-primary transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
        >
          {couriersLoadingId === order.id && (
            <Loader2 className="h-4 w-4 animate-spin" />
          )}
          {couriersLoadingId === order.id ? "Checking…" : "Ship now"}
        </button>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={(event) => handleViewShipmentDetails(event, order)}
          aria-label={`View shipment for order ${order.orderNumber || order.id}`}
          className="inline-flex min-h-9 items-center justify-center rounded-[var(--radius-control)] border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          View details
        </button>

        {order.shipmentStatus === "cancelled" ? (
          <span className={`${badgeClassName} border-slate-200 bg-slate-100 text-slate-600`}>
            Cancelled
          </span>
        ) : canProcessOrders ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              openConfirmDialog("cancel", order);
            }}
            className="inline-flex min-h-9 items-center justify-center rounded-[var(--radius-control)] border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            Cancel shipment
          </button>
        ) : null}
      </div>
    );
  };

  return (
    <>
      <div className="space-y-3 xl:hidden">
        {orders.length === 0 && (
          <div className="flex min-h-40 items-center justify-center rounded-[var(--radius-card)] border border-border bg-card px-4 text-sm text-muted-foreground">
            No orders found.
          </div>
        )}
          {orders.map((order) => {
            const items = Array.isArray(order.items) ? order.items : [];
            const addressLines = [
              order.shippingAddressLine1,
              order.shippingAddressLine2,
              order.shippingLandmark
                ? `Landmark: ${order.shippingLandmark}`
                : null,
              [order.shippingCity, order.shippingState]
                .filter(Boolean)
                .join(", "),
              [order.shippingCountry, order.shippingPincode]
                .filter(Boolean)
                .join(" - "),
            ].filter(Boolean);

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card shadow-card"
              >
                <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
                  <div className="min-w-0">
                    <p className="break-all text-sm font-semibold text-foreground">
                      {order.orderNumber || `#${order.id}`}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      ID: {order.id} <span aria-hidden="true">·</span>{" "}
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOrderClick(order)}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-border px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <FileText size={14} />
                    View order
                  </button>
                </div>

                <div className="grid gap-4 p-4 sm:grid-cols-2">
                  <section className="min-w-0">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Customer
                    </h3>
                    <p className="mt-1.5 break-words text-sm font-medium text-foreground">
                      {order.user?.name || order.shippingFullName || "-"}
                    </p>
                    {order.user?.email && (
                      <p className="mt-1 break-all text-sm text-muted-foreground">
                        {order.user.email}
                      </p>
                    )}
                    {order.shippingMobile && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {order.shippingMobile}
                      </p>
                    )}
                  </section>

                  <section className="min-w-0">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Items
                    </h3>
                    <p className="mt-1.5 text-sm font-medium text-foreground">
                      {items.length} item{items.length === 1 ? "" : "s"}
                    </p>
                    {items.length > 0 && (
                      <p className="mt-1 break-words text-sm text-muted-foreground">
                        {items[0].productName}
                        {items.length > 1 && ` + ${items.length - 1} more`}
                      </p>
                    )}
                  </section>

                  <section className="min-w-0 sm:col-span-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Shipping address
                    </h3>
                    <p className="mt-1.5 break-words text-sm font-medium text-foreground">
                      {order.shippingFullName || "-"}
                    </p>
                    {addressLines.length > 0 ? (
                      <div className="mt-1 space-y-0.5 break-words text-sm leading-5 text-muted-foreground">
                        {addressLines.map((line, index) => (
                          <p key={`${order.id}-address-${index}`}>{line}</p>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">Address not provided</p>
                    )}
                    {order.shippingAddressType && (
                      <span className={`${badgeClassName} mt-2 border-border bg-muted text-muted-foreground`}>
                        {order.shippingAddressType}
                      </span>
                    )}
                  </section>

                  <section className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-3">
                    <div className="min-w-0 rounded-lg bg-muted/60 p-3">
                      <h3 className="text-xs font-medium text-muted-foreground">Amount</h3>
                      <p className="mt-1 break-words text-sm font-semibold tabular-nums text-foreground">
                        {formatAmount(order.totalAmount)}
                      </p>
                      {Number(order.discountAmount) > 0 && (
                        <p className="mt-1 text-xs text-green-700">
                          Discount: -{formatAmount(order.discountAmount)}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 rounded-lg bg-muted/60 p-3">
                      <h3 className="text-xs font-medium text-muted-foreground">Payment</h3>
                      <span className={`${badgeClassName} mt-1.5 ${paymentColors[order.paymentStatus] || "border-border bg-muted text-muted-foreground"}`}>
                        {(order.paymentStatus || "-").replaceAll("_", " ").toUpperCase()}
                      </span>
                      <p className="mt-1 break-words text-xs text-muted-foreground">
                        {order.paymentMethod || "-"}
                      </p>
                    </div>

                    <div className="min-w-0 rounded-lg bg-muted/60 p-3">
                      <h3 className="text-xs font-medium text-muted-foreground">Order status</h3>
                      <span className={`${badgeClassName} mt-1.5 ${statusColors[order.displayStage] || "border-border bg-muted text-muted-foreground"}`}>
                        {(order.displayStage || "-").replaceAll("_", " ").toUpperCase()}
                      </span>
                    </div>
                  </section>

                  <section className="min-w-0 border-t border-border pt-3 sm:col-span-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Shipment
                    </h3>
                    <div className="mt-2">{renderShipmentActions(order)}</div>
                  </section>
                </div>
              </article>
            );
          })}
      </div>
      <div className="hidden overflow-hidden rounded-[var(--radius-card)] border border-border bg-card shadow-card xl:block">
      <Table className="min-w-[1420px] table-fixed">
        <TableHeader>
          <TableRow className="bg-muted/70 hover:bg-muted/70">
            <TableHead className="sticky top-0 z-10 w-[140px] bg-muted/95">Order</TableHead>
            <TableHead className="sticky top-0 z-10 w-[180px] bg-muted/95">Customer</TableHead>
            <TableHead className="sticky top-0 z-10 w-[170px] bg-muted/95">Items</TableHead>
            <TableHead className="sticky top-0 z-10 w-[240px] bg-muted/95">Shipping Address</TableHead>
            <TableHead className="sticky top-0 z-10 w-[110px] bg-muted/95 text-right">Amount</TableHead>
            <TableHead className="sticky top-0 z-10 w-[140px] bg-muted/95">Payment</TableHead>
            <TableHead className="sticky top-0 z-10 w-[130px] bg-muted/95">Status</TableHead>
            <TableHead className="sticky top-0 z-10 w-[190px] bg-muted/95">Ship Status</TableHead>
            <TableHead className="sticky top-0 z-10 w-[120px] bg-muted/95">Created</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {orders.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={9}
                className="py-10 text-center text-slate-400"
              >
                No orders found.
              </TableCell>
            </TableRow>
          )}

          {orders.map((o) => (
            <TableRow
              key={o.id}
              onClick={() => onOrderClick(o)}
              className="cursor-pointer transition-colors hover:bg-muted/40"
            >
              <TableCell className="whitespace-normal break-words px-3 py-4 align-top">
                <div className="break-all text-sm font-medium text-foreground">
                  {o.orderNumber || `#${o.id}`}
                </div>

                <div className="mt-1 text-xs text-muted-foreground">
                  ID: {o.id}
                </div>
              </TableCell>

              <TableCell className="whitespace-normal break-words px-3 py-4 align-top">
                <div className="break-words text-sm font-medium text-foreground">
                  {o.user?.name || o.shippingFullName || "-"}
                </div>

                <div className="mt-1 break-all text-xs text-muted-foreground">
                  {o.user?.email || "-"}
                </div>

                <div className="mt-1 break-words text-xs text-muted-foreground">
                  {o.shippingMobile || "-"}
                </div>
              </TableCell>

              <TableCell className="whitespace-normal break-words px-3 py-4 align-top">
                <div className="text-sm font-medium text-foreground">
                  {o.items?.length || 0} item
                  {(o.items?.length || 0) !== 1 ? "s" : ""}
                </div>

                {o.items?.length > 0 && (
                  <div className="mt-1 line-clamp-3 break-words text-xs leading-5 text-muted-foreground">
                    {o.items[0].productName}

                    {o.items.length > 1 &&
                      ` + ${o.items.length - 1} more`}
                  </div>
                )}
              </TableCell>

              <TableCell className="whitespace-normal break-words px-3 py-4 align-top">
                <div className="break-words text-sm leading-5">
                  <div className="font-medium text-foreground">
                    {o.shippingFullName || "-"}
                  </div>

                  <div className="mt-1 break-words text-xs text-muted-foreground">
                    {o.shippingMobile || "-"}
                  </div>

                  <div className="mt-2 break-words text-xs text-foreground/80">
                    {o.shippingAddressLine1 || "-"}
                  </div>

                  {o.shippingAddressLine2 && (
                    <div className="break-words text-xs text-foreground/80">
                      {o.shippingAddressLine2}
                    </div>
                  )}

                  {o.shippingLandmark && (
                    <div className="break-words text-xs text-muted-foreground">
                      Landmark: {o.shippingLandmark}
                    </div>
                  )}

                  <div className="break-words text-xs text-foreground/80">
                    {[o.shippingCity, o.shippingState]
                      .filter(Boolean)
                      .join(", ")}
                  </div>

                  <div className="break-words text-xs text-foreground/80">
                    {[o.shippingCountry, o.shippingPincode]
                      .filter(Boolean)
                      .join(" - ")}
                  </div>

                  {o.shippingAddressType && (
                    <Badge
                      variant="outline"
                      className="mt-2 max-w-full break-words text-[10px]"
                    >
                      {o.shippingAddressType}
                    </Badge>
                  )}
                </div>
              </TableCell>

              <TableCell className="whitespace-normal px-3 py-4 text-right align-top">
                <div className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
                  {formatAmount(o.totalAmount)}
                </div>

                {Number(o.discountAmount) > 0 && (
                  <div className="mt-1 whitespace-nowrap text-xs text-green-700">
                    -{formatAmount(o.discountAmount)}
                  </div>
                )}
              </TableCell>

              <TableCell className="whitespace-normal px-3 py-4 align-top">
                <Badge
                  variant="outline"
                  className={`${badgeClassName} ${paymentColors[o.paymentStatus] || "border-border bg-muted text-muted-foreground"}`}
                >
                  {(o.paymentStatus || "-").replaceAll("_", " ").toUpperCase()}
                </Badge>

                <div className="mt-1 break-words text-xs text-muted-foreground">
                  {o.paymentMethod || "-"}
                </div>
              </TableCell>

              <TableCell className="whitespace-normal px-3 py-4 align-top">
                <Badge
                  variant="outline"
                  className={`${badgeClassName} ${statusColors[o.displayStage] || "border-border bg-muted text-muted-foreground"}`}
                >
                  {(o.displayStage || "-").replaceAll("_", " ").toUpperCase()}
                </Badge>
              </TableCell>

              <TableCell className="whitespace-normal px-3 py-4 align-top">
                {renderShipmentActions(o)}
              </TableCell>

              <TableCell className="whitespace-nowrap px-3 py-4 text-sm text-muted-foreground align-top">
                {formatDate(o.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </div>

      <Dialog
        open={courierDialogOpen}
        onOpenChange={handleCloseCourierDialog}
      >
        <DialogContent className="sm:max-w-[640px]">
          <DialogHeader>
            <DialogTitle>Select Courier</DialogTitle>

            <DialogDescription>
              Shiprocket couriers for{" "}
              <span className="font-medium text-slate-900">
                {selectedOrder?.orderNumber || `#${selectedOrder?.id}`}
              </span>
            </DialogDescription>
          </DialogHeader>

          {courierInfo && (
            <div className="grid grid-cols-2 gap-2 rounded-lg border bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-4">
              <div>
                <p className="text-slate-400">From → To</p>
                <p className="font-medium text-slate-900">
                  {courierInfo.pickupPincode} → {courierInfo.deliveryPincode}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Payment</p>
                <p className="font-medium text-slate-900">{courierInfo.paymentMode}</p>
              </div>
              <div>
                <p className="text-slate-400">{courierInfo.paymentMode === "COD" ? "COD to collect" : "Order value"}</p>
                <p className="font-medium text-slate-900">
                  {courierInfo.paymentMode === "COD"
                    ? formatAmount(courierInfo.codAmount)
                    : formatAmount(selectedOrder?.totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Package</p>
                <p className="font-medium text-slate-900">
                  {courierInfo.package?.weight} kg
                </p>
              </div>
            </div>
          )}

          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {(courierInfo?.couriers || []).map((c) => {
              const isSelected = selectedCourier?.courierId === c.courierId;

              return (
                <div
                  key={c.courierId}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedCourier(c);
                  }}
                  className={`cursor-pointer rounded-lg border p-3 transition ${
                    isSelected
                      ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                      : "border-slate-200 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-900">{c.name}</span>
                        {c.recommended && (
                          <Badge className="bg-emerald-600 text-[10px] text-white">Recommended</Badge>
                        )}
                        {c.isSurface && (
                          <Badge variant="outline" className="text-[10px]">Surface</Badge>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        {(c.estimatedDays || c.etd) && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {c.estimatedDays ? `${c.estimatedDays} days` : ""}
                            {c.etd ? ` · by ${c.etd}` : ""}
                          </span>
                        )}
                        {c.rating != null && (
                          <span className="flex items-center gap-1">
                            <Star className="h-3 w-3" />
                            {c.rating}
                          </span>
                        )}
                        {c.codCharges > 0 && <span>COD fee {formatAmount(c.codCharges)}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-base font-semibold text-slate-900">
                        {formatAmount(c.rate)}
                      </span>
                      <div
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          isSelected ? "border-blue-600 bg-blue-600" : "border-slate-300 bg-white"
                        }`}
                      >
                        {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleCloseCourierDialog(false)}
              disabled={partnerLoading}
            >
              Cancel
            </Button>

            <Button
              type="button"
              disabled={!selectedCourier || partnerLoading}
              onClick={handleConfirmDeliveryPartner}
            >
              Continue
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            closeConfirmDialog();
          }
        }}
      >
        <DialogContent className="overflow-hidden p-0 sm:max-w-[440px]">
          {confirmAction === "cancel" ? (
            <>
              <div className="border-b bg-red-50 px-6 py-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-100">
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                  </div>

                  <div>
                    <DialogTitle className="text-lg font-semibold text-slate-900">
                      Cancel Shipment?
                    </DialogTitle>

                    <DialogDescription className="mt-1 text-sm text-slate-600">
                      Are you sure you want to cancel this
                      shipment?
                    </DialogDescription>
                  </div>
                </div>
              </div>

              <div className="px-6 py-5">
                <div className="rounded-lg border bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-slate-500">
                      Order
                    </span>

                    <span className="text-sm font-semibold text-slate-900">
                      {confirmOrder?.orderNumber ||
                        `#${confirmOrder?.id}`}
                    </span>
                  </div>

                  {confirmOrder?.courierName && (
                    <div className="mt-3 flex items-center justify-between gap-4">
                      <span className="text-sm text-slate-500">
                        Courier
                      </span>

                      <span className="text-sm font-medium text-slate-900">
                        {confirmOrder.courierName}
                      </span>
                    </div>
                  )}

                  {confirmOrder?.awbCode && (
                    <div className="mt-3 flex items-center justify-between gap-4">
                      <span className="text-sm text-slate-500">
                        AWB
                      </span>

                      <span className="font-mono text-sm font-medium text-slate-900">
                        {confirmOrder.awbCode}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                  <div className="flex gap-2">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />

                    <p className="text-xs leading-5 text-red-700">
                      Once the shipment is cancelled, this
                      action cannot be undone from the admin
                      panel.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t bg-white px-6 py-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeConfirmDialog}
                  disabled={loading}
                >
                  Keep Shipment
                </Button>

                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleCancelShipment}
                  disabled={loading}
                >
                  {loading ? (
                    "Cancelling..."
                  ) : (
                    <>
                      <XCircle className="mr-2 h-4 w-4" />
                      Cancel Shipment
                    </>
                  )}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="border-b bg-green-50 px-6 py-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                  </div>

                  <div>
                    <DialogTitle className="text-lg font-semibold text-slate-900">
                      Confirm Shipment
                    </DialogTitle>

                    <DialogDescription className="mt-1 text-sm text-slate-600">
                      Review the shipment details before
                      creating the shipment.
                    </DialogDescription>
                  </div>
                </div>
              </div>

              <div className="px-6 py-5">
                <div className="rounded-xl border bg-slate-50 p-4">
                  <div className="mb-4 flex items-center gap-2">
                    <Truck className="h-4 w-4 text-slate-600" />

                    <h3 className="text-sm font-semibold text-slate-900">
                      Shipment Summary
                    </h3>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-slate-500">
                        Order
                      </span>

                      <span className="text-sm font-semibold text-slate-900">
                        {selectedOrder?.orderNumber ||
                          `#${selectedOrder?.id}`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-slate-500">
                        Courier Partner
                      </span>

                      <span className="text-sm font-semibold text-slate-900">
                        {selectedCourier?.name}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-slate-500">
                        Shipping Charge
                      </span>

                      <span className="text-sm font-semibold text-slate-900">
                        {formatAmount(selectedCourier?.rate)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-slate-500">
                        Expected Delivery
                      </span>

                      <span className="text-sm font-medium text-slate-900">
                        {selectedCourier?.etd ||
                          (selectedCourier?.estimatedDays ? `${selectedCourier.estimatedDays} days` : "-")}
                      </span>
                    </div>

                    <Separator />

                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm text-slate-500">
                        Payment Mode
                      </span>

                      <Badge variant="outline">
                        {courierInfo?.paymentMode}
                      </Badge>
                    </div>

                    {courierInfo?.paymentMode === "COD" && (
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-sm text-slate-500">
                          COD to collect
                        </span>

                        <span className="text-sm font-semibold text-slate-900">
                          {formatAmount(courierInfo?.codAmount)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
                  <div className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />

                    <p className="text-xs leading-5 text-green-700">
                      Creates the order on Shiprocket, assigns the
                      AWB, schedules pickup and generates the label,
                      manifest and invoice.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t bg-white px-6 py-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeConfirmDialog}
                  disabled={partnerLoading}
                >
                  Go Back
                </Button>

                <Button
                  type="button"
                  onClick={createShipment}
                  disabled={partnerLoading}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {partnerLoading ? (
                    "Creating..."
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Confirm & Create
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={shipmentDetailsOpen}
        onOpenChange={(open) => {
          setShipmentDetailsOpen(open);

          if (!open) {
            setShipmentDetails(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[750px]">
          <DialogHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <DialogTitle className="flex items-center gap-2 text-xl">
                  <Package className="h-5 w-5" />
                  Shipment Details
                </DialogTitle>

                <DialogDescription className="mt-1">
                  Shipment information for{" "}
                  <span className="font-medium text-slate-900">
                    {shipmentDetails?.orderNumber || "-"}
                  </span>
                </DialogDescription>
              </div>

              {shipmentDetails?.shipmentStatus && (
                <Badge
                  variant="outline"
                  className={
                    shipmentDetails.shipmentStatus === "cancelled"
                      ? "border-red-200 bg-red-100 text-red-700"
                      : "border-green-200 bg-green-100 text-green-700"
                  }
                >
                  {shipmentDetails.shipmentStatus}
                </Badge>
              )}
            </div>
          </DialogHeader>

          {shipmentDetails && (
            <div className="space-y-6 pt-2">
              <div className="rounded-xl border bg-slate-50 p-4">
                <div className="mb-4 flex items-center gap-2">
                  <Truck className="h-4 w-4 text-slate-600" />

                  <h3 className="text-sm font-semibold text-slate-900">
                    Shipment Information
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      Courier Partner
                    </p>

                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {shipmentDetails.courierName || "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      AWB Number
                    </p>

                    <p className="mt-1 font-mono text-sm font-medium text-slate-900">
                      {shipmentDetails.awbCode || "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Shiprocket Order ID
                    </p>

                    <p className="mt-1 break-all font-mono text-sm text-slate-900">
                      {shipmentDetails.shiprocketOrderId || "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Shiprocket Shipment ID
                    </p>

                    <p className="mt-1 break-all font-mono text-sm text-slate-900">
                      {shipmentDetails.shiprocketShipmentId || "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Shipping Charge
                    </p>

                    <p className="mt-1 text-sm text-slate-900">
                      {shipmentDetails.shippingCharge != null
                        ? formatAmount(shipmentDetails.shippingCharge)
                        : "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Pickup
                    </p>

                    <p className="mt-1 text-sm text-slate-900">
                      {shipmentDetails.pickupScheduledAt
                        ? formatDateTime(shipmentDetails.pickupScheduledAt)
                        : "Not scheduled"}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-slate-400" />

                      <p className="text-xs text-slate-500">
                        Created
                      </p>
                    </div>

                    <p className="mt-1 text-sm text-slate-900">
                      {formatDateTime(shipmentDetails.createdAt)}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-slate-400" />

                      <p className="text-xs text-slate-500">
                        Last Updated
                      </p>
                    </div>

                    <p className="mt-1 text-sm text-slate-900">
                      {formatDateTime(shipmentDetails.updatedAt)}
                    </p>
                  </div>
                </div>

                {shipmentDetails.shipmentError && shipmentDetails.shipmentStatus !== "cancelled" && (
                  <div className="mt-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{shipmentDetails.shipmentError}</span>
                  </div>
                )}

                {shipmentDetails.shipmentStatus === "cancelled" && canProcessOrders ? (
                  <div className="mt-4 border-t pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleResetShipment}
                      disabled={stepLoading === "reset"}
                    >
                      {stepLoading === "reset" ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="mr-2 h-4 w-4" />
                      )}
                      Ship Again
                    </Button>
                  </div>
                ) : (
                  shipmentDetails.awbCode && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                      {canProcessOrders && [
                        ["label", "labelUrl", "Label"],
                        ["manifest", "manifestUrl", "Manifest"],
                        ["invoice", "invoiceUrl", "Invoice"],
                      ].map(([step, field, label]) => (
                        <Button
                          key={step}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openDocument(step, field)}
                          disabled={Boolean(stepLoading)}
                        >
                          {stepLoading === step ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <FileText className="mr-2 h-4 w-4" />
                          )}
                          {shipmentDetails[field] ? label : `Generate ${label}`}
                          {shipmentDetails[field] && <Download className="ml-2 h-3.5 w-3.5" />}
                        </Button>
                      ))}

                      {canProcessOrders && !shipmentDetails.pickupScheduledAt && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => runStep("pickup")}
                          disabled={Boolean(stepLoading)}
                        >
                          {stepLoading === "pickup" ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Truck className="mr-2 h-4 w-4" />
                          )}
                          Schedule Pickup
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={loadTracking}
                        disabled={trackingLoading}
                      >
                        {trackingLoading ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <MapPin className="mr-2 h-4 w-4" />
                        )}
                        Track
                      </Button>

                      {shipmentDetails.trackingUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => window.open(shipmentDetails.trackingUrl, "_blank", "noopener,noreferrer")}
                        >
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Tracking page
                        </Button>
                      )}
                    </div>
                  )
                )}

                {tracking && (
                  <div className="mt-4 border-t pt-4">
                    {tracking.empty || !tracking.activities?.length ? (
                      <p className="text-sm text-slate-500">No tracking updates yet.</p>
                    ) : (
                      <>
                        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                          <span className="font-medium text-slate-900">
                            {tracking.statusLabel || tracking.status}
                          </span>
                          {tracking.expectedDelivery && (
                            <span className="text-slate-500">
                              Expected: {tracking.expectedDelivery}
                            </span>
                          )}
                        </div>
                        <ol className="max-h-64 space-y-3 overflow-y-auto border-l pl-4">
                          {tracking.activities.map((a, i) => (
                            <li key={`${a.date}-${i}`} className="relative">
                              <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-slate-400" />
                              <p className="text-sm text-slate-900">{a.activity}</p>
                              <p className="text-xs text-slate-500">
                                {[a.location, a.date].filter(Boolean).join(" · ")}
                              </p>
                            </li>
                          ))}
                        </ol>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-4 flex items-center gap-2">
                  <User className="h-4 w-4 text-slate-600" />

                  <h3 className="text-sm font-semibold text-slate-900">
                    Customer Details
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 rounded-xl border p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      Customer Name
                    </p>

                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {shipmentDetails.user?.name ||
                        shipmentDetails.shippingFullName ||
                        "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Customer ID
                    </p>

                    <p className="mt-1 text-sm text-slate-900">
                      {shipmentDetails.userId || "-"}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />

                      <p className="text-xs text-slate-500">
                        Email
                      </p>
                    </div>

                    <p className="mt-1 break-all text-sm text-slate-900">
                      {shipmentDetails.user?.email ||
                        shipmentDetails.address?.email ||
                        "-"}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />

                      <p className="text-xs text-slate-500">
                        Mobile
                      </p>
                    </div>

                    <p className="mt-1 text-sm text-slate-900">
                      {shipmentDetails.shippingMobile ||
                        shipmentDetails.address?.mobile ||
                        "-"}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-4 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-600" />

                  <h3 className="text-sm font-semibold text-slate-900">
                    Shipping Address
                  </h3>
                </div>

                <div className="rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {shipmentDetails.shippingFullName ||
                          shipmentDetails.address?.fullName ||
                          "-"}
                      </p>

                      <p className="mt-1 text-sm text-slate-600">
                        {shipmentDetails.shippingMobile ||
                          shipmentDetails.address?.mobile ||
                          "-"}
                      </p>
                    </div>

                    {shipmentDetails.shippingAddressType && (
                      <Badge
                        variant="outline"
                        className="text-xs"
                      >
                        {shipmentDetails.shippingAddressType}
                      </Badge>
                    )}
                  </div>

                  <div className="mt-3 space-y-1 text-sm text-slate-600">
                    {shipmentDetails.shippingAddressLine1 && (
                      <p>
                        {shipmentDetails.shippingAddressLine1}
                      </p>
                    )}

                    {shipmentDetails.shippingAddressLine2 && (
                      <p>
                        {shipmentDetails.shippingAddressLine2}
                      </p>
                    )}

                    {shipmentDetails.shippingLandmark && (
                      <p>
                        Landmark:{" "}
                        {shipmentDetails.shippingLandmark}
                      </p>
                    )}

                    <p>
                      {[
                        shipmentDetails.shippingCity,
                        shipmentDetails.shippingState,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>

                    <p>
                      {[
                        shipmentDetails.shippingCountry,
                        shipmentDetails.shippingPincode,
                      ]
                        .filter(Boolean)
                        .join(" - ")}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-4 flex items-center gap-2">
                  <Package className="h-4 w-4 text-slate-600" />

                  <h3 className="text-sm font-semibold text-slate-900">
                    Order Items
                  </h3>
                </div>

                <div className="overflow-hidden rounded-xl border">
                  {shipmentDetails.items?.length > 0 ? (
                    <div className="divide-y">
                      {shipmentDetails.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-4 p-4"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {item.productName || "-"}
                            </p>

                            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                              {item.flavour && (
                                <span>
                                  Flavour: {item.flavour}
                                </span>
                              )}

                              {item.size && (
                                <span>
                                  Size: {item.size}
                                </span>
                              )}

                              <span>
                                Qty: {item.quantity || 0}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="text-sm font-semibold text-slate-900">
                              {formatAmount(item.priceAtPurchase)}
                            </p>

                            <p className="text-xs text-slate-400">
                              per item
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 text-center text-sm text-slate-500">
                      No items found.
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-4 flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-slate-600" />

                  <h3 className="text-sm font-semibold text-slate-900">
                    Order & Payment
                  </h3>
                </div>

                <div className="rounded-xl border p-4">
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div>
                      <p className="text-xs text-slate-500">
                        Order Number
                      </p>

                      <p className="mt-1 break-all text-sm font-medium text-slate-900">
                        {shipmentDetails.orderNumber || "-"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Payment Method
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {shipmentDetails.paymentMethod || "-"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Payment Status
                      </p>

                      <Badge
                        variant="outline"
                        className={`mt-1 ${
                          paymentColors[
                            shipmentDetails.paymentStatus
                          ] ||
                          "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {shipmentDetails.paymentStatus || "-"}
                      </Badge>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Order Status
                      </p>

                      <Badge
                        variant="outline"
                        className={`mt-1 ${
                          statusColors[
                            shipmentDetails.displayStage
                          ] ||
                          "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {shipmentDetails.displayStage || "-"}
                      </Badge>
                    </div>
                  </div>

                  <Separator className="my-4" />

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">
                        Subtotal
                      </span>

                      <span className="font-medium">
                        {formatAmount(
                          shipmentDetails.subtotal
                        )}
                      </span>
                    </div>

                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">
                        Shipping
                      </span>

                      <span className="font-medium">
                        {formatAmount(
                          shipmentDetails.shippingCost
                        )}
                      </span>
                    </div>

                    {Number(
                      shipmentDetails.discountAmount
                    ) > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">
                          Discount
                        </span>

                        <span className="font-medium text-green-600">
                          -
                          {formatAmount(
                            shipmentDetails.discountAmount
                          )}
                        </span>
                      </div>
                    )}

                    {shipmentDetails.couponCode && (
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">
                          Coupon
                        </span>

                        <span className="font-medium text-slate-900">
                          {shipmentDetails.couponCode}
                        </span>
                      </div>
                    )}

                    <Separator />

                    <div className="flex justify-between pt-1">
                      <span className="font-semibold text-slate-900">
                        Total Amount
                      </span>

                      <span className="text-lg font-bold text-slate-900">
                        {formatAmount(
                          shipmentDetails.totalAmount
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {(shipmentDetails.payuTxnId ||
                shipmentDetails.payuPaymentId ||
                shipmentDetails.razorpayPaymentId) && (
                <div className="rounded-xl border bg-slate-50 p-4">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">
                    Payment Reference
                  </h3>

                  <div className="space-y-3 text-xs">
                    {[
                      ["PayU Transaction ID", shipmentDetails.payuTxnId],
                      ["PayU Payment ID", shipmentDetails.payuPaymentId],
                      ["PayU Refund Request ID", shipmentDetails.payuRefundId],
                      // Purane (Razorpay wale) orders
                      ["Razorpay Payment ID", shipmentDetails.razorpayPaymentId],
                    ]
                      .filter(([, value]) => value)
                      .map(([label, value]) => (
                        <div key={label} className="flex flex-col gap-1 sm:flex-row sm:justify-between">
                          <span className="text-slate-500">{label}</span>

                          <span className="break-all font-mono text-slate-700">
                            {value}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setShipmentDetailsOpen(false)
                  }
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}