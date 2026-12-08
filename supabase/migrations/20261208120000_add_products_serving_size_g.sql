-- Weight-based dosing of nutrition powders (DECISIONS: "Poudres de nutrition calculées au poids").
-- Additive and nullable: existing rows keep per-serving nutrition and are not dosable by weight
-- until their label serving weight is filled in.
alter table public.products
  add column if not exists serving_size_g numeric
    constraint products_serving_size_g_positive check (serving_size_g is null or serving_size_g > 0);

comment on column public.products.serving_size_g is
  'Powder weight of one label serving in grams (drink_mix, electrolyte). Nutrients stay per serving; plans scale them by dose / serving_size_g.';
