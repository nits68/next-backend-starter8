import { z } from "zod";

// Új cikk létrehozásához (POST) elvárt kérés törzs (ismeretlen mező esetén hibát ad)
export const articleCreateSchema = z.strictObject({
  authorId: z.number().int().positive(),
  title: z
    .string()
    .min(1, "The title must be at least 1 character long!")
    .max(255, "The title can be at most 255 characters long!"),
  content: z.string().nullish(),
  published: z.boolean("The published flag must be a boolean value!").nullish(),
  publishedAt: z.coerce.date("The publishedAt must be a valid date!").nullish(),
  rating: z.number().int().min(1).max(5).nullish(),
});

// Részleges módosításhoz (PATCH): ugyanazok a mezők, de mind opcionális
export const articleUpdateSchema = articleCreateSchema.partial();

// .optional(): the field is optional, but if provided, it cannot be null.
// .nullable(): the field is required, but its value can be null.
// .nullish(): the field is optional, and its value can also be null.
