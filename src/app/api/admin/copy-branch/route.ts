import { requireAccess } from "@/lib/admin-auth";
import { resolveRestaurantId } from "@/lib/data";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// POST { sourceId, targetId, copyBrand, copyMenu, copyOrders, copyLoyalty }
export async function POST(req: Request) {
  const session = await requireAccess("brand");
  const { sourceId, targetId, copyBrand, copyMenu, copyOrders, copyLoyalty } = await req.json();

  if (!sourceId || !targetId) return NextResponse.json({ error: "sourceId y targetId requeridos" }, { status: 400 });
  if (sourceId === targetId) return NextResponse.json({ error: "origen y destino son iguales" }, { status: 400 });

  const admin = await getSupabaseAdmin();
  const currentId = await resolveRestaurantId(session);

  // Verificar que ambas sucursales pertenecen al mismo owner
  const ownerId = await getOwnerId(currentId!);
  const sourceOwner = await getOwnerId(sourceId);
  const targetOwner = await getOwnerId(targetId);
  if (sourceOwner !== ownerId || targetOwner !== ownerId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 403 });
  }

  // 1. Copiar ajustes de marca
  if (copyBrand) {
    const { data: source } = await admin!.from("restaurants").select("brand, base_currency, tip_presets, tax_included, delivery_fee, delivery_eta_min, hours, address, phone, socials").eq("id", sourceId).single();
    if (source) {
      await admin!.from("restaurants").update({
        brand: source.brand,
        base_currency: source.base_currency,
        tip_presets: source.tip_presets,
        tax_included: source.tax_included,
        delivery_fee: source.delivery_fee,
        delivery_eta_min: source.delivery_eta_min,
        hours: source.hours,
        socials: source.socials,
      }).eq("id", targetId);
    }
  }

  // 2. Copiar configuración de pedidos
  if (copyOrders) {
    const { data: source } = await admin!.from("restaurants").select("brand").eq("id", sourceId).single();
    if (source?.brand) {
      const { data: target } = await admin!.from("restaurants").select("brand").eq("id", targetId).single();
      const mergedBrand = {
        ...(target?.brand ?? {}),
        enabledOrderTypes: source.brand.enabledOrderTypes,
        incentiveText: source.brand.incentiveText,
        deliveryIncentiveText: source.brand.deliveryIncentiveText,
        checkoutNote: source.brand.checkoutNote,
      };
      await admin!.from("restaurants").update({ brand: mergedBrand }).eq("id", targetId);
    }
  }

  // 3. Copiar carta (categorías + productos)
  if (copyMenu) {
    const { data: sourceCategories } = await admin!.from("categories").select("*").eq("restaurant_id", sourceId).order("sort_order");
    if (sourceCategories && sourceCategories.length > 0) {
      // Borrar categorías existentes del destino
      await admin!.from("categories").delete().eq("restaurant_id", targetId);

      for (const cat of sourceCategories) {
        const newCatId = crypto.randomUUID();
        await admin!.from("categories").insert({
          id: newCatId,
          restaurant_id: targetId,
          name: cat.name,
          sort_order: cat.sort_order,
          visible: cat.visible,
          schedule: cat.schedule,
          layout: cat.layout,
        });

        // Copiar productos de esta categoría
        const { data: products } = await admin!.from("products").select("*").eq("category_id", cat.id);
        if (products && products.length > 0) {
          await admin!.from("products").insert(products.map((p: any) => ({
            id: crypto.randomUUID(),
            restaurant_id: targetId,
            category_id: newCatId,
            name: p.name,
            description: p.description,
            ingredients: p.ingredients,
            price: p.price,
            image_url: p.image_url,
            video_url: p.video_url,
            allergens: p.allergens,
            diet_tags: p.diet_tags,
            badges: p.badges,
            spice_level: p.spice_level,
            available: p.available,
            visible: p.visible,
            sort_order: p.sort_order,
            modifier_groups: p.modifier_groups,
            suggest_at_checkout: p.suggest_at_checkout,
            upsells: [],
          })));
        }
      }
    }
  }

  // 4. Copiar configuración de fidelización
  if (copyLoyalty) {
    const { data: sourceLoyalty } = await admin!.from("loyalty_programs").select("*").eq("restaurant_id", sourceId).single();
    if (sourceLoyalty) {
      await admin!.from("loyalty_programs").upsert({
        restaurant_id: targetId,
        stamps_required: sourceLoyalty.stamps_required,
        reward_description: sourceLoyalty.reward_description,
        active: sourceLoyalty.active,
      }, { onConflict: "restaurant_id" });
    }
  }

  return NextResponse.json({ ok: true });
}

async function getOwnerId(restaurantId: string): Promise<string | null> {
  const admin = await getSupabaseAdmin();
  const { data } = await admin!.from("restaurants").select("owner_id").eq("id", restaurantId).single();
  return data?.owner_id ?? restaurantId;
}
