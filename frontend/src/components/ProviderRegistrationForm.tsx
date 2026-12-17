"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus, Plus, Trash2, UploadCloud } from "lucide-react";
import { CategoryRecord } from "@/types";
import { INDIAN_CITIES } from "@/lib/constants";
import { useAuth } from "./AuthProvider";

interface ServiceDraft {
  title: string;
  description: string;
  price: string;
  unit: string;
}

export function ProviderRegistrationForm({
  categories,
}: {
  categories: CategoryRecord[];
}) {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("Mumbai");
  const [address, setAddress] = useState("");
  const [categorySlug, setCategorySlug] = useState(
    categories[0]?.slug || "catering"
  );
  const [description, setDescription] = useState("");
  const [yearsExperience, setYearsExperience] = useState("5");
  const [startingPrice, setStartingPrice] = useState("25000");

  const [portfolioImages, setPortfolioImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const [services, setServices] = useState<ServiceDraft[]>([
    {
      title: "Signature Celebration Package",
      description: "Full-service execution customized to guest count and theme.",
      price: "25000",
      unit: "per event",
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setError("");
    try {
      for (const file of Array.from(files)) {
        if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error("Only JPG, PNG, and WebP images are allowed.");
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds the 5 MB image size limit.`);
        }
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok) {
          throw new Error(data.error || "Upload failed");
        }
        if (data.url) {
          setPortfolioImages((prev) => [...prev, data.url!]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function addServiceRow() {
    setServices((prev) => [
      ...prev,
      { title: "", description: "", price: startingPrice || "20000", unit: "per event" },
    ]);
  }

  function removeServiceRow(idx: number) {
    setServices((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const cleanServices = services
        .filter((s) => s.title.trim())
        .map((s) => ({
          title: s.title.trim(),
          description: s.description.trim() || "Custom event package",
          price: Number(s.price) || Number(startingPrice) || 15000,
          unit: s.unit.trim() || "per event",
        }));

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "provider",
          fullName,
          businessName,
          phone,
          email,
          password,
          city,
          address,
          categorySlug,
          description,
          yearsExperience: Number(yearsExperience) || 1,
          startingPrice: Number(startingPrice) || 15000,
          portfolioImages,
          profileImage: portfolioImages[0],
          availableServices: cleanServices,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        requiresVerification?: boolean;
        message?: string;
      };
      if (!res.ok) {
        setError(data.error || "Registration failed.");
      } else if (data.requiresVerification) {
        setNotice(
          data.message ||
            "Please check your email inbox to verify your address, then sign in to your Provider Studio."
        );
      } else {
        await refreshUser();
        router.push("/dashboard/provider");
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-lavender-200 bg-white p-6 shadow-card-hover sm:p-8"
    >
      <h2 className="font-display text-3xl font-bold text-plum-950">
        Provider Onboarding Form
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Complete your business profile below. Once reviewed by SNVORA Admin, your
        listing goes live across India.
      </p>

      {notice && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          {notice}{" "}
          <Link href="/provider/login" className="font-bold underline">
            Go to Provider Login →
          </Link>
        </div>
      )}

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        <div>
          <label className="snvora-label">Full Name *</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="snvora-input"
          />
        </div>

        <div>
          <label className="snvora-label">Business / Studio Name *</label>
          <input
            type="text"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="e.g., Royal Lotus Decorators"
            className="snvora-input"
          />
        </div>

        <div>
          <label className="snvora-label">Mobile Number *</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98..."
            className="snvora-input"
          />
        </div>

        <div>
          <label className="snvora-label">Email Address *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="studio@example.in"
            className="snvora-input"
          />
        </div>

        <div>
          <label className="snvora-label">Password *</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            className="snvora-input"
          />
        </div>

        <div>
          <label className="snvora-label">Service Category *</label>
          <select
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            className="snvora-input"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="snvora-label">Primary City *</label>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="snvora-input"
          >
            {INDIAN_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="snvora-label">Years Experience *</label>
            <input
              type="number"
              min={0}
              required
              value={yearsExperience}
              onChange={(e) => setYearsExperience(e.target.value)}
              className="snvora-input"
            />
          </div>
          <div>
            <label className="snvora-label">Starting Price (₹) *</label>
            <input
              type="number"
              min={500}
              required
              value={startingPrice}
              onChange={(e) => setStartingPrice(e.target.value)}
              className="snvora-input"
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="snvora-label">Complete Business Address *</label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, Locality, Landmark, PIN Code"
            className="snvora-input"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="snvora-label">Business Description *</label>
          <textarea
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your signature style, team size, specialties, and why families choose you..."
            className="snvora-input"
          />
        </div>
      </div>

      {/* Portfolio Image Upload */}
      <div className="mt-7 rounded-2xl border border-dashed border-plum-700/30 bg-lavender-50/60 p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-plum-950">
              <ImagePlus className="h-4 w-4 text-plum-700" />
              <span>Upload Portfolio Photographs</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              JPG, PNG, or WebP up to 5 MB each. Stored securely for your public profile.
            </p>
          </div>
          <label className="snvora-btn-outline cursor-pointer !px-4 !py-2 text-xs">
            <UploadCloud className="h-4 w-4" />
            <span>{uploading ? "Uploading..." : "Choose Photos"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {portfolioImages.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {portfolioImages.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="group relative h-24 overflow-hidden rounded-xl border border-lavender-200 bg-white"
              >
                <img src={url} alt="Portfolio upload" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() =>
                    setPortfolioImages((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="absolute right-1 top-1 rounded-full bg-plum-950/80 p-1 text-white opacity-90 hover:bg-rose-600"
                  title="Remove photo"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Available Services */}
      <div className="mt-7">
        <div className="flex items-center justify-between">
          <label className="snvora-label !mb-0">Available Service Packages</label>
          <button
            type="button"
            onClick={addServiceRow}
            className="inline-flex items-center gap-1 text-xs font-semibold text-plum-800 hover:text-plum-950"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Package</span>
          </button>
        </div>

        <div className="mt-3 space-y-3">
          {services.map((srv, idx) => (
            <div
              key={idx}
              className="grid gap-3 rounded-2xl border border-lavender-200 bg-lavender-50/40 p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <input
                  type="text"
                  placeholder="Package Title"
                  value={srv.title}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx].title = e.target.value;
                    setServices(next);
                  }}
                  className="snvora-input"
                />
              </div>
              <div className="sm:col-span-4">
                <input
                  type="text"
                  placeholder="Short description"
                  value={srv.description}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx].description = e.target.value;
                    setServices(next);
                  }}
                  className="snvora-input"
                />
              </div>
              <div className="sm:col-span-2">
                <input
                  type="number"
                  placeholder="Price ₹"
                  value={srv.price}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx].price = e.target.value;
                    setServices(next);
                  }}
                  className="snvora-input"
                />
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <input
                  type="text"
                  placeholder="Unit"
                  value={srv.unit}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx].unit = e.target.value;
                    setServices(next);
                  }}
                  className="snvora-input"
                />
                {services.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeServiceRow(idx)}
                    className="p-2 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="mt-7 flex flex-col items-start justify-between gap-4 border-t border-lavender-100 pt-6 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500">
          By registering, you agree to SNVORA&apos;s flat{" "}
          <strong className="text-plum-900">2% platform commission</strong> on
          successful deals generated via SNVORA.
        </p>
        <button
          type="submit"
          disabled={submitting || uploading}
          className="snvora-btn-primary shrink-0 px-8 py-3.5"
        >
          {submitting ? "Creating Profile..." : "Submit Provider Application"}
        </button>
      </div>
    </form>
  );
}
