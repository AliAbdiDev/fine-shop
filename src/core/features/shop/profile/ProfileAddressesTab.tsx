"use client";

import * as React from "react";

import { cn } from "cn";
import {
  Building2,
  CheckCircle2,
  Edit2,
  Home,
  MapPin,
  Phone,
  Plus,
  Trash2,
  User as UserIcon,
} from "lucide-react";

import { ModalDrawer } from "@/core/components/custom/modal-drawer/ModalDrawer";
import { notify } from "@/core/components/custom/notify";
import {
  FieldGroup,
  Form,
  FormField,
  FormSubmit,
  normalizeNumerals,
} from "@/core/components/custom/SmartForm";
import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/core/components/ui/card";
import { Checkbox } from "@/core/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/core/components/ui/dialog";
import { Input } from "@/core/components/ui/input";
import { Textarea } from "@/core/components/ui/textarea";
import {
  addressSchema,
  type AddressTypeSchema,
} from "@/core/contracts/address";
import { formatPhone } from "@/core/utils/helpers";

/**
 * Address entity interface representing buyer delivery locations.
 */
export interface UserAddress {
  id: string;
  title: string;
  recipientName: string;
  phone: string;
  province: string;
  city: string;
  postalCode: string;
  addressDetail: string;
  isDefault: boolean;
}

/**
 * Initial sample addresses tailored for Iranian users.
 */
const INITIAL_ADDRESSES: UserAddress[] = [
  {
    id: "addr-1",
    title: "منزل",
    recipientName: "سارا احمدی",
    phone: "09123456789",
    province: "تهران",
    city: "تهران",
    postalCode: "1939543211",
    addressDetail:
      "خیابان ولیعصر، بالاتر از پارک ساعی، کوچه ساعی یکم، پلاک ۱۲، طبقه ۳، واحد ۶",
    isDefault: true,
  },
  {
    id: "addr-2",
    title: "محل کار",
    recipientName: "سارا احمدی",
    phone: "09198765432",
    province: "تهران",
    city: "تهران",
    postalCode: "1417614411",
    addressDetail:
      "میدان انقلاب، خیابان کارگر شمالی، خیابان فرصت شیرازی، ساختمان پیام، پلاک ۵، طبقه ۴",
    isDefault: false,
  },
];

const DEFAULT_FORM_VALUES: AddressTypeSchema = {
  title: "",
  recipientName: "",
  phone: "",
  province: "",
  city: "",
  postalCode: "",
  addressDetail: "",
  isDefault: false,
};

/**
 * ProfileAddressesTab component manages buyer delivery addresses.
 */
export function ProfileAddressesTab() {
  const [addresses, setAddresses] =
    React.useState<UserAddress[]>(INITIAL_ADDRESSES);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingAddressId, setEditingAddressId] = React.useState<string | null>(
    null,
  );
  const [deletingAddressId, setDeletingAddressId] = React.useState<
    string | null
  >(null);
  const [formDefaults, setFormDefaults] =
    React.useState<AddressTypeSchema>(DEFAULT_FORM_VALUES);

  // Reset form state when dialog opens for creation
  const handleOpenCreateDialog = () => {
    setEditingAddressId(null);
    setFormDefaults({
      ...DEFAULT_FORM_VALUES,
      // If there are no existing addresses, the new one should automatically be default
      isDefault: addresses.length === 0,
    });
    setDialogOpen(true);
  };

  // Populate form defaults with existing address details for editing
  const handleOpenEditDialog = (address: UserAddress) => {
    setEditingAddressId(address.id);
    setFormDefaults({
      title: address.title,
      recipientName: address.recipientName,
      phone: address.phone,
      province: address.province,
      city: address.city,
      postalCode: address.postalCode,
      addressDetail: address.addressDetail,
      isDefault: address.isDefault,
    });
    setDialogOpen(true);
  };

  // Handle saving new or updated address
  const handleSaveAddress = (values: AddressTypeSchema) => {
    if (editingAddressId) {
      // Editing existing address
      setAddresses((prev) =>
        prev.map((addr) => {
          if (addr.id === editingAddressId) {
            return {
              ...addr,
              ...values,
            };
          }
          // If edited address is marked default, unset default on other addresses
          if (values.isDefault) {
            return { ...addr, isDefault: false };
          }
          return addr;
        }),
      );
      notify.success("آدرس با موفقیت ویرایش شد");
    } else {
      // Adding new address
      const newAddress: UserAddress = {
        id: `addr-${Date.now()}`,
        ...values,
        // Make default if it's the first address or explicitly marked default
        isDefault: addresses.length === 0 ? true : values.isDefault,
      };

      setAddresses((prev) => {
        if (newAddress.isDefault) {
          return [...prev.map((a) => ({ ...a, isDefault: false })), newAddress];
        }
        return [...prev, newAddress];
      });

      notify.success("آدرس جدید با موفقیت اضافه شد");
    }

    setDialogOpen(false);
  };

  // Set address as primary/default
  const handleSetDefault = (id: string) => {
    setAddresses((prev) =>
      prev.map((addr) => ({
        ...addr,
        isDefault: addr.id === id,
      })),
    );
    notify.success("آدرس پیش‌فرض با موفقیت به‌روزرسانی شد");
  };

  // Remove address from list
  const handleDeleteAddress = () => {
    if (!deletingAddressId) return;

    setAddresses((prev) => {
      const remaining = prev.filter((addr) => addr.id !== deletingAddressId);
      const wasDefault = prev.find(
        (a) => a.id === deletingAddressId,
      )?.isDefault;

      // If removed address was default and there are remaining items, promote first item
      if (wasDefault && remaining.length > 0) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      return remaining;
    });

    setDeletingAddressId(null);
    notify.success("آدرس با موفقیت حذف شد");
  };

  return (
    <div className="space-y-6">
      {/* Header section with title and add action button */}
      <div className="flex flex-col gap-4 tablet-sm:flex-row tablet-sm:items-center tablet-sm:justify-between">
        <div>
          <h2 className="text-foreground font-vazir-bold text-lg tablet-sm:text-xl">
            آدرس‌های من
          </h2>
          <p className="text-muted-foreground text-xs tablet-sm:text-sm">
            مدیریت و ثبت نشانی‌های ارسال سفارش‌ها
          </p>
        </div>

        <Button
          onClick={handleOpenCreateDialog}
          className="gap-2 self-start tablet-sm:self-auto"
        >
          <Plus className="size-4" />
          <span>افزودن آدرس جدید</span>
        </Button>
      </div>

      {/* Empty State */}
      {addresses.length === 0 ? (
        <Card className="border-border bg-card/50 flex flex-col items-center justify-center py-12 text-center shadow-none">
          <div className="bg-primary/10 text-primary mb-4 flex size-16 items-center justify-center rounded-full">
            <MapPin className="size-8" />
          </div>
          <h3 className="text-foreground text-base font-semibold">
            هنوز آدرسی ثبت نکرده‌اید
          </h3>
          <p className="text-muted-foreground mt-1 max-w-sm text-xs tablet-sm:text-sm">
            برای ثبت سریع‌تر و آسان‌تر سفارش‌ها، می‌توانید نشانی‌های تحویل خود
            را در این بخش اضافه کنید.
          </p>
          <Button onClick={handleOpenCreateDialog} className="mt-6 gap-2">
            <Plus className="size-4" />
            <span>ثبت اولین آدرس</span>
          </Button>
        </Card>
      ) : (
        /* Address Cards Grid */
        <div className="grid grid-cols-1 gap-4 laptop:grid-cols-2">
          {addresses.map((address) => (
            <Card
              key={address.id}
              className={cn(
                "relative flex flex-col justify-between transition-all duration-200",
                address.isDefault
                  ? "border-primary/50 bg-primary/5 ring-primary/20 ring-1"
                  : "border-border hover:border-border/80 bg-card",
              )}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        address.isDefault
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {address.title === "منزل" ? (
                        <Home className="size-4" />
                      ) : (
                        <Building2 className="size-4" />
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-foreground text-sm font-semibold tablet-sm:text-base">
                        {address.title}
                      </CardTitle>
                      <p className="text-muted-foreground text-xs">
                        {address.province}، {address.city}
                      </p>
                    </div>
                  </div>

                  {address.isDefault && (
                    <Badge
                      variant="default"
                      className="bg-primary/90 gap-1 text-[11px] font-normal"
                    >
                      <CheckCircle2 className="size-3" />
                      <span>پیش‌فرض</span>
                    </Badge>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pb-3 text-xs tablet-sm:text-sm">
                {/* Full street address details */}
                <p className="text-foreground leading-relaxed">
                  {address.addressDetail}
                </p>

                {/* Recipient meta details */}
                <div className="border-border/60 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-2.5 text-xs">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <UserIcon className="size-3.5 shrink-0" />
                    <span>تحویل‌گیرنده:</span>
                    <strong className="text-foreground font-medium">
                      {address.recipientName}
                    </strong>
                  </span>

                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Phone className="size-3.5 shrink-0" />
                    <span dir="ltr">{address.phone}</span>
                  </span>

                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <span>کد پستی:</span>
                    <span dir="ltr" className="tracking-wider">
                      {address.postalCode}
                    </span>
                  </span>
                </div>
              </CardContent>

              <CardFooter className="border-border/60 flex items-center justify-between border-t pt-3">
                {/* Default address toggle action */}
                <div>
                  {!address.isDefault ? (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleSetDefault(address.id)}
                      className="text-muted-foreground hover:text-foreground text-xs"
                    >
                      انتخاب به عنوان پیش‌فرض
                    </Button>
                  ) : (
                    <span className="text-primary flex items-center gap-1 text-xs font-medium">
                      <CheckCircle2 className="size-3.5" />
                      <span>آدرس پیش‌فرض سفارش‌ها</span>
                    </span>
                  )}
                </div>

                {/* Edit & Delete Actions */}
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleOpenEditDialog(address)}
                    className="text-muted-foreground hover:text-foreground"
                    title="ویرایش آدرس"
                  >
                    <Edit2 className="size-3.5" />
                    <span className="sr-only">ویرایش</span>
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setDeletingAddressId(address.id)}
                    className="text-destructive/80 hover:text-destructive hover:bg-destructive/10"
                    title="حذف آدرس"
                  >
                    <Trash2 className="size-3.5" />
                    <span className="sr-only">حذف</span>
                  </Button>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Delete confirmation modal */}
      <ModalDrawer
        open={Boolean(deletingAddressId)}
        onOpenChange={(open) => !open && setDeletingAddressId(null)}
        size="md"
        showClose={false}
        title="حذف آدرس"
        description="آیا از حذف این آدرس اطمینان دارید؟ این عملیات قابل بازگشت نخواهد بود."
        confirmText="حذف آدرس"
        cancelText="انصراف"
        confirmVariant="destructive"
        onConfirm={handleDeleteAddress}
      />

      {/* Add / Edit Address Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto tablet-sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingAddressId ? "ویرایش آدرس" : "افزودن آدرس جدید"}
            </DialogTitle>
            <DialogDescription>
              اطلاعات نشانی تحویل سفارش را با دقت وارد فرمایید.
            </DialogDescription>
          </DialogHeader>

          <Form
            key={editingAddressId ?? (dialogOpen ? "create" : "closed")}
            schema={addressSchema}
            defaultValues={formDefaults}
            onSubmit={handleSaveAddress}
            className="pt-2"
          >
            <FieldGroup>
              <div className="grid grid-cols-1 gap-4 tablet-sm:grid-cols-2">
                <FormField
                  name="title"
                  label="عنوان آدرس"
                  className="tablet-sm:col-span-2"
                >
                  {({ field }) => (
                    <Input
                      {...field}
                      placeholder="مانند: منزل، محل کار، ویلا..."
                    />
                  )}
                </FormField>

                <FormField
                  name="recipientName"
                  label="نام و نام خانوادگی تحویل‌گیرنده"
                >
                  {({ field }) => (
                    <Input {...field} placeholder="مثال: علی محمدی" />
                  )}
                </FormField>

                <FormField
                  name="phone"
                  label="شماره تماس تحویل‌گیرنده"
                  normalize={formatPhone}
                >
                  {({ field }) => (
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                      dir="ltr"
                      type="tel"
                      className="text-right"
                    />
                  )}
                </FormField>

                <FormField name="province" label="استان">
                  {({ field }) => (
                    <Input {...field} placeholder="مثال: تهران" />
                  )}
                </FormField>

                <FormField name="city" label="شهر">
                  {({ field }) => (
                    <Input {...field} placeholder="مثال: تهران" />
                  )}
                </FormField>

                <FormField
                  name="postalCode"
                  label="کد پستی (۱۰ رقم)"
                  normalize={normalizeNumerals}
                  className="tablet-sm:col-span-2"
                >
                  {({ field }) => (
                    <Input
                      {...field}
                      placeholder="۱۰ رقم بدون خط تیره"
                      dir="ltr"
                      maxLength={10}
                      className="text-right tracking-widest"
                    />
                  )}
                </FormField>

                <FormField
                  name="addressDetail"
                  label="نشانی دقیق پستی"
                  className="tablet-sm:col-span-2"
                >
                  {({ field }) => (
                    <Textarea
                      {...field}
                      rows={3}
                      placeholder="خیابان اصلی، کوچه، پلاک، واحد..."
                    />
                  )}
                </FormField>

                <FormField
                  name="isDefault"
                  label="این آدرس به عنوان آدرس پیش‌فرض تحویل سفارش تنظیم شود."
                  orientation="horizontal"
                  className="pt-1 tablet-sm:col-span-2"
                >
                  {({ field }) => (
                    <Checkbox
                      id={field.id}
                      aria-invalid={field["aria-invalid"]}
                      aria-describedby={field["aria-describedby"]}
                      checked={Boolean(field.value)}
                      onCheckedChange={(checked) =>
                        field.onChange(Boolean(checked))
                      }
                    />
                  )}
                </FormField>
              </div>
            </FieldGroup>

            <DialogFooter className="mt-6 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                انصراف
              </Button>
              <FormSubmit>
                {editingAddressId ? "ذخیره تغییرات" : "افزودن آدرس"}
              </FormSubmit>
            </DialogFooter>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ProfileAddressesTab;
