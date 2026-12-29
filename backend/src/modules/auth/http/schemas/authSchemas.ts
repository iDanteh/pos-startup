import { z } from 'zod'

export const RegisterTenantSchema = z.object({
  tenantName:    z.string().min(2).max(150),
  slug:          z.string()
                   .min(3).max(100)
                   .regex(/^[a-z0-9-]+$/, 'Solo letras minúsculas, números y guiones'),
  businessType:  z.enum(['RESTAURANT', 'GROCERY', 'RETAIL', 'PHARMACY']),
  ownerName:     z.string().min(2).max(100),
  ownerEmail:    z.string().email(),
  ownerPassword: z.string().min(8, 'Mínimo 8 caracteres'),
})

export const LoginSchema = z.object({
  slug:     z.string().min(1),
  email:    z.string().email(),
  password: z.string().min(1),
})

export type RegisterTenantDto = z.infer<typeof RegisterTenantSchema>
export type LoginDto          = z.infer<typeof LoginSchema>
