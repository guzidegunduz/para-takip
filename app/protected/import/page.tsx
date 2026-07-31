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

  const [{ data: accounts }, { data: categories }] =
  await Promise.all([
    supabase
      .from("accounts")
      .select("id, name, currency")
      .order("created_at", { ascending: true }),

    supabase
      .from("categories")
      .select("id, name, direction, icon")
      .order("name", { ascending: true }),
  ]);

return (
  <CsvPreview
    accounts={accounts ?? []}
    categories={categories ?? []}
  />
);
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