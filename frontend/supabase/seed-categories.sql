-- Base service categories. Safe to run more than once.
-- Run after the migrations. This replaces the old runtime demo seeding.
INSERT INTO public.categories (name, slug, description, image_url, icon_name, is_popular, sort_order)
VALUES
  ('Catering', 'catering', 'Curated royal banquets, regional Indian feasts, live chaat counters, and bespoke dessert ateliers.', '/images/service-catering.jpg', 'UtensilsCrossed', true, 1),
  ('Decoration', 'decoration', 'Signature mandaps, floral installations, ambient twilight lighting, and bespoke thematic styling.', '/images/service-decoration.jpg', 'Sparkles', true, 2),
  ('Photography', 'photography', 'Editorial wedding films, candid storytelling, drone coverage, and heirloom celebration albums.', '/images/service-photography.jpg', 'Camera', true, 3),
  ('Makeup Artists', 'makeup-artists', 'Airbrush bridal glam, HD reception looks, celebrity hairstyling, and family makeover studios.', '/images/service-makeup.jpg', 'Palette', true, 4),
  ('Mehndi Artists', 'mehndi-artists', 'Intricate bridal portrait mehndi, Rajasthani & Arabic artistry using pure organic Rajasthani henna.', '/images/service-mehndi.jpg', 'Flower2', true, 5),
  ('DJs and Entertainment', 'djs-and-entertainment', 'Sangeet DJs, live Sufi & Bollywood ensembles, dhol artists, and concert-grade sound & lighting.', '/images/service-dj.jpg', 'Music', true, 6),
  ('Wedding Planning', 'wedding-planning', 'End-to-end luxury wedding orchestration, hospitality management, timelines, and vendor curation.', '/images/service-planning.jpg', 'CalendarHeart', true, 7),
  ('Venues', 'venues', 'Heritage palaces, luxury banquet halls, boutique resorts, and open-air celebration lawns.', '/images/service-venue.jpg', 'Building2', true, 8)
ON CONFLICT (slug) DO NOTHING;
