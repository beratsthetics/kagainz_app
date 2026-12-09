-- Üye kendi form check dosyalarını silebilsin. Hesap silinirken fotoğraflar bu sayede temizlenir;
-- yükleme yarıda kalınca yüklenen parçalar da silinebilir.
drop policy if exists "form check dosyasını sil" on storage.objects;
create policy "form check dosyasını sil" on storage.objects for delete to authenticated using (
  bucket_id = 'form-checks' and (storage.foldername(name))[1] = auth.uid()::text
);
