"use client";

import { useEffect, useRef, useState } from "react";

import { ModalDrawer } from "@/core/components/custom/modal-drawer/ModalDrawer";
import { notify } from "@/core/components/custom/notify";
import { SelectField } from "@/core/components/custom/SelectField";
import { Button } from "@/core/components/ui/button";
import { ScrollArea } from "@/core/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/core/components/ui/table";
import { useAttributes } from "@/core/services/domains/products/products-queries";
import { useProductAttributeSelector } from "@/core/states/productAttribute";
import { type ProductAttributes } from "@/core/types/entities.types";

function ModalAttribute({
  initAttributes,
}: {
  initAttributes?: ProductAttributes;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<string | null>(null);
  const [key, setKey] = useState<string | null>(null);

  const getAllAtts = useAttributes({ enabled: open });

  const init = useProductAttributeSelector.useInit();

  const attsData = getAllAtts.data?.data || [];
  const selectedAttrGroup = attsData.find((item) => item.key === key);
  const foundValuesByKey = selectedAttrGroup?.values || [];

  const isHydrat = useRef(false);

  useEffect(() => {
    if (isHydrat.current) return;
    if (initAttributes?.length) {
      init(initAttributes);
      isHydrat.current = true;
    }
  }, [initAttributes, init]);

  const atts = useProductAttributeSelector.useAtts();
  const removeAtt = useProductAttributeSelector.useRemoveAtt();
  const addAtt = useProductAttributeSelector.useAddAtt();

  return (
    <ModalDrawer
      onClose={() => {
        setValue(null);
        setKey(null);
      }}
      size="xl"
      trigger={<Button variant="secondary">ویژگی های محصول</Button>}
      description={
        <>
          {" "}
          پس از افزودن ویژگی ها برای ذخیره سازی آنها از پنجره خارج شوید و دکمه{" "}
          <span className="font-vazir-bold text-nowrap">ذخیره محصول</span> را
          کلیک کنید تا تغییرات شما ذخیره شود.
        </>
      }
      title="ویژگی های کالا"
      open={open}
      onOpenChange={setOpen}
    >
      <ScrollArea className="h-64 w-full py-4 lg:h-[60vh]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>نام ویژگی</TableHead>
              <TableHead>مقدار ویژگی</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>

          <TableBody>
            {atts.map((att) => (
              <TableRow key={att.key}>
                <TableCell>{att.label || att.key}</TableCell>
                <TableCell>
                  {att.values.map((v) => v.label).join("، ")}
                </TableCell>
                <TableCell className="w-20">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeAtt(att.key)}
                  >
                    حذف
                  </Button>
                </TableCell>
              </TableRow>
            ))}

            <TableRow>
              <TableCell>
                <SelectField
                  key={`key-select-${attsData.length}`}
                  onValueChange={(v: string) => {
                    setKey(v);
                    setValue(null);
                  }}
                  value={key ?? undefined}
                  options={attsData.map((att) => ({
                    value: att.key,
                    label: att.label || att.key,
                  }))}
                  isLoading={getAllAtts.isPending}
                />
              </TableCell>
              <TableCell>
                <SelectField
                  key={`value-select-${key ?? "empty"}`}
                  options={foundValuesByKey.map((foundAtt) => ({
                    value: foundAtt.value,
                    label: foundAtt.label,
                  }))}
                  onValueChange={(v: string) => setValue(v)}
                  isLoading={getAllAtts.isPending}
                  value={value ?? undefined}
                />
              </TableCell>
              <TableCell className="w-20">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const selectedValueObj = foundValuesByKey.find(
                      (item) => item.value === value,
                    );
                    const r = addAtt({
                      key,
                      label: selectedAttrGroup?.label ?? key,
                      values: selectedValueObj ? [selectedValueObj] : null,
                    });
                    if (r) notify.error(r.message);
                  }}
                >
                  افزودن
                </Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </ScrollArea>
    </ModalDrawer>
  );
}

export default ModalAttribute;
