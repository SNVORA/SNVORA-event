import { CustomerAuthPanel } from "@/components/CustomerAuthPanel";

export default function RegisterPage() {
  return (
    <div className="bg-lavender-50/50 py-14">
      <div className="snvora-container">
        <CustomerAuthPanel initialMode="register" />
      </div>
    </div>
  );
}
