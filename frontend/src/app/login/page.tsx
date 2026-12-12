import { CustomerAuthPanel } from "@/components/CustomerAuthPanel";
import { sanitizeRedirectPath } from "@/lib/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const sp = await searchParams;
  const safeRedirect = sanitizeRedirectPath(sp.redirect, "/dashboard/customer");
  return (
    <div className="bg-lavender-50/50 py-14">
      <div className="snvora-container">
        <CustomerAuthPanel
          initialMode="login"
          redirectTo={safeRedirect}
        />
      </div>
    </div>
  );
}
