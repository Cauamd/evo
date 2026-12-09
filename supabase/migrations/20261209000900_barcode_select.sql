-- Corrige 20261209000600: products usa grants de leitura por coluna, então barcode precisa de select explícito.
grant select (barcode) on public.products to authenticated;
