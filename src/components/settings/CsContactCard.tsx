import React from "react";
import { Headphones, Save } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import type { CsContactSettings } from "@/types/settings";

interface CsContactCardProps {
  data: CsContactSettings;
  onChange: (patch: Partial<CsContactSettings>) => void;
  onSave: () => void;
  isSaving?: boolean;
}

export const CsContactCard: React.FC<CsContactCardProps> = ({
  data,
  onChange,
  onSave,
  isSaving = false,
}) => {
  return (
    <Card className="rounded-[20px] border border-[#FBCFE8]/60 shadow-xs bg-white flex flex-col justify-between overflow-hidden">
      <div>
        <CardHeader className="pb-3 border-b border-[#FBCFE8]/30 bg-[#FFF5FA]/30">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[10px] bg-pink-50 border border-[#FBCFE8] flex items-center justify-center shrink-0">
              <Headphones className="w-4 h-4 text-[#EC4899]" />
            </div>
            <div>
              <CardTitle className="text-[15px] font-bold text-[#18181B]">
                Kontak Admin / CS (Web Buyer)
              </CardTitle>
              <CardDescription className="text-[11px] text-[#71717A]">
                Link WhatsApp, ID LINE, atau email CS yang tampil di halaman Profil Web Buyer
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 space-y-3">
          <div>
            <Label className="text-xs font-semibold text-[#18181B] mb-1.5 block">
              Kontak CS (Link WA / Nomor / ID LINE)
            </Label>
            <Input
              type="text"
              value={data.csContact || ""}
              onChange={(e) => onChange({ csContact: e.target.value })}
              placeholder="Contoh: https://wa.me/6281234567890 atau @ceciz_cs"
              className="h-10 text-xs rounded-[10px] border-[#FBCFE8]/70 focus-visible:border-[#EC4899]"
            />
            <p className="text-[11px] text-[#71717A] mt-1">
              Otomatis tampil di tombol Hubungi CS pada halaman Profil Web Buyer.
            </p>
          </div>
        </CardContent>
      </div>

      <div className="p-4 pt-0 flex justify-end">
        <Button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          size="sm"
          className="h-8 px-3.5 rounded-[9px] bg-[#EC4899] hover:bg-[#DB2777] text-white font-semibold text-xs shadow-xs cursor-pointer"
        >
          <Save className="w-3.5 h-3.5 mr-1" />
          Save
        </Button>
      </div>
    </Card>
  );
};
