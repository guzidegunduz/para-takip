import { redirect } from "next/navigation";
import { Suspense } from "react";

import { CsvPreview } from "@/components/csv-preview";
import { createClient } from "@/lib/supabase/server";

async function ImportContent() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: accounts } = await supabase
    .from("accounts")
    .select("id, name, currency")
    .order("created_at", { ascending: true });

  return <CsvPreview accounts={accounts ?? []} />;
}

export default function ImportPage() {
  return (
    <Suspense
      fallback={
        <p className="p-5 text-sm text-muted-foreground">
          Ekstre ekranı yükleniyor...
        </p>
      }
    >
      <ImportContent />
    </Suspense>
  );
}