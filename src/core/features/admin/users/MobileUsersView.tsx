"use client";

import { useState } from "react";

import { isNullOrUndefined, isString } from "@sindresorhus/is";
import { UserCheck2Icon, UserRound, UsersIcon, UserX2Icon } from "lucide-react";

import { ModalDrawer } from "@/core/components/custom/modal-drawer/ModalDrawer";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/core/components/ui/avatar";
import { Badge } from "@/core/components/ui/badge";
import { Button } from "@/core/components/ui/button";
import { Card, CardContent } from "@/core/components/ui/card";
import { type UserResponse } from "@/core/contracts/user";
import { MobileListSkeleton } from "@/core/features/admin/shared/mobile/MobileListSkeleton";
import { MobilePagination } from "@/core/features/admin/shared/mobile/MobilePagination";
import { SearchInput } from "@/core/features/admin/shared/SearchInput";
import { useDebounce } from "@/core/hooks/useDebounce";
import { usePaginationQuery } from "@/core/hooks/usePaginationQuery";
import {
  useActivateUser,
  useUsers,
} from "@/core/services/domains/users/users-queries";
import { formatPhone, isFile, toPersianNum } from "@/core/utils/helpers";
import { formatAnyDate } from "@/core/utils/jalali";

function MobileUserAvatar({ user }: { user: UserResponse }) {
  const fullName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();

  if (isFile(user.avatar) || isNullOrUndefined(user.avatar) || !user.avatar) {
    return (
      <div className="bg-muted text-muted-foreground flex size-11 shrink-0 items-center justify-center rounded-full">
        <UserRound className="size-5" aria-hidden="true" />
      </div>
    );
  }

  return (
    <Avatar size="lg">
      {isString(user.avatar) && (
        <AvatarImage src={user.avatar} alt={fullName || user.email} />
      )}
      <AvatarFallback>
        <UserRound className="size-5" aria-hidden="true" />
      </AvatarFallback>
    </Avatar>
  );
}

function MobileUserCard({
  user,
  onToggleStatus,
  isPending,
}: {
  user: UserResponse;
  onToggleStatus: (user: UserResponse) => void;
  isPending: boolean;
}) {
  const fullName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  const formattedPhone = formatPhone(user.phoneNumber);
  const phoneDisplay = formattedPhone
    ? toPersianNum(formattedPhone, false)
    : "—";
  const createdDisplay = user.createdAt
    ? (formatAnyDate(user.createdAt) ?? "—")
    : "—";
  const lastLoginDisplay = user.lastLogin
    ? (formatAnyDate(user.lastLogin) ?? "—")
    : "—";

  const isActive = Boolean(user.isActive);

  return (
    <Card className="rounded-2xl shadow-xs">
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <MobileUserAvatar user={user} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="font-vazir-bold text-foreground truncate text-sm">
                {fullName || "نام ثبت نشده"}
              </span>
              <span className="text-muted-foreground truncate text-xs">
                {user.email}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge variant={isActive ? "secondary" : "destructive"}>
              {isActive ? "فعال" : "غیرفعال"}
            </Badge>
            <Badge variant={user.isSuperuser ? "default" : "outline"}>
              {user.isSuperuser ? "مدیر" : "مشتری"}
            </Badge>
          </div>
        </div>

        <div className="bg-muted/50 grid grid-cols-1 gap-1.5 rounded-xl px-3 py-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">شماره تماس:</span>
            <span className="text-foreground font-medium" dir="ltr">
              {phoneDisplay}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">تاریخ ثبت‌نام:</span>
            <span className="text-foreground">{createdDisplay}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">آخرین ورود:</span>
            <span className="text-foreground">{lastLoginDisplay}</span>
          </div>
        </div>

        <Button
          type="button"
          variant={isActive ? "destructive" : "secondary"}
          disabled={isPending || user.isSuperuser}
          onClick={() => onToggleStatus(user)}
          className="min-h-11 w-full"
        >
          {isActive ? (
            <>
              <UserX2Icon className="size-4" aria-hidden="true" />
              <span>مسدود کردن</span>
            </>
          ) : (
            <>
              <UserCheck2Icon className="size-4" aria-hidden="true" />
              <span>فعال کردن</span>
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

/**
 * Mobile-first card list view for user management.
 */
export function MobileUsersView() {
  const activate = useActivateUser();

  const [searchInput, setSearchInput] = useState("");
  const [confirmUser, setConfirmUser] = useState<UserResponse | null>(null);
  const search = useDebounce(searchInput.trim(), 300);

  const { page, size, setPagination } = usePaginationQuery({
    defaultSize: 3,
    resetDeps: [search],
  });

  const { data, isPending } = useUsers({
    page,
    pageSize: size,
    search: search || undefined,
  });

  const users = data?.data.results ?? [];
  const targetIsActive = Boolean(confirmUser?.isActive);

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-vazir-bold text-foreground text-base">
            مدیریت کاربران
          </h1>
          <p className="text-muted-foreground text-xs">
            لیست کاربران به همراه وضعیت دسترسی. کاربران متخلف را می‌توانید مسدود
            یا دوباره فعال کنید.
          </p>
        </div>

        <SearchInput
          value={searchInput}
          onChange={setSearchInput}
          placeholder="جستجو با ایمیل یا نام..."
        />
      </div>

      {isPending ? (
        <MobileListSkeleton showHeader={false} />
      ) : users.length === 0 ? (
        <Card className="rounded-2xl shadow-xs">
          <CardContent className="flex flex-col items-center gap-3 px-4 py-8 text-center">
            <UsersIcon
              className="text-muted-foreground size-10"
              aria-hidden="true"
            />
            <p className="text-muted-foreground text-sm">
              {search
                ? "کاربری با این مشخصات پیدا نشد."
                : "کاربری برای نمایش وجود ندارد."}
            </p>
            {search && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setSearchInput("")}
                className="min-h-11 w-full"
              >
                پاک کردن جستجو
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {users.map((user, idx) => (
            <MobileUserCard
              key={user.id ?? user.email ?? idx}
              user={user}
              isPending={activate.isPending}
              onToggleStatus={setConfirmUser}
            />
          ))}
        </div>
      )}

      <MobilePagination
        page={page}
        pageCount={data?.data.totalPages}
        rowCount={data?.data.count}
        onPageChange={(nextPage) => setPagination({ page: nextPage })}
      />

      <ModalDrawer
        open={confirmUser !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmUser(null);
        }}
        title={targetIsActive ? "مسدود کردن کاربر" : "فعال کردن کاربر"}
        description={
          confirmUser ? (
            targetIsActive ? (
              <>
                آیا از مسدود کردن کاربر <strong>{confirmUser.email}</strong>{" "}
                مطمئن هستید؟
                <br />
                تمامی اطلاعات این کاربر دست‌نخورده باقی می‌ماند.
              </>
            ) : (
              <>
                آیا از فعال کردن کاربر <strong>{confirmUser.email}</strong>{" "}
                مطمئن هستید؟
              </>
            )
          ) : undefined
        }
        showClose={!activate.isPending}
        confirmText={targetIsActive ? "مسدود کن" : "فعال کن"}
        cancelText="انصراف"
        confirmVariant={targetIsActive ? "destructive" : "default"}
        confirmLoading={activate.isPending}
        onConfirm={async () => {
          if (!confirmUser?.id || isNullOrUndefined(confirmUser.isActive)) {
            return;
          }
          await activate.mutateAsync({
            id: confirmUser.id,
            isActive: !confirmUser.isActive,
          });
        }}
        onCancel={() => setConfirmUser(null)}
      >
        <div className="sr-only">
          {targetIsActive ? "مسدود کردن کاربر" : "فعال کردن کاربر"}
        </div>
      </ModalDrawer>
    </div>
  );
}
