import { z } from "zod";

import {
  CustomsDirection,
  CustomsLine,
  CustomsStatus,
} from "@/generated/prisma/enums";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/**
 * Gümrük beyanname/durum kaydını oluşturma/güncelleme girdisi. Yön ve durum
 * zorunlu; beyanname no, gümrük müdürlüğü, hat ve not opsiyoneldir.
 */
export const customsInputSchema = z.object({
  direction: z.nativeEnum(CustomsDirection),
  status: z.nativeEnum(CustomsStatus),
  declarationNumber: optionalText(50),
  customsOffice: optionalText(120),
  line: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.nativeEnum(CustomsLine).optional()
  ),
  notes: optionalText(2000),
});

export type CustomsInput = z.infer<typeof customsInputSchema>;
