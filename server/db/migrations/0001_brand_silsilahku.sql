UPDATE families
SET name = 'Silsilahku',
    description = CASE
      WHEN description = 'Data contoh untuk uji coba. Semua nama fiktif.' THEN NULL
      ELSE description
    END
WHERE slug = 'keluarga-contoh' AND name = 'Keluarga Contoh (Demo)';
