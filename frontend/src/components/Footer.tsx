import Link from "next/link";
import { Mail, MessageCircle, Instagram, ShieldCheck, MapPin } from "lucide-react";
import { SnvoraLogo } from "./SnvoraLogo";

export function Footer() {
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919883129096";
  const businessEmail = process.env.NEXT_PUBLIC_BUSINESS_EMAIL || "snvora2231@gmail.com";
  const instagramUrl =
    process.env.NEXT_PUBLIC_INSTAGRAM_URL ||
    "https://www.instagram.com/thesnvora.event?jplx=d3JpdmJ2OHF1emQx";

  return (
    <footer className="border-t border-plum-800/20 bg-plum-950 text-lavender-100">
      <div className="snvora-container py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-4">
            <SnvoraLogo light size="lg" />
            <p className="text-sm font-medium text-gold-300">
              &ldquo;Every Celebration, One Destination.&rdquo;
            </p>
            <p className="text-sm leading-relaxed text-lavender-200/80">
              India&apos;s trusted event-services marketplace connecting families and
              organisers with vetted caterers, decorators, photographers, artists, and
              heritage venues.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={`https://wa.me/${whatsappNumber}?text=Hello%20SNVORA%2C%20I%20would%20like%20help%20planning%20an%20event.`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-plum-900 px-3.5 py-1.5 text-xs font-medium text-gold-300 transition hover:bg-plum-800"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </a>
              <a
                href={instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-lavender-300/20 bg-plum-900 px-3.5 py-1.5 text-xs font-medium text-lavender-100 transition hover:bg-plum-800"
              >
                <Instagram className="h-3.5 w-3.5" />
                <span>Instagram</span>
              </a>
            </div>
          </div>

          {/* Explore */}
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Marketplace
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-lavender-200/80">
              <li>
                <Link href="/services" className="hover:text-gold-300">
                  Explore All Services
                </Link>
              </li>
              <li>
                <Link href="/services/catering" className="hover:text-gold-300">
                  Royal Catering
                </Link>
              </li>
              <li>
                <Link href="/services/decoration" className="hover:text-gold-300">
                  Mandap &amp; Stage Decoration
                </Link>
              </li>
              <li>
                <Link href="/services/photography" className="hover:text-gold-300">
                  Wedding Photography
                </Link>
              </li>
              <li>
                <Link href="/services/venues" className="hover:text-gold-300">
                  Venues &amp; Banquet Halls
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Portals */}
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Platform &amp; Portals
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-lavender-200/80">
              <li>
                <Link href="/become-a-provider" className="hover:text-gold-300">
                  Become a Service Provider
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-gold-300">
                  Customer Login / Sign Up
                </Link>
              </li>
              <li>
                <Link href="/provider/login" className="hover:text-gold-300">
                  Provider Portal Login
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-gold-300">
                  About SNVORA
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-gold-300">
                  Frequently Asked Questions
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Trust */}
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Support &amp; Trust
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-lavender-200/80">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
                <a href={`mailto:${businessEmail}`} className="hover:text-gold-300">
                  {businessEmail}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
                <span>Serving Kolkata, Asansol, Durgapur, Bardhaman, Howrah, Kharagpur &amp; Pan-India</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
                <span>Transparent 2% platform commission on completed deals</span>
              </li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-4 text-xs text-lavender-300/75">
              <Link href="/contact" className="hover:text-gold-300">
                Contact Us
              </Link>
              <Link href="/privacy" className="hover:text-gold-300">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-gold-300">
                Terms &amp; Conditions
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-plum-800/60 pt-6 text-xs text-lavender-300/70 sm:flex-row">
          <p>© {new Date().getFullYear()} SNVORA Technologies Pvt. Ltd. All rights reserved.</p>
          <p>Crafted for Indian Celebrations • Razorpay &amp; Supabase Architecture Ready</p>
        </div>
      </div>
    </footer>
  );
}
