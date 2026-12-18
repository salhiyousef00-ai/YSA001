-- Documents de vérification : accepter aussi les formats photo iPhone (HEIC) et WebP, en plus de JPEG, PNG et PDF.
update storage.buckets
  set allowed_mime_types = array['image/jpeg','image/png','image/heic','image/heif','image/webp','application/pdf']
  where id = 'verification';
