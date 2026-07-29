"use client";

import { Button } from "@/components/ui/button";

export function DeleteTransactionButton() {
  return (
    <Button
      type="submit"
      variant="outline"
      size="sm"
      onClick={(event) => {
        const approved = window.confirm(
          "Bu işlemi silmek istediğinden emin misin?",
        );

        if (!approved) {
          event.preventDefault();
        }
      }}
    >
      Sil
    </Button>
  );
}