"use client";

import { Trash2 } from "lucide-react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

export function DeleteAccountButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant="destructive"
      size="sm"
      disabled={pending}
      onClick={(event) => {
        const confirmed = window.confirm(
          "Bu hesabı silmek istediğine emin misin?",
        );

        if (!confirmed) {
          event.preventDefault();
        }
      }}
    >
      <Trash2 className="mr-2 h-4 w-4" />

      {pending ? "Siliniyor..." : "Hesabı sil"}
    </Button>
  );
}