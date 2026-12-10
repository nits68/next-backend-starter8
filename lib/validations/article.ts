import { z } from "zod";

// Új cikk létrehozásához (POST) elvárt kérés törzs (ismeretlen mező esetén hibát ad)
export const articleCreateSchema = z.strictObject({
  authorId: z.number().int().positive(),
  title: z.string().min(1),
  content: z.string().nullish(),
  published: z.boolean().nullish(),
  publishedAt: z.coerce.date().nullish(),
  rating: z.number().int().min(1).max(5).nullish(),
});

// Részleges módosításhoz (PATCH): ugyanazok a mezők, de mind opcionális
export const articleUpdateSchema = articleCreateSchema.partial();
