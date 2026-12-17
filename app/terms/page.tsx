export default function TermsPage() {
  return (
    <div className="bg-lavender-50/40 pb-20">
      <section className="bg-royal-gradient py-12 text-white">
        <div className="snvora-container max-w-3xl">
          <h1 className="font-display text-4xl font-bold">Terms &amp; Conditions</h1>
          <p className="mt-2 text-xs text-lavender-200">
            Effective Date: December 2026 • SNVORA — Every Celebration, One Destination.
          </p>
        </div>
      </section>

      <div className="snvora-container mt-10 max-w-3xl space-y-6 rounded-3xl border border-lavender-200 bg-white p-8 text-sm leading-relaxed text-slate-700 shadow-card">
        <section>
          <h2 className="font-display text-2xl font-bold text-plum-950">
            1. Marketplace Role
          </h2>
          <p className="mt-2">
            SNVORA operates an online event-services marketplace connecting customers
            across India with independent caterers, decorators, photographers, makeup
            and mehndi artists, DJs, planners, and venue owners.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold text-plum-950">
            2. SNVORA 2% Commission Policy
          </h2>
          <p className="mt-2">
            For every successful deal generated through SNVORA, SNVORA charges a{" "}
            <strong>2% commission on the TOTAL AGREED DEAL AMOUNT</strong> (not merely
            on any advance or token payment). Example: On a total deal value of
            ₹50,000, SNVORA&apos;s commission is ₹1,000 and the provider&apos;s net
            payable amount is ₹49,000 before any other applicable statutory or gateway
            charges.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold text-plum-950">
            3. Provider Verification &amp; Conduct
          </h2>
          <p className="mt-2">
            All service provider listings are subject to SNVORA Admin approval.
            Providers must upload authentic portfolio media and honor confirmed deal
            terms and pricing.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold text-plum-950">
            4. Reviews &amp; Disputes
          </h2>
          <p className="mt-2">
            Only verified customers with completed bookings may submit reviews.
            Complaints and disputes may be escalated through the SNVORA Contact &amp;
            Support Center for administrative resolution.
          </p>
        </section>
      </div>
    </div>
  );
}
