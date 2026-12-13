-- Hesap silinirken chat dosyalarının da silinebilmesi için.
-- Chat dosyaları chat/<oda>/<kullanıcı>/<dosya> yolunda durur. Paketi düşen üye eski odasını okuyamadığı için
-- kendi dosyasını göremiyor, Supabase de görmediği dosyayı silmiyordu. Kişi kendi dosyalarını her zaman görebilir.
drop policy if exists "chat kendi dosyanı gör" on storage.objects;
create policy "chat kendi dosyanı gör" on storage.objects for select using (
  bucket_id = 'chat' and (storage.foldername(name))[2] = auth.uid()::text
);
