-- ===========================================================================
-- Datos de ejemplo para Mesa. Ejecutar DESPUÉS de schema.sql.
-- Crea el restaurante demo "La Terraza" con menú, mesas y suscripción.
-- (Los pedidos y la analítica se generan con el uso real.)
-- ===========================================================================

insert into restaurants (id, slug, name, brand, base_currency, plan, processor,
  address, phone, socials, hours, tip_presets, tax_included, delivery_fee, delivery_eta_min, active)
values (
  '11111111-1111-1111-1111-111111111111',
  'la-terraza',
  'La Terraza · Cocina Mexicana',
  '{"bannerUrl":"https://images.unsplash.com/photo-1552566626-52f8b828add9?w=1200&q=70","primaryColor":"#E8552A","accentColor":"#1F6F54","description":{"es":"Sabores de casa, ingredientes frescos y la mejor terraza de la ciudad.","en":"Homemade flavors, fresh ingredients and the best terrace in town."}}',
  'MXN', 'premium', 'stripe',
  'Av. Juárez 123, Centro, CDMX', '+52 55 1234 5678',
  '{"instagram":"laterraza.mx","whatsapp":"+525512345678"}',
  'Lun–Dom 13:00–23:00', '{0,10,15,20}', true, 35, 40, true
) on conflict (slug) do nothing;

insert into subscriptions (restaurant_id, plan, period, status, trial_start, trial_end, next_billing)
values ('11111111-1111-1111-1111-111111111111','premium','monthly','active','2026-10-01','2026-10-11','2026-12-01')
on conflict (restaurant_id) do nothing;

-- Categorías
insert into categories (id, restaurant_id, name, sort_order) values
('aaaa0001-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','{"es":"Para compartir","en":"To share","fr":"À partager","de":"Zum Teilen","pt":"Para compartilhar"}',1),
('aaaa0002-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','{"es":"Platos fuertes","en":"Main dishes","fr":"Plats principaux","de":"Hauptgerichte","pt":"Pratos principais"}',2),
('aaaa0003-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','{"es":"Bebidas","en":"Drinks","fr":"Boissons","de":"Getränke","pt":"Bebidas"}',3),
('aaaa0004-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111','{"es":"Postres","en":"Desserts","fr":"Desserts","de":"Desserts","pt":"Sobremesas"}',4)
on conflict (id) do nothing;

-- Productos (muestra representativa; añade el resto desde el panel o este archivo)
insert into products (restaurant_id, category_id, name, description, ingredients, price, image_url,
  allergens, diet_tags, badges, spice_level, available, sort_order) values
('11111111-1111-1111-1111-111111111111','aaaa0001-0000-0000-0000-000000000001',
 '{"es":"Guacamole de la casa","en":"House guacamole"}',
 '{"es":"Aguacate recién molido en molcajete con tomate, cilantro y totopos.","en":"Freshly mashed avocado with tomato, cilantro and chips."}',
 '{"es":"Aguacate, tomate, cebolla, cilantro, limón, chile serrano, totopos","en":"Avocado, tomato, onion, cilantro, lime, serrano chili, chips"}',
 145,'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=800&q=70',
 '{}','{vegetarian,vegan,gluten_free}','{best_seller}',1,true,1),

('11111111-1111-1111-1111-111111111111','aaaa0002-0000-0000-0000-000000000002',
 '{"es":"Tacos al pastor","en":"Al pastor tacos"}',
 '{"es":"Cuatro tacos de cerdo marinado con piña, cebolla y cilantro.","en":"Four marinated pork tacos with pineapple, onion and cilantro."}',
 '{"es":"Tortilla de maíz, cerdo al pastor, piña, cebolla, cilantro, salsa roja","en":"Corn tortilla, al pastor pork, pineapple, onion, cilantro, red salsa"}',
 185,'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=800&q=70',
 '{}','{gluten_free}','{best_seller,chef_recommended}',2,true,1),

('11111111-1111-1111-1111-111111111111','aaaa0002-0000-0000-0000-000000000002',
 '{"es":"Bowl de la huerta","en":"Garden bowl"}',
 '{"es":"Arroz, frijol, nopales, aguacate, maíz y pico de gallo. 100% vegano.","en":"Rice, beans, cactus, avocado, corn and pico de gallo. 100% vegan."}',
 '{"es":"Arroz, frijol negro, nopal, aguacate, elote, jitomate, cebolla","en":"Rice, black beans, cactus, avocado, corn, tomato, onion"}',
 155,'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=70',
 '{}','{vegetarian,vegan,gluten_free,nut_free}','{new}',0,true,3),

('11111111-1111-1111-1111-111111111111','aaaa0003-0000-0000-0000-000000000003',
 '{"es":"Margarita clásica","en":"Classic margarita"}',
 '{"es":"Tequila, triple sec y limón con escarchado de sal.","en":"Tequila, triple sec and lime with a salt rim."}',
 '{"es":"Tequila, triple sec, limón, sal","en":"Tequila, triple sec, lime, salt"}',
 110,'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=800&q=70',
 '{}','{vegan,gluten_free}','{best_seller}',0,true,1),

('11111111-1111-1111-1111-111111111111','aaaa0004-0000-0000-0000-000000000004',
 '{"es":"Churros con chocolate","en":"Churros with chocolate"}',
 '{"es":"Churros recién hechos con salsa de chocolate caliente.","en":"Freshly made churros with warm chocolate sauce."}',
 '{"es":"Harina de trigo, azúcar, canela, chocolate","en":"Wheat flour, sugar, cinnamon, chocolate"}',
 95,'https://images.unsplash.com/photo-1624471339379-2f0b72a4f8f0?w=800&q=70',
 '{gluten,dairy}','{vegetarian}','{new}',0,true,2);

-- Mesas (12)
insert into tables (restaurant_id, label, code)
select '11111111-1111-1111-1111-111111111111', 'Mesa '||g, 'T'||g
from generate_series(1,12) g
on conflict (restaurant_id, code) do nothing;

-- Para enlazar un usuario de Supabase Auth como admin del restaurante:
--   1) Crea el usuario en Authentication → Users (o por invitación).
--   2) insert into profiles (id, restaurant_id, email, name, role)
--      values ('<auth-user-uuid>', '11111111-1111-1111-1111-111111111111',
--              'admin@laterraza.mx', 'Dueño', 'RESTAURANT_ADMIN');
