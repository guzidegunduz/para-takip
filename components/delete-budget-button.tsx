"use client";

import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";

export function DeleteBudgetButton() {
  return (
    <Button
      type="submit"
      variant="outline"
      size="sm"
      onClick={(event) => {
        const approved = window.confirm(
          "Bu aylık bütçeyi kaldırmak istediğinden emin misin?",
        );

        if (!approved) {
          event.preventDefault();
        }
      }}
    >
      <Trash2 className="mr-2 h-4 w-4" />
      Kaldır
    </Button>
  );
}