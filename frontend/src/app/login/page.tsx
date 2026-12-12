import { CustomerAuthPanel } from "@/components/CustomerAuthPanel";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const sp = await searchParams;
  return (
    <div className="bg-lavender-50/50 py-14">
      <div className="snvora-container">
        <CustomerAuthPanel
          initialMode="login"
          redirectTo={sp.redirect || "/dashboard/customer"}
        />
      </div>
    </div>
  );
}
