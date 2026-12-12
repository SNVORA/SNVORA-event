export default function PrivacyPolicyPage() {
  return (
    <div className="bg-lavender-50/40 pb-20">
      <section className="bg-royal-gradient py-12 text-white">
        <div className="snvora-container max-w-3xl">
          <h1 className="font-display text-4xl font-bold">Privacy Policy</h1>
          <p className="mt-2 text-xs text-lavender-200">
            Effective Date: December 2026 • SNVORA Technologies Pvt. Ltd.
          </p>
        </div>
      </section>

      <div className="snvora-container mt-10 max-w-3xl space-y-6 rounded-3xl border border-lavender-200 bg-white p-8 text-sm leading-relaxed text-slate-700 shadow-card">
        <section>
          <h2 className="font-display text-2xl font-bold text-plum-950">
            1. Information We Collect
          </h2>
          <p className="mt-2">
            SNVORA collects account registration details (name, email, mobile number,
            city), event booking specifications, and service provider business
            portfolios solely to connect customers and event professionals.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold text-plum-950">
            2. How We Protect Your Data
          </h2>
          <p className="mt-2">
            Passwords are salted and cryptographically hashed using scrypt. Session
            tokens use HMAC-SHA256 signed HTTP-only cookies, and role-based access
            controls ensure customers, providers, and administrators only access data
            they are authorized to view.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold text-plum-950">
            3. Sharing &amp; Storage
          </h2>
          <p className="mt-2">
            Customer contact details for an enquiry or booking request are shared only
            with the selected service provider. Uploaded portfolio photographs are
            stored securely via Supabase Storage or protected application storage.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold text-plum-950">
            4. Contact
          </h2>
          <p className="mt-2">
            For data deletion or privacy requests, email{" "}
            <span className="font-semibold text-plum-900">snvora2231@gmail.com</span>.
          </p>
        </section>
      </div>
    </div>
  );
}
