import { FastifyRequest, FastifyReply } from 'fastify'

// Extiende el tipo de Request para incluir el contexto del tenant/usuario
// disponible en todos los handlers después de este middleware
declare module 'fastify' {
  interface FastifyRequest {
    ctx: RequestContext
  }
}

export interface RequestContext {
  tenantId: string
  userId:   string
  roleId:   string
  permissions: string[]
}

// Este middleware se ejecuta después de @fastify/jwt verifyJwt.
// Extrae el payload del JWT y lo pone en req.ctx para los handlers.
export async function attachContext(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await req.jwtVerify()
    const payload = req.user as Record<string, string>

    req.ctx = {
      tenantId:    payload['tenantId']    ?? '',
      userId:      payload['userId']      ?? '',
      roleId:      payload['roleId']      ?? '',
      permissions: (payload['permissions'] as unknown as string[]) ?? [],
    }
  } catch {
    return reply.status(401).send({ error: { code: 'UNAUTHORIZED', message: 'Token inválido o expirado' } })
  }
}

// Guard de permisos — uso: { onRequest: [attachContext, requirePermission('sales:create')] }
export function requirePermission(permission: string) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!req.ctx?.permissions.includes(permission)) {
      return reply.status(403).send({
        error: { code: 'FORBIDDEN', message: `Permiso requerido: ${permission}` }
      })
    }
  }
}
